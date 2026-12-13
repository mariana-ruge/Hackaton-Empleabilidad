import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { Pool, PoolClient } from 'pg';
import { config } from '../config';
import { PG_POOL } from './database.module';

/** Bloqueo para que dos instancias que arrancan a la vez no preparen la base dos veces. */
const BLOQUEO = 734_201;

/**
 * Deja lista la base a la que apunta DATABASE_URL, sin correr scripts a mano:
 *  1. Si no hay esquema, lo crea (db/init/01_esquema.sql).
 *  2. Si no hay servidores, carga la semilla sintética (db/seed/seed.sql y db/init/03_cuida_semilla.sql).
 *  3. Si falta la población del programa, la carga (db/init/04_programa_real.sql: 57 entidades y
 *     5.773 servidores calibrados con el tablero de Power BI). También actualiza bases ya sembradas.
 *  4. Siempre: usuarios del ingreso simulado (db/init/05_usuarios_demo.sql, columna cuidador.usuario_demo).
 * Corre en onModuleInit: termina antes de cualquier onApplicationBootstrap (p. ej., la sincronización de
 * contenido, que necesita las tablas).
 * Desactivar con PREPARAR_BASE=0 (por ejemplo, en una base de producción real).
 */
@Injectable()
export class PrepararBase implements OnModuleInit {
  private readonly log = new Logger('PrepararBase');

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async onModuleInit() {
    if (process.env.PREPARAR_BASE === '0') return;
    let c: PoolClient | undefined;
    try {
      c = await this.pool.connect();
      await c.query('SELECT pg_advisory_lock($1)', [BLOQUEO]);

      if (!(await this.existe(c, 'cuidador'))) await this.correr(c, 'init/01_esquema.sql', 'Esquema creado');

      const { rows } = await c.query('SELECT count(*)::int AS n FROM cuidador');
      if (rows[0].n === 0) {
        await this.correr(c, 'seed/seed.sql', 'Semilla sintética cargada');
        await this.correr(c, 'init/03_cuida_semilla.sql', 'Datos de CUIDA cargados');
      }

      const programa = (await this.existe(c, 'programa_entidad'))
        ? (await c.query('SELECT count(*)::int AS n FROM programa_entidad')).rows[0].n > 0
        : false;
      if (!programa) await this.correr(c, 'init/04_programa_real.sql', 'Población del programa cargada (57 entidades, 5.773 servidores)');

      // Ajustes idempotentes que se aplican en cada arranque (también a bases ya creadas).
      await this.correr(c, 'init/05_usuarios_demo.sql', 'Usuarios demo verificados');
    } catch (err) {
      await c?.query('ROLLBACK').catch(() => undefined);
      this.log.error(`No se pudo preparar la base: ${(err as Error).message}`);
    } finally {
      await c?.query('SELECT pg_advisory_unlock($1)', [BLOQUEO]).catch(() => undefined);
      c?.release();
    }
  }

  private async existe(c: PoolClient, tabla: string) {
    const { rows } = await c.query(`SELECT to_regclass($1) IS NOT NULL AS existe`, [`public.${tabla}`]);
    return rows[0].existe as boolean;
  }

  /** Ejecuta un archivo .sql de db/ (varias sentencias en una sola llamada). */
  private async correr(c: PoolClient, relativo: string, mensaje: string) {
    const archivo = buscar(relativo);
    if (!archivo) throw new Error(`No se encontró db/${relativo}`);
    const inicio = Date.now();
    await c.query(fs.readFileSync(archivo, 'utf8'));
    this.log.log(`${mensaje} (${Date.now() - inicio} ms).`);
  }
}

/** db/ está junto a db/queries (QUERIES_DIR) o en la raíz del repo. */
function buscar(relativo: string) {
  const candidatos = [
    path.resolve(config.consultasDir, '..', relativo),
    path.resolve(process.cwd(), '..', 'db', relativo),
    path.resolve(process.cwd(), 'db', relativo),
  ];
  return candidatos.find((r) => fs.existsSync(r)) ?? null;
}
