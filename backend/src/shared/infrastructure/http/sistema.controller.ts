import { Controller, Get, Inject, Post } from '@nestjs/common';
import { Pool } from 'pg';
import { Usuario } from '../../domain/tipos';
import { Publico, UsuarioActual, USUARIOS_DEMO } from '../auth/auth';
import { config } from '../config';
import { PG_POOL } from '../database/database.module';

@Controller()
export class SistemaController {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  /** La raíz de la API no es la app: lo dice en vez de responder "Cannot GET /". */
  @Publico()
  @Get()
  raiz() {
    return {
      servicio: 'API de SAVIA (Práctica Confianza)',
      nota: 'Esta es la API, no la aplicación. La app web es el despliegue del frontend, que reenvía /api a esta dirección.',
      salud: '/salud',
    };
  }

  @Publico()
  @Get('salud')
  async salud() {
    let baseDeDatos = 'ok';
    try {
      await this.pool.query('SELECT 1');
    } catch {
      baseDeDatos = 'sin conexión';
    }
    return {
      estado: 'ok',
      proveedorIA: config.ia.proveedor,
      modeloIA: config.ia.proveedor === 'claude' ? config.ia.modelo : config.ia.proveedor === 'gemini' ? config.ia.geminiModelo : null,
      baseDeDatos,
    };
  }

  @Publico()
  @Get('usuarios-demo')
  async usuariosDemo() {
    const { rows } = await this.pool.query(
      `SELECT c.id, c.alias, c.rol, c.cargo, c.canal, e.nombre AS entidad
       FROM cuidador c JOIN entidad e ON e.id = c.entidad_id WHERE c.id = ANY($1) ORDER BY c.id`,
      [Object.values(USUARIOS_DEMO)],
    );
    const clave = Object.fromEntries(Object.entries(USUARIOS_DEMO).map(([k, v]) => [v, k]));
    return rows.map((r) => ({ ...r, header: clave[r.id] }));
  }

  /** Perfil del usuario. También registra el acceso del día (Indicador 4: uso activo). */
  @Get('yo')
  async yo(@UsuarioActual() u: Usuario) {
    await this.pool.query(
      `INSERT INTO evento (cuidador_id, tipo, datos)
       SELECT $1, 'acceso', '{}'::jsonb
       WHERE NOT EXISTS (SELECT 1 FROM evento WHERE cuidador_id = $1 AND tipo = 'acceso' AND fecha >= date_trunc('day', now()))`,
      [u.id],
    );
    const { rows } = await this.pool.query(
      `SELECT c.cargo, e.nombre AS entidad, COALESCE(SUM(p.xp), 0)::int AS xp
       FROM cuidador c JOIN entidad e ON e.id = c.entidad_id
       LEFT JOIN practica p ON p.cuidador_id = c.id
       WHERE c.id = $1 GROUP BY c.cargo, e.nombre`,
      [u.id],
    );
    return { ...u, ...rows[0] };
  }

  /** Ley 1581: consentimiento claro y finalidad explícita antes de practicar. */
  @Post('yo/consentimiento')
  async consentir(@UsuarioActual() u: Usuario) {
    await this.pool.query('UPDATE cuidador SET consentimiento = TRUE, consentimiento_fecha = now() WHERE id = $1', [u.id]);
    return { consentimiento: true };
  }
}
