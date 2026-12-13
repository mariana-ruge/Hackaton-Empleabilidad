import { Module } from '@nestjs/common';
import { Pool } from 'pg';
import { config } from '../shared/infrastructure/config';
import { Contenido } from '../shared/infrastructure/contenido/contenido';
import { CONTENIDO } from '../shared/infrastructure/contenido/contenido.module';
import { PG_POOL } from '../shared/infrastructure/database/database.module';
import { ClaudeCliente } from '../shared/infrastructure/ia/claude.cliente';
import { CLAUDE } from '../shared/infrastructure/ia/ia.module';
import { CerrarPractica } from './application/cerrar-practica';
import { EnviarMensaje } from './application/enviar-mensaje';
import { IniciarPractica } from './application/iniciar-practica';
import {
  CasoRepositorio,
  CiudadanoIAPort,
  ConversacionStore,
  EvaluadorIAPort,
  FiltroPiiPort,
  PRACTICA_TOKENS as T,
  PracticaRepositorio,
} from './domain/ports/out';
import { PracticaController } from './infrastructure/http/practica.controller';
import { CiudadanoDemo } from './infrastructure/llm/ciudadano-demo';
import { CiudadanoClaude, EvaluadorClaude } from './infrastructure/llm/claude.adapters';
import { EvaluadorDemo } from './infrastructure/llm/evaluador-demo';
import { ConversacionMemoriaStore } from './infrastructure/memory/conversacion-memoria.store';
import { PgCasoRepositorio, PgPracticaRepositorio } from './infrastructure/persistence/pg.repositorios';
import { FiltroPii } from './infrastructure/privacy/filtro-pii';

/** Cablea los puertos de la práctica con sus adaptadores (hexagonal). */
@Module({
  controllers: [PracticaController],
  providers: [
    // Puertos de salida -> adaptadores
    { provide: T.CASOS, useFactory: (pool: Pool) => new PgCasoRepositorio(pool), inject: [PG_POOL] },
    { provide: T.PRACTICAS, useFactory: (pool: Pool) => new PgPracticaRepositorio(pool), inject: [PG_POOL] },
    { provide: T.CONVERSACIONES, useFactory: () => new ConversacionMemoriaStore() },
    { provide: T.FILTRO_PII, useFactory: () => new FiltroPii() },
    {
      provide: T.CIUDADANO,
      useFactory: (claude: ClaudeCliente | null, c: Contenido) =>
        claude ? new CiudadanoClaude(claude, c.prompts.ciudadano, new CiudadanoDemo()) : new CiudadanoDemo(),
      inject: [CLAUDE, CONTENIDO],
    },
    {
      provide: T.EVALUADOR,
      useFactory: (claude: ClaudeCliente | null, c: Contenido) => {
        const demo = new EvaluadorDemo(c.reglas.recomendacionPorEje);
        return claude ? new EvaluadorClaude(claude, c.prompts.evaluador, c.rubrica, demo) : demo;
      },
      inject: [CLAUDE, CONTENIDO],
    },
    // Puertos de entrada -> casos de uso
    {
      provide: T.INICIAR,
      useFactory: (casos: CasoRepositorio, practicas: PracticaRepositorio, store: ConversacionStore, c: Contenido) =>
        new IniciarPractica(casos, practicas, store, {
          duracionSeg: config.duracionPracticaSeg,
          ventana: c.reglas.ventanaHistorialPracticas,
          excluir: c.reglas.excluirUltimosCasos,
        }),
      inject: [T.CASOS, T.PRACTICAS, T.CONVERSACIONES, CONTENIDO],
    },
    {
      provide: T.ENVIAR,
      useFactory: (store: ConversacionStore, ciudadano: CiudadanoIAPort, filtro: FiltroPiiPort) =>
        new EnviarMensaje(store, ciudadano, filtro),
      inject: [T.CONVERSACIONES, T.CIUDADANO, T.FILTRO_PII],
    },
    {
      provide: T.CERRAR,
      useFactory: (store: ConversacionStore, practicas: PracticaRepositorio, evaluador: EvaluadorIAPort, c: Contenido) =>
        new CerrarPractica(store, practicas, evaluador, {
          xp: c.reglas.xp,
          ventana: c.reglas.ventanaHistorialPracticas,
          rubricaVersion: c.rubricaVersion,
        }),
      inject: [T.CONVERSACIONES, T.PRACTICAS, T.EVALUADOR, CONTENIDO],
    },
  ],
  exports: [T.EVALUADOR, T.CASOS, T.PRACTICAS],
})
export class PracticaModule {}
