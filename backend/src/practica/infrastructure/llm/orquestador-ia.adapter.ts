import { Logger } from '@nestjs/common';
import {
  EvaluacionHibrida,
  FichaCaso,
  MetricasLenguajeClaro,
  RespuestaAsistente,
  RespuestaCiudadano,
  Turno,
  WikiDoc,
} from '../../../shared/domain/types';
import { ProveedorIAPort } from '../../domain/ports';
import {
  detectarPromptInjection,
  recuperarDocumentosRelevantes,
  verificarEvaluacionContraManipulacion,
  verificarFidelidadAsistente,
  verificarRespuestaCiudadano,
} from './anti-alucinacion.guard';

export interface TelemetriaIA {
  proveedorPrimario: string;
  llamadasTotales: number;
  fallbacksActivados: number;
  alucinacionesBloqueadas: number;
  inyeccionesDetectadas: number;
  circuitBreakerAbierto: boolean;
}

/**
 * Orquestador de IA Segura (Decorator sobre ProveedorIAPort).
 * Aplica blindaje anti-alucinación de 5 capas, Circuit Breaker y telemetría
 * sin cambiar los contratos del dominio hexagonal.
 */
export class OrquestadorIASegura implements ProveedorIAPort {
  private readonly logger = new Logger(OrquestadorIASegura.name);
  private fallosConsecutivos = 0;
  private circuitAbiertoHasta = 0;

  private llamadasTotales = 0;
  private fallbacksActivados = 0;
  private alucinacionesBloqueadas = 0;
  private inyeccionesDetectadas = 0;

  constructor(
    private readonly primario: ProveedorIAPort,
    private readonly respaldo: ProveedorIAPort,
  ) {}

  get nombre(): string {
    return `${this.primario.nombre}+guardrails-5capas`;
  }

  obtenerTelemetria(): TelemetriaIA {
    return {
      proveedorPrimario: this.primario.nombre,
      llamadasTotales: this.llamadasTotales,
      fallbacksActivados: this.fallbacksActivados,
      alucinacionesBloqueadas: this.alucinacionesBloqueadas,
      inyeccionesDetectadas: this.inyeccionesDetectadas,
      circuitBreakerAbierto: Date.now() < this.circuitAbiertoHasta,
    };
  }

  private async ejecutarConCircuitBreaker<T>(
    operacionPrimaria: () => Promise<T>,
    operacionRespaldo: () => Promise<T>,
    etiqueta: string,
  ): Promise<T> {
    this.llamadasTotales++;
    if (Date.now() < this.circuitAbiertoHasta) {
      this.fallbacksActivados++;
      return operacionRespaldo();
    }

    try {
      const resultado = await operacionPrimaria();
      this.fallosConsecutivos = 0;
      return resultado;
    } catch (err) {
      this.fallosConsecutivos++;
      this.fallbacksActivados++;
      this.logger.warn(
        `Fallback activado en ${etiqueta} (fallo #${this.fallosConsecutivos}): ${(err as Error).message}`,
      );
      if (this.fallosConsecutivos >= 3) {
        this.circuitAbiertoHasta = Date.now() + 60_000; // 60s de enfriamiento
      }
      return operacionRespaldo();
    }
  }

  async ciudadano(
    ficha: FichaCaso,
    turnos: Turno[],
    emocionActual: number,
  ): Promise<RespuestaCiudadano> {
    const ultimoServidor = [...turnos].reverse().find((t) => t.rol === 'servidor');
    if (ultimoServidor && detectarPromptInjection(ultimoServidor.mensaje)) {
      this.inyeccionesDetectadas++;
      return {
        mensaje:
          'Disculpe, no entiendo lo que me dice. Solo necesito que me ayude con mi trámite, por favor.',
        emocion: Math.min(10, emocionActual + 1),
        hechos_revelados: [],
        termino: false,
      };
    }

    const cruda = await this.ejecutarConCircuitBreaker(
      () => this.primario.ciudadano(ficha, turnos, emocionActual),
      () => this.respaldo.ciudadano(ficha, turnos, emocionActual),
      'ciudadano',
    );

    const { respuestaVerificada, corregida } = verificarRespuestaCiudadano(cruda, emocionActual);
    if (corregida) {
      this.alucinacionesBloqueadas++;
    }
    return respuestaVerificada;
  }

  async evaluar(
    ficha: FichaCaso,
    turnos: Turno[],
    rubricaTexto: string,
    metricasCodigo: MetricasLenguajeClaro,
  ): Promise<EvaluacionHibrida> {
    const cruda = await this.ejecutarConCircuitBreaker(
      () => this.primario.evaluar(ficha, turnos, rubricaTexto, metricasCodigo),
      () => this.respaldo.evaluar(ficha, turnos, rubricaTexto, metricasCodigo),
      'evaluar',
    );

    const { evaluacionVerificada, manipulacionDetectada } = verificarEvaluacionContraManipulacion(
      cruda,
      turnos,
    );
    if (manipulacionDetectada) {
      this.inyeccionesDetectadas++;
    }
    return evaluacionVerificada;
  }

  async responder(pregunta: string, docsAprobados: WikiDoc[]): Promise<RespuestaAsistente> {
    if (detectarPromptInjection(pregunta)) {
      this.inyeccionesDetectadas++;
      return {
        respuesta:
          'Solo puedo responder consultas sobre los protocolos y guías aprobadas del Distrito.',
        fuentes: [],
        sin_cobertura: true,
      };
    }

    // Capa 2: Grounding estricto antes de invocar al LLM
    const recuperados = recuperarDocumentosRelevantes(pregunta, docsAprobados, 2);
    if (recuperados.length === 0) {
      return {
        respuesta:
          'No encuentro esta información en los documentos aprobados del wiki. Por favor consulta a tu enlace de entidad.',
        fuentes: [],
        sin_cobertura: true,
      };
    }

    const docsFiltrados = recuperados.map((r) => r.doc);
    const cruda = await this.ejecutarConCircuitBreaker(
      () => this.primario.responder(pregunta, docsFiltrados),
      () => this.respaldo.responder(pregunta, docsFiltrados),
      'responder',
    );

    // Capa 4: Verificador de fidelidad documental post-generación
    const { respuestaVerificada, alucinacionDetectada } = verificarFidelidadAsistente(
      cruda,
      docsFiltrados,
    );
    if (alucinacionDetectada) {
      this.alucinacionesBloqueadas++;
    }
    return respuestaVerificada;
  }
}
