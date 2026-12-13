import { Global, Inject, Logger, Module, OnApplicationShutdown } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';
import { config } from '../config';

export const PG_POOL = Symbol('PG_POOL');
export const CONSULTAS = Symbol('CONSULTAS');

const PATRON_TRANSITORIO =
  /ECONNRESET|ETIMEDOUT|EPIPE|Connection terminated unexpectedly|Client has encountered a connection error|terminating connection due to administrator command|cannot execute .* in a read-only transaction/i;
const CODIGOS_PG_TRANSITORIOS = new Set(['57P01', '57P02', '57P03', '08006', '08003', '08000']);

function esErrorConexionTransitorio(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  if (e.code && CODIGOS_PG_TRANSITORIOS.has(e.code)) return true;
  return typeof e.message === 'string' && PATRON_TRANSITORIO.test(e.message);
}

/** Lee las consultas SQL de db/queries (única fuente de verdad de los indicadores). */
export class Consultas {
  private readonly cache = new Map<string, string>();
  constructor(private readonly dir: string) {}

  sql(nombre: string): string {
    let texto = this.cache.get(nombre);
    if (!texto) {
      texto = fs.readFileSync(path.join(this.dir, `${nombre}.sql`), 'utf8');
      this.cache.set(nombre, texto);
    }
    return texto;
  }
}

@Global()
@Module({
  providers: [
    {
      provide: PG_POOL,
      useFactory: () => {
        const log = new Logger('DatabasePool');
        const esServerless = Boolean(process.env.VERCEL);
        const requiereSsl = /neon\.tech|supabase\.|sslmode=require/i.test(config.databaseUrl);
        // Evita el warning de pg-connection-string v3 conservando compatibilidad SSL con Neon Pooler
        const connectionString =
          requiereSsl && config.databaseUrl.includes('sslmode=require') && !config.databaseUrl.includes('uselibpqcompat=')
            ? `${config.databaseUrl}&uselibpqcompat=true`
            : config.databaseUrl;

        const pool = new Pool({
          connectionString,
          max: esServerless ? 4 : 10,
          idleTimeoutMillis: esServerless ? 10_000 : 30_000,
          connectionTimeoutMillis: 15_000,
          keepAlive: true,
          allowExitOnIdle: esServerless,
          ...(requiereSsl ? { ssl: { rejectUnauthorized: false } } : {}),
        });

        // Crítico en Serverless/Neon: captura cortes de sockets inactivos para que Node no caiga con 500
        pool.on('error', (err) => {
          log.warn(`Conexión inactiva cerrada por el pooler (${err.message}); se reconectará automáticamente.`);
        });

        // Reintento transparente de 1 vez ante despertar en frío de Neon o socket reciclado por PgBouncer
        const queryOriginal = pool.query.bind(pool) as (...args: any[]) => Promise<any>;
        (pool as any).query = async (...args: any[]) => {
          // Si pasan un callback clásico en vez de promesa, delega directo
          if (typeof args[args.length - 1] === 'function') {
            return queryOriginal(...args);
          }
          try {
            return await queryOriginal(...args);
          } catch (err) {
            if (!esErrorConexionTransitorio(err)) throw err;
            log.warn(`Reintentando consulta tras corte transitorio de conexión: ${(err as Error).message}`);
            await new Promise((r) => setTimeout(r, 180));
            return queryOriginal(...args);
          }
        };

        return pool;
      },
    },
    { provide: CONSULTAS, useFactory: () => new Consultas(config.consultasDir) },
  ],
  exports: [PG_POOL, CONSULTAS],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  async onApplicationShutdown() {
    await this.pool.end();
  }
}
