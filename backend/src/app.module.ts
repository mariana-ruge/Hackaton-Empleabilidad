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
    { provide: TOKENS.PROVEEDOR_RESPALDO, useClass: DemoAdapter },
    {
      provide: TOKENS.PROVEEDOR_IA,
      useFactory: () => {
        const tipo = (process.env.IA_PROVEEDOR ?? 'demo').toLowerCase();
        const apiKey = process.env.ANTHROPIC_API_KEY;
        const model = process.env.CLAUDE_MODEL ?? 'claude-sonnet-4-20250514';

        if (tipo === 'claude' && apiKey && !apiKey.includes('reemplazar')) {
          logger.log(`Puerto PROVEEDOR_IA cableado a ClaudeAdapter (${model})`);
          return new ClaudeAdapter(apiKey, model);
        }
        logger.log('Puerto PROVEEDOR_IA cableado a DemoAdapter (modo determinista)');
        return new DemoAdapter();
      },
    },
  ],
})
export class AppModule {}
