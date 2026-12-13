import { Global, Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';
import { config } from '../config';

export const PG_POOL = Symbol('PG_POOL');
export const CONSULTAS = Symbol('CONSULTAS');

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
        const requiereSsl = /neon\.tech|supabase\.|sslmode=require/i.test(config.databaseUrl);
        return new Pool({
          connectionString: config.databaseUrl,
          max: 10,
          ...(requiereSsl ? { ssl: { rejectUnauthorized: false } } : {}),
        });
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
