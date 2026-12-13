import { Logger, Module } from '@nestjs/common';
import { CasosAdminController } from '../casos-admin/casos-admin.controller';
import { CerrarPracticaUseCase } from '../practica/application/cerrar-practica.usecase';
import { EnviarMensajeUseCase } from '../practica/application/enviar-mensaje.usecase';
import { IniciarPracticaUseCase } from '../practica/application/iniciar-practica.usecase';
import { TOKENS } from '../practica/domain/ports';
import { SimuladorVozController } from '../practica/infrastructure/http/simulador-voz.controller';
import { ClaudeAdapter } from '../practica/infrastructure/llm/claude.adapter';
import { DemoAdapter } from '../practica/infrastructure/llm/demo.adapter';
import { GeminiAdapter } from '../practica/infrastructure/llm/gemini.adapter';
import { ModeloHabilidadesAcompanamiento } from '../practica/infrastructure/llm/habilidades-acompanamiento.mlp';
import { OrquestadorIASegura } from '../practica/infrastructure/llm/orquestador-ia.adapter';
import { RedAdaptativaProfunda } from '../practica/infrastructure/llm/red-adaptativa.mlp';
import { EvaluadorTonoVozMLP } from '../practica/infrastructure/llm/tono-voz.mlp';
import { SesionMemoryRepository } from '../practica/infrastructure/memory/sesion-memory.repository';
import { PiiFilterAdapter } from '../practica/infrastructure/privacy/pii-filter.adapter';
import { RecordacionController } from '../recordacion/recordacion.controller';
import { config } from '../shared/infrastructure/config';
import { VozRepositorio } from './voz.repositorio';

const logger = new Logger('SimuladorVoz');
const clave = (k?: string) => (k && !k.includes('reemplazar') ? k : undefined);

/**
 * Simulador por voz (aporte de Mariana): ciudadano con avatar y voz, métricas de tono,
 * redes MLP (perfil adaptativo, tono de voz, habilidades) y blindaje anti-alucinación.
 * Casos, servidores, prácticas y pulsos viven en Postgres (VozRepositorio); solo la conversación en curso
 * está en memoria y se borra al cerrar (Ley 1581). Queda montado bajo /voz (ver app.module.ts).
 */
@Module({
  controllers: [SimuladorVozController, CasosAdminController, RecordacionController],
  providers: [
    VozRepositorio,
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
        const geminiKey = clave(process.env.GEMINI_API_KEY);
        const claudeKey = clave(config.ia.anthropicApiKey);
        const respaldo = new DemoAdapter();

        if (geminiKey && (tipo === 'gemini' || tipo === 'auto')) {
          const modelo = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';
          logger.log(`IA del simulador por voz: Gemini (${modelo}) con guardas y respaldo demo`);
          return new OrquestadorIASegura(new GeminiAdapter(geminiKey, modelo), respaldo);
        }
        if (claudeKey && tipo === 'claude') {
          logger.log(`IA del simulador por voz: Claude (${config.ia.modelo}) con guardas y respaldo demo`);
          return new OrquestadorIASegura(new ClaudeAdapter(claudeKey, config.ia.modelo), respaldo);
        }
        logger.log('IA del simulador por voz: demo (reglas deterministas) con guardas');
        return new OrquestadorIASegura(respaldo, respaldo);
      },
    },
  ],
})
export class SimuladorVozModule {}
