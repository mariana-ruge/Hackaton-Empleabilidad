import { Module } from '@nestjs/common';
import { Pool } from 'pg';
import { Contenido } from '../shared/infrastructure/contenido/contenido';
import { CONTENIDO } from '../shared/infrastructure/contenido/contenido.module';
import { PG_POOL } from '../shared/infrastructure/database/database.module';
import { ObtenerRecordacionPendiente, ResponderRecordacion } from './application/recordacion.usecases';
import { RECORDACION_REPO, RecordacionRepositorio } from './domain/recordacion';
import { PgRecordacionRepositorio, RecordacionController } from './infrastructure/recordacion.adapters';

export const RECORDACION_PENDIENTE = ObtenerRecordacionPendiente;

@Module({
  controllers: [RecordacionController],
  providers: [
    { provide: RECORDACION_REPO, useFactory: (pool: Pool) => new PgRecordacionRepositorio(pool), inject: [PG_POOL] },
    {
      provide: ObtenerRecordacionPendiente,
      useFactory: (repo: RecordacionRepositorio, c: Contenido) =>
        new ObtenerRecordacionPendiente(repo, c.preguntasRecordacion, c.reglas.diasRecordacion),
      inject: [RECORDACION_REPO, CONTENIDO],
    },
    {
      provide: ResponderRecordacion,
      useFactory: (repo: RecordacionRepositorio, c: Contenido) => new ResponderRecordacion(repo, c.preguntasRecordacion),
      inject: [RECORDACION_REPO, CONTENIDO],
    },
  ],
  exports: [ObtenerRecordacionPendiente],
})
export class RecordacionModule {}
