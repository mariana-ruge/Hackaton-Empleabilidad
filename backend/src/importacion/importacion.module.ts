import { Module } from '@nestjs/common';
import { Pool } from 'pg';
import { PG_POOL } from '../shared/infrastructure/database/database.module';
import { ImportarCsv } from './application/importar-csv';
import { IMPORTACION_REPO, ImportacionRepositorio } from './domain/csv';
import { ImportacionController, PgImportacionRepositorio } from './infrastructure/importacion.adapters';

@Module({
  controllers: [ImportacionController],
  providers: [
    { provide: PgImportacionRepositorio, useFactory: (pool: Pool) => new PgImportacionRepositorio(pool), inject: [PG_POOL] },
    { provide: IMPORTACION_REPO, useExisting: PgImportacionRepositorio },
    { provide: ImportarCsv, useFactory: (repo: ImportacionRepositorio) => new ImportarCsv(repo), inject: [IMPORTACION_REPO] },
  ],
})
export class ImportacionModule {}
