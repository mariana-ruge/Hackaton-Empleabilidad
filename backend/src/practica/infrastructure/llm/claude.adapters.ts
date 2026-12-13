import { Logger } from '@nestjs/common';
import { z } from 'zod';
import { FichaCaso, fichaParaIA } from '../../../shared/domain/ficha-caso';
import { acotar, EjeSchema } from '../../../shared/domain/tipos';
import { ClaudeCliente, conRespaldo } from '../../../shared/infrastructure/ia/claude.cliente';
import { Conversacion, Turno } from '../../domain/entities/conversacion';
import { CiudadanoIAPort, EvaluacionIA, EvaluadorIAPort, RespuestaCiudadano } from '../../domain/ports/out';

const log = new Logger('IA');

/** Escapa los delimitadores para que el texto del servidor no pueda cerrar las etiquetas. */
function comoDato(texto: string): string {
  return texto.replace(/</g, '‹').replace(/>/g, '›');
}

function transcripcion(turnos: Turno[]): string {
  return turnos
    .map((t) =>
      t.autor === 'servidor'
        ? `<respuesta_servidor>${comoDato(t.texto)}</respuesta_servidor>`
        : `<ciudadano emocion="${t.emocion ?? ''}">${comoDato(t.texto)}</ciudadano>`,
    )
    .join('\n');
}

// Esquemas de salida estructurada (sin límites numéricos: se acotan en código).
const RespuestaCiudadanoSchema = z.object({
  mensaje: z.string(),
  emocion: z.number(),
  hechos_revelados: z.array(z.string()),
  termino: z.boolean(),
  motivo_cierre: z.enum(['ninguno', 'resuelto', 'perdio_paciencia', 'tiempo_agotado']),
});

const EvaluacionSchema = z.object({
  evidencias: z.array(z.object({ eje: EjeSchema, cita: z.string(), justificacion: z.string() })),
  puntajes: z.object({ hacer: z.number(), contener: z.number(), solucionar: z.number(), reaccionar: z.number() }),
  feedback: z.object({
    fortaleza: z.string(),
    mejora: z.string(),
    frase_alternativa: z.string(),
    microtarea: z.string(),
  }),
});

export class CiudadanoClaude implements CiudadanoIAPort {
  readonly nombre: string;

  constructor(
    private readonly claude: ClaudeCliente,
    private readonly prompt: string,
    private readonly respaldo: CiudadanoIAPort,
  ) {
    this.nombre = `claude:${claude.modelo}`;
  }

  responder(conv: Conversacion): Promise<RespuestaCiudadano> {
    const usuario = [
      `<ficha>\n${JSON.stringify(fichaParaIA(conv.ficha), null, 2)}\n</ficha>`,
      `Emoción actual: ${conv.emocion}. Turnos del servidor: ${conv.turnosServidor()} de ${conv.ficha.max_turnos}.`,
      `<conversacion>\n${transcripcion(conv.turnos)}\n</conversacion>`,
      'Responde como el ciudadano al último mensaje del servidor.',
    ].join('\n\n');

    return conRespaldo(
      async () => {
        const r = await this.claude.generar(this.prompt, usuario, RespuestaCiudadanoSchema, 'low', 1500);
        return {
          mensaje: r.mensaje.slice(0, 450),
          emocion: acotar(r.emocion, 0, 10),
          hechosRevelados: r.hechos_revelados,
          termino: r.termino,
          motivo: r.motivo_cierre === 'ninguno' ? undefined : r.motivo_cierre,
        };
      },
      () => this.respaldo.responder(conv),
      (err) => log.warn(`Ciudadano: Claude falló, se reintenta o se usa el respaldo demo (${(err as Error).message})`),
    );
  }
}

export class EvaluadorClaude implements EvaluadorIAPort {
  readonly nombre: string;

  constructor(
    private readonly claude: ClaudeCliente,
    private readonly prompt: string,
    private readonly rubrica: string,
    private readonly respaldo: EvaluadorIAPort,
  ) {
    this.nombre = `claude:${claude.modelo}`;
  }

  evaluar(ficha: FichaCaso, turnos: Turno[]): Promise<EvaluacionIA> {
    // Rúbrica y prompt primero (estables), conversación al final.
    const usuario = [
      `<rubrica>\n${this.rubrica}\n</rubrica>`,
      `<ficha>\n${JSON.stringify(fichaParaIA(ficha), null, 2)}\n</ficha>`,
      `<conversacion>\n${transcripcion(turnos)}\n</conversacion>`,
    ].join('\n\n');

    return conRespaldo(
      async () => {
        const r = await this.claude.generar(this.prompt, usuario, EvaluacionSchema, 'medium', 4000);
        return { ...r, proveedor: this.nombre };
      },
      () => this.respaldo.evaluar(ficha, turnos),
      (err) => log.warn(`Evaluador: Claude falló, se reintenta o se usa el respaldo demo (${(err as Error).message})`),
    );
  }
}
