import { Module } from '@nestjs/common';
import { Pool } from 'pg';
import { config } from '../shared/infrastructure/config';
import { Contenido } from '../shared/infrastructure/contenido/contenido';
import { CONTENIDO } from '../shared/infrastructure/contenido/contenido.module';
import { PG_POOL } from '../shared/infrastructure/database/database.module';
import { CentroDistrital, GestionEntidad } from './application/gestion.usecases';
import { MallaAprendizaje } from './application/malla.usecases';
import { Capsulas, Cursos, Diagnostico, ResumenServidor, RetosDiarios } from './application/servidor.usecases';
import { CuidaController, GestionController } from './infrastructure/cuida.controller';
import { PgCuidaRepositorio } from './infrastructure/pg-cuida.repositorio';

const REPO = Symbol('CUIDA_REPO');
const conRepo = <T>(Clase: new (r: PgCuidaRepositorio, c: Contenido) => T) => ({
  provide: Clase,
  useFactory: (r: PgCuidaRepositorio, c: Contenido) => new Clase(r, c),
  inject: [REPO, CONTENIDO],
});

/** CUIDA: diagnóstico, ruta, malla curricular, retos, logros y progreso del servidor; gestión de la entidad y del Distrito. */
@Module({
  controllers: [CuidaController, GestionController],
  providers: [
    { provide: REPO, useFactory: (pool: Pool) => new PgCuidaRepositorio(pool), inject: [PG_POOL] },
    conRepo(ResumenServidor),
    conRepo(Diagnostico),
    conRepo(RetosDiarios),
    conRepo(Capsulas),
    conRepo(Cursos),
    conRepo(MallaAprendizaje),
    conRepo(GestionEntidad),
    {
      provide: CentroDistrital,
      useFactory: (r: PgCuidaRepositorio, c: Contenido) => new CentroDistrital(r, c, config.umbralCertificacion),
      inject: [REPO, CONTENIDO],
    },
  ],
})
export class CuidaModule {}
