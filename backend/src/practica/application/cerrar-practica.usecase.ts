import { Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { VozRepositorio } from '../../simulador-voz/voz.repositorio';
import { analizarLenguajeClaro, detectarTratoHostil } from '../domain/lenguaje-claro.service';
import { ProveedorIAPort, SesionRepositoryPort, TOKENS } from '../domain/ports';
import { RedAdaptativaProfunda } from '../infrastructure/llm/red-adaptativa.mlp';
import { ModeloHabilidadesAcompanamiento } from '../infrastructure/llm/habilidades-acompanamiento.mlp';

@Injectable()
export class CerrarPracticaUseCase {
  private readonly logger = new Logger(CerrarPracticaUseCase.name);

  constructor(
    @Inject(VozRepositorio) private readonly repo: VozRepositorio,
    @Inject(TOKENS.SESION_REPO) private readonly sesionRepo: SesionRepositoryPort,
    @Inject(TOKENS.PROVEEDOR_IA) private readonly proveedorIA: ProveedorIAPort,
    @Inject(TOKENS.PROVEEDOR_RESPALDO) private readonly respaldo: ProveedorIAPort,
    @Optional() @Inject(TOKENS.RED_ADAPTATIVA) private readonly redAdaptativa?: RedAdaptativaProfunda,
    @Optional() @Inject(TOKENS.MODELO_HABILIDADES) private readonly modeloHabilidades?: ModeloHabilidadesAcompanamiento,
  ) {}

  async ejecutar(sesionId: string) {
    const sesion = this.sesionRepo.obtener(sesionId);
    if (!sesion) {
      throw new NotFoundException('La sesión no existe o ya fue cerrada y borrada.');
    }

    const caso = await this.repo.caso(sesion.casoId);
    if (!caso) throw new NotFoundException('El caso de la sesión ya no existe.');
    const mensajesServidor = sesion.turnos.filter((t) => t.rol === 'servidor').map((t) => t.mensaje);
    const metricasCodigo = analizarLenguajeClaro(mensajesServidor);

    let evaluacion;
    try {
      evaluacion = await this.proveedorIA.evaluar(
        caso,
        sesion.turnos,
        this.repo.rubricaTexto,
        metricasCodigo,
      );
    } catch (err) {
      this.logger.warn(`Fallback en evaluar(): ${(err as Error).message}`);
      evaluacion = await this.respaldo.evaluar(
        caso,
        sesion.turnos,
        this.repo.rubricaTexto,
        metricasCodigo,
      );
    }

    const analisisHostil = detectarTratoHostil(mensajesServidor);
    const huboMalTrato =
      analisisHostil.hostil ||
      (evaluacion.puntajes.contener <= 1 && evaluacion.satisfaccion_simulada_final <= 20);

    // Calibración estricta ante groserías, insultos o desprecio ciudadano
    if (analisisHostil.hostil) {
      evaluacion = {
        ...evaluacion,
        satisfaccion_simulada_final: Math.min(evaluacion.satisfaccion_simulada_final, 10),
        puntajes: {
          hacer: Math.min(evaluacion.puntajes.hacer, 1),
          contener: 0,
          solucionar: Math.min(evaluacion.puntajes.solucionar, 1),
          reaccionar: Math.min(evaluacion.puntajes.reaccionar, 1),
        },
        feedback: {
          ...evaluacion.feedback,
          fortaleza:
            'Completaste la simulación; el foco prioritario es garantizar trato digno y respetuoso en cada turno.',
          mejora: `Se detectó trato irrespetuoso u hostil (${analisisHostil.coincidencias.join(', ')}). Evita descalificar o confrontar a la ciudadanía: escucha, valida y orienta con calma.`,
        },
      };
    } else if (huboMalTrato) {
      evaluacion = {
        ...evaluacion,
        puntajes: {
          ...evaluacion.puntajes,
          hacer: Math.min(evaluacion.puntajes.hacer, 2),
          reaccionar: Math.min(evaluacion.puntajes.reaccionar, 1),
        },
      };
    }

    const turnosVoz = sesion.turnos
      .filter((t) => t.rol === 'servidor' && t.tonoVoz)
      .map((t) => t.tonoVoz!);

    const prosodiaCruda =
      turnosVoz.length > 0
        ? Number((turnosVoz.reduce((s, v) => s + v.puntajeProsodia, 0) / turnosVoz.length).toFixed(1))
        : null;

    const resumenVoz =
      turnosVoz.length > 0 && prosodiaCruda !== null
        ? huboMalTrato
          ? {
              turnosConVoz: turnosVoz.length,
              puntajeProsodiaPromedio: Math.min(prosodiaCruda, 1.2),
              tonoUltimoTurno: 'Trato hostil o sin contención (el volumen no compensa el mensaje)',
              recomendacionVoz:
                'Aunque el volumen o ritmo vocal sean estables, el mensaje resultó hostil o poco respetuoso. La serenidad vocal debe ir acompañada de palabras respetuosas y empatía.',
            }
          : {
              turnosConVoz: turnosVoz.length,
              puntajeProsodiaPromedio: prosodiaCruda,
              tonoUltimoTurno: turnosVoz[turnosVoz.length - 1].etiqueta,
              recomendacionVoz: turnosVoz[turnosVoz.length - 1].recomendacionVoz,
            }
        : null;

    // Si predominó un tono tenso o elevado en voz, aplica tope en el eje Contener
    if (turnosVoz.some((v) => v.tonoDetectado === 'tenso_elevado')) {
      evaluacion = {
        ...evaluacion,
        puntajes: {
          ...evaluacion.puntajes,
          contener: Math.min(evaluacion.puntajes.contener, 2),
        },
      };
    }

    const practicaGuardada = await this.repo.guardarPractica(
      Number(sesion.cuidadorId),
      caso,
      sesion.emocionActual,
      evaluacion,
      this.proveedorIA.nombre,
    );

    // Aprendizaje en línea ligero (4 floats por servidor, sin guardar conversación)
    const adaptadorActualizado = this.redAdaptativa?.actualizarAdaptadorPersonal(
      sesion.cuidadorId,
      evaluacion.puntajes,
    );

    const habilidadesDesarrolladas = this.modeloHabilidades?.evaluarConversacion(
      mensajesServidor,
      resumenVoz?.puntajeProsodiaPromedio,
      {
        tratoHostil: analisisHostil.hostil,
        satisfaccionFinal: evaluacion.satisfaccion_simulada_final,
      },
    ) ?? null;

    // Ley 1581: borrar la conversación inmediatamente al cerrar
    const borrada = this.sesionRepo.eliminar(sesionId);

    return {
      practicaId: practicaGuardada.id,
      conversacionBorrada: borrada,
      adaptadorPersonalActualizado: Boolean(adaptadorActualizado),
      resumenVoz,
      habilidadesDesarrolladas,
      evaluacion,
    };
  }
}
