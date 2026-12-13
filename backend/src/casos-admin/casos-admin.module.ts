import { Module } from '@nestjs/common';
import { Pool } from 'pg';
import { EvaluadorIAPort, PRACTICA_TOKENS } from '../practica/domain/ports/out';
import { CiudadanoDemo } from '../practica/infrastructure/llm/ciudadano-demo';
import { PracticaModule } from '../practica/practica.module';
import { PG_POOL } from '../shared/infrastructure/database/database.module';
import { GestionarCasos } from './application/casos-admin.usecases';
import { CASOS_ADMIN_REPO, CasosAdminRepositorio } from './domain/prueba-caso';
import { CasosAdminController, PgCasosAdminRepositorio } from './infrastructure/casos-admin.adapters';

@Module({
  imports: [PracticaModule],
  controllers: [CasosAdminController],
  providers: [
    { provide: CASOS_ADMIN_REPO, useFactory: (pool: Pool) => new PgCasosAdminRepositorio(pool), inject: [PG_POOL] },
    {
      provide: GestionarCasos,
      // El ciudadano de la prueba es el determinista: así la prueba es repetible.
      useFactory: (repo: CasosAdminRepositorio, evaluador: EvaluadorIAPort) =>
        new GestionarCasos(repo, new CiudadanoDemo(), evaluador),
      inject: [CASOS_ADMIN_REPO, PRACTICA_TOKENS.EVALUADOR],
    },
  ],
})
export class CasosAdminModule {}
