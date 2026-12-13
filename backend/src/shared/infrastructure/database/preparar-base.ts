import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { Pool, PoolClient } from 'pg';
import { config } from '../config';
import { PG_POOL } from './database.module';

/** Bloqueo transaccional (compatible con PgBouncer Transaction Mode de Neon) para inicialización única. */
const BLOQUEO = 734_201;

/**
 * Deja lista la base a la que apunta DATABASE_URL, sin correr scripts a mano:
 *  1. Vía rápida sin bloqueos: si las tablas y los 3 usuarios demo ya existen, termina en 1 SELECT (~3 ms).
 *  2. Si falta esquema o población, abre transacción con pg_advisory_xact_lock (seguro en Neon -pooler)
 *     y aplica 01_esquema.sql, seed.sql, 03_cuida_semilla.sql, 04_programa_real.sql y 05_usuarios_demo.sql.
 * Desactivar con PREPARAR_BASE=0.
 */
@Injectable()
export class PrepararBase implements OnModuleInit {
  private readonly log = new Logger('PrepararBase');

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async onModuleInit() {
    if (process.env.PREPARAR_BASE === '0') return;

    try {
      if (await this.yaEstaLista()) return;
    } catch {
      // Si la consulta rápida falla porque aún faltan tablas/columnas, continúa con la preparación completa.
    }

    let c: PoolClient | undefined;
    try {
      c = await this.pool.connect();
      await c.query('BEGIN');
      await c.query('SELECT pg_advisory_xact_lock($1)', [BLOQUEO]);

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

      await this.correr(c, 'init/05_usuarios_demo.sql', 'Usuarios demo verificados');
      await c.query('COMMIT');
    } catch (err) {
      await c?.query('ROLLBACK').catch(() => undefined);
      this.log.error(`No se pudo preparar la base: ${(err as Error).message}`);
    } finally {
      c?.release();
    }
  }

  /** Comprobación de solo lectura en 1 consulta para evitar DDL locks en cada cold start de Vercel. */
  private async yaEstaLista(): Promise<boolean> {
    const { rows } = await this.pool.query<{ lista: boolean }>(`
      SELECT (
        to_regclass('public.cuidador') IS NOT NULL
        AND to_regclass('public.programa_entidad') IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'cuidador' AND column_name = 'usuario_demo'
        )
      ) AS lista
    `);
    if (!rows[0]?.lista) return false;

    const estado = await this.pool.query<{ demos: number; programa: number }>(`
      SELECT
        (SELECT count(*)::int FROM cuidador WHERE usuario_demo IN ('demo-servidor', 'demo-lider', 'demo-calidad')) AS demos,
        (SELECT count(*)::int FROM programa_entidad) AS programa
    `);
    return (estado.rows[0]?.demos ?? 0) >= 3 && (estado.rows[0]?.programa ?? 0) > 0;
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
