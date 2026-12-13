import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  EvaluacionTonoVoz,
  MetricasVoz,
  MetricasVozSchema,
  Turno,
} from '../../shared/domain/types';
import { DatosSinteticosStore } from '../../shared/infrastructure/datos-sinteticos.store';
import { PiiFilterPort, ProveedorIAPort, SesionRepositoryPort, TOKENS } from '../domain/ports';
import { EvaluadorTonoVozMLP } from '../infrastructure/llm/tono-voz.mlp';

@Injectable()
export class EnviarMensajeUseCase {
  private readonly logger = new Logger(EnviarMensajeUseCase.name);

  constructor(
    @Inject(DatosSinteticosStore) private readonly store: DatosSinteticosStore,
    @Inject(TOKENS.SESION_REPO) private readonly sesionRepo: SesionRepositoryPort,
    @Inject(TOKENS.PII_FILTER) private readonly piiFilter: PiiFilterPort,
    @Inject(TOKENS.PROVEEDOR_IA) private readonly proveedorIA: ProveedorIAPort,
    @Inject(TOKENS.PROVEEDOR_RESPALDO) private readonly respaldo: ProveedorIAPort,
    @Optional() @Inject(TOKENS.EVALUADOR_VOZ) private readonly evaluadorVoz?: EvaluadorTonoVozMLP,
  ) {}

  async ejecutar(sesionId: string, mensajeCrudo: string, metricasVozCrudas?: MetricasVoz) {
    const sesion = this.sesionRepo.obtener(sesionId);
    if (!sesion) {
      throw new NotFoundException('La sesión no existe, ya fue cerrada o expiró.');
    }
    if (!mensajeCrudo || !mensajeCrudo.trim()) {
      throw new BadRequestException('El mensaje del servidor no puede estar vacío.');
    }

    let tonoVoz: EvaluacionTonoVoz | undefined;
    if (metricasVozCrudas && this.evaluadorVoz) {
      const parsed = MetricasVozSchema.safeParse(metricasVozCrudas);
      if (parsed.success) {
        tonoVoz = this.evaluadorVoz.evaluar(parsed.data);
      }
    }

    const caso = this.store.casos.find((c) => c.id === sesion.casoId)!;
    const { textoLimpio, hallazgos } = this.piiFilter.filtrar(mensajeCrudo);

    // Detectar si el servidor repitió el mismo mensaje (o casi igual) que su turno anterior
    const ultimoMensajeServidor = [...sesion.turnos].reverse().find((t) => t.rol === 'servidor')?.mensaje ?? '';
    const normalizar = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    const normActual = normalizar(textoLimpio);
    const normPrevio = normalizar(ultimoMensajeServidor);
    let repitioMensaje = false;
    if (normPrevio.length > 0) {
      if (normActual === normPrevio) {
        repitioMensaje = true;
      } else {
        const setA = new Set(normActual.split(' ').filter((w) => w.length >= 3));
        const setB = new Set(normPrevio.split(' ').filter((w) => w.length >= 3));
        const inter = [...setA].filter((w) => setB.has(w)).length;
        const solapamiento = inter / Math.max(1, Math.min(setA.size, setB.size));
        repitioMensaje = setA.size > 0 && solapamiento >= 0.65;
      }
    }

    const pasoClave = caso.solucion_correcta[0] ?? 'Revisemos juntos el paso exacto de su trámite';
    const respuestasSugeridas = repitioMensaje
      ? [
          'Entiendo su molestia. Le estoy escuchando atentamente; revisemos juntos con calma su solicitud.',
          `Le confirmo con seguridad el siguiente paso: ${pasoClave}. ¿Desea que lo revisemos juntos?`,
          'En resumen, con estos pasos queda resuelto su trámite. ¿Me confirma si quedó claro o tiene alguna duda?',
        ]
      : [];

    const turnoServidor: Turno = {
      rol: 'servidor',
      mensaje: textoLimpio,
      tonoVoz,
      timestamp: new Date().toISOString(),
    };

    const emocionBase = tonoVoz
      ? Math.max(0, Math.min(10, sesion.emocionActual + tonoVoz.impactoEmocionCiudadano))
      : sesion.emocionActual;

    const turnosConEntrada = [...sesion.turnos, turnoServidor];
    let respuesta;
    try {
      respuesta = await this.proveedorIA.ciudadano(caso, turnosConEntrada, emocionBase);
    } catch (err) {
      this.logger.warn(`Fallback en ciudadano(): ${(err as Error).message}`);
      respuesta = await this.respaldo.ciudadano(caso, turnosConEntrada, emocionBase);
    }

    const turnoCiudadano: Turno = {
      rol: 'ciudadano',
      mensaje: respuesta.mensaje,
      emocion: respuesta.emocion,
      timestamp: new Date().toISOString(),
    };

    sesion.turnos.push(turnoServidor, turnoCiudadano);
    sesion.emocionActual = respuesta.emocion;
    this.sesionRepo.guardar(sesion);

    return {
      sesionId,
      ciudadano: respuesta,
      tonoVoz: tonoVoz ?? null,
      respuestasSugeridas,
      piiRedactado: hallazgos,
      turnosUsados: sesion.turnos.filter((t) => t.rol === 'servidor').length,
      maxTurnos: caso.max_turnos,
    };
  }
}
