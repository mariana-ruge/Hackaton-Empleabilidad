import { Module } from '@nestjs/common';
import { Pool } from 'pg';
import { config } from '../shared/infrastructure/config';
import { Contenido } from '../shared/infrastructure/contenido/contenido';
import { CONTENIDO } from '../shared/infrastructure/contenido/contenido.module';
import { Consultas, CONSULTAS, PG_POOL } from '../shared/infrastructure/database/database.module';
import { ObtenerTablero } from './application/obtener-tablero';
import { TABLERO_REPO, TableroRepositorio } from './domain/tablero';
import { PgTableroRepositorio, TableroController } from './infrastructure/tablero.adapters';

@Module({
  controllers: [TableroController],
  providers: [
    {
      provide: TABLERO_REPO,
      useFactory: (pool: Pool, consultas: Consultas) => new PgTableroRepositorio(pool, consultas),
      inject: [PG_POOL, CONSULTAS],
    },
    {
      provide: ObtenerTablero,
      useFactory: (repo: TableroRepositorio, c: Contenido) => new ObtenerTablero(repo, c.reglas, config.umbralCertificacion),
      inject: [TABLERO_REPO, CONTENIDO],
    },
  ],
})
export class TableroModule {}
