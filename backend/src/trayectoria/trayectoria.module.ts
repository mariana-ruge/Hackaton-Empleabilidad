import { Module } from '@nestjs/common';
import { Pool } from 'pg';
import { PracticaModule } from '../practica/practica.module';
import { CasoRepositorio, PRACTICA_TOKENS, PracticaRepositorio } from '../practica/domain/ports/out';
import { RECORDACION_PENDIENTE, RecordacionModule } from '../recordacion/recordacion.module';
import { Usuario } from '../shared/domain/tipos';
import { Contenido } from '../shared/infrastructure/contenido/contenido';
import { CONTENIDO } from '../shared/infrastructure/contenido/contenido.module';
import { Consultas, CONSULTAS, PG_POOL } from '../shared/infrastructure/database/database.module';
import { ObtenerPendientes, ObtenerTrayectoria, RegistrarPulso } from './application/trayectoria.usecases';
import { TRAYECTORIA_REPO, TrayectoriaRepositorio } from './domain/trayectoria';
import { TrayectoriaController } from './infrastructure/http/trayectoria.controller';
import { PgTrayectoriaRepositorio } from './infrastructure/persistence/pg-trayectoria.repositorio';

@Module({
  imports: [PracticaModule, RecordacionModule],
  controllers: [TrayectoriaController],
  providers: [
    {
      provide: TRAYECTORIA_REPO,
      useFactory: (pool: Pool, consultas: Consultas) => new PgTrayectoriaRepositorio(pool, consultas),
      inject: [PG_POOL, CONSULTAS],
    },
    {
      provide: ObtenerTrayectoria,
      useFactory: (repo: TrayectoriaRepositorio, c: Contenido) => new ObtenerTrayectoria(repo, c.reglas),
      inject: [TRAYECTORIA_REPO, CONTENIDO],
    },
    {
      provide: ObtenerPendientes,
      useFactory: (casos: CasoRepositorio, practicas: PracticaRepositorio, c: Contenido, pendiente: { ejecutar(u: Usuario): Promise<unknown> }) =>
        new ObtenerPendientes(casos, practicas, c.reglas, (u) => pendiente.ejecutar(u)),
      inject: [PRACTICA_TOKENS.CASOS, PRACTICA_TOKENS.PRACTICAS, CONTENIDO, RECORDACION_PENDIENTE],
    },
    {
      provide: RegistrarPulso,
      useFactory: (repo: TrayectoriaRepositorio) => new RegistrarPulso(repo),
      inject: [TRAYECTORIA_REPO],
    },
  ],
})
export class TrayectoriaModule {}
