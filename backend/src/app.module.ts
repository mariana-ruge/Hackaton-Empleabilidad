import { Logger, Module } from '@nestjs/common';
import { CasosAdminController } from './casos-admin/casos-admin.controller';
import { ImportacionController } from './importacion/importacion.controller';
import { CerrarPracticaUseCase } from './practica/application/cerrar-practica.usecase';
import { EnviarMensajeUseCase } from './practica/application/enviar-mensaje.usecase';
import { IniciarPracticaUseCase } from './practica/application/iniciar-practica.usecase';
import { TOKENS } from './practica/domain/ports';
import { PracticaController } from './practica/infrastructure/http/practica.controller';
import { ClaudeAdapter } from './practica/infrastructure/llm/claude.adapter';
import { DemoAdapter } from './practica/infrastructure/llm/demo.adapter';
import { GeminiAdapter } from './practica/infrastructure/llm/gemini.adapter';
import { OrquestadorIASegura } from './practica/infrastructure/llm/orquestador-ia.adapter';
import { RedAdaptativaProfunda } from './practica/infrastructure/llm/red-adaptativa.mlp';
import { EvaluadorTonoVozMLP } from './practica/infrastructure/llm/tono-voz.mlp';
import { ModeloHabilidadesAcompanamiento } from './practica/infrastructure/llm/habilidades-acompanamiento.mlp';
import { SesionMemoryRepository } from './practica/infrastructure/memory/sesion-memory.repository';
import { PiiFilterAdapter } from './practica/infrastructure/privacy/pii-filter.adapter';
import { RecordacionController } from './recordacion/recordacion.controller';
import { DatosSinteticosStore } from './shared/infrastructure/datos-sinteticos.store';
import { TableroController } from './tablero/tablero.controller';
import { TrayectoriaController } from './trayectoria/trayectoria.controller';
import { WikiController } from './wiki/wiki.controller';

const logger = new Logger('AppModule');

@Module({
  controllers: [
    PracticaController,
    TrayectoriaController,
    TableroController,
    WikiController,
    RecordacionController,
    CasosAdminController,
    ImportacionController,
  ],
  providers: [
    DatosSinteticosStore,
    IniciarPracticaUseCase,
    EnviarMensajeUseCase,
    CerrarPracticaUseCase,
    { provide: TOKENS.PII_FILTER, useClass: PiiFilterAdapter },
    { provide: TOKENS.SESION_REPO, useClass: SesionMemoryRepository },
    { provide: TOKENS.RED_ADAPTATIVA, useClass: RedAdaptativaProfunda },
    { provide: TOKENS.EVALUADOR_VOZ, useClass: EvaluadorTonoVozMLP },
    { provide: TOKENS.MODELO_HABILIDADES, useClass: ModeloHabilidadesAcompanamiento },
    { provide: TOKENS.PROVEEDOR_RESPALDO, useClass: DemoAdapter },
    {
      provide: TOKENS.PROVEEDOR_IA,
      useFactory: () => {
        const tipo = (process.env.IA_PROVEEDOR ?? 'demo').toLowerCase();
        const geminiKey = process.env.GEMINI_API_KEY;
        const geminiModel = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';
        const claudeKey = process.env.ANTHROPIC_API_KEY;
        const claudeModel = process.env.CLAUDE_MODEL ?? 'claude-sonnet-4-20250514';
        const respaldo = new DemoAdapter();

        if ((tipo === 'gemini' || (tipo === 'auto' && geminiKey)) && geminiKey && !geminiKey.includes('reemplazar')) {
          logger.log(`Puerto PROVEEDOR_IA cableado a OrquestadorIASegura(GeminiAdapter:${geminiModel})`);
          return new OrquestadorIASegura(new GeminiAdapter(geminiKey, geminiModel), respaldo);
        }
        if (tipo === 'claude' && claudeKey && !claudeKey.includes('reemplazar')) {
          logger.log(`Puerto PROVEEDOR_IA cableado a OrquestadorIASegura(ClaudeAdapter:${claudeModel})`);
          return new OrquestadorIASegura(new ClaudeAdapter(claudeKey, claudeModel), respaldo);
        }
        logger.log('Puerto PROVEEDOR_IA cableado a OrquestadorIASegura(DemoAdapter)');
        return new OrquestadorIASegura(respaldo, respaldo);
      },
    },
  ],
})
export class AppModule {}
