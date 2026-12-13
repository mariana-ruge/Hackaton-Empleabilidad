import { Logger } from '@nestjs/common';
import { z } from 'zod';
import { normalizar } from '../../shared/domain/tipos';
import { ClaudeCliente, conRespaldo } from '../../shared/infrastructure/ia/claude.cliente';
import { AsistentePort, RespuestaAsistente, WikiDoc } from '../domain/wiki';

const PALABRAS_VACIAS = new Set(['para', 'como', 'cómo', 'cuál', 'cual', 'qué', 'que', 'debo', 'hacer', 'una', 'unos', 'unas', 'cuando', 'cuándo', 'donde', 'dónde', 'tiene', 'esta', 'este', 'sobre', 'entre', 'desde', 'hasta']);

/** Respuesta extractiva sin IA: frases del documento más relevante que contienen palabras de la pregunta. */
export class AsistenteDemo implements AsistentePort {
  readonly nombre = 'demo';

  async responder(pregunta: string, docs: WikiDoc[]): Promise<RespuestaAsistente> {
    const claves = normalizar(pregunta)
      .split(/[^a-záéíóúñü0-9]+/)
      .filter((p) => p.length > 3 && !PALABRAS_VACIAS.has(p));
    const doc = docs[0];
    const frases = doc.contenido.split(/(?<=[.:])\s+(?=\d\)|[A-ZÁÉÍÓÚ])/).map((f) => f.trim()).filter(Boolean);
    const elegidas = frases.filter((f) => claves.some((c) => normalizar(f).includes(c.slice(0, Math.max(4, c.length - 2))))).slice(0, 3);
    const texto = (elegidas.length ? elegidas : frases.slice(0, 2)).join(' ');
    return { respuesta: `Según "${doc.titulo}": ${texto}`, fuentes: [doc.id], sin_cobertura: false };
  }
}

const RespuestaSchema = z.object({ respuesta: z.string(), fuentes: z.array(z.string()), sin_cobertura: z.boolean() });

export class AsistenteClaude implements AsistentePort {
  readonly nombre: string;
  private readonly log = new Logger('IA');

  constructor(
    private readonly claude: ClaudeCliente,
    private readonly prompt: string,
    private readonly respaldo: AsistentePort,
  ) {
    this.nombre = `claude:${claude.modelo}`;
  }

  responder(pregunta: string, docs: WikiDoc[]): Promise<RespuestaAsistente> {
    const documentos = docs
      .map((d) => `<documento id="${d.id}" titulo="${d.titulo}" fuente="${d.fuente}">\n${d.contenido}\n</documento>`)
      .join('\n');
    const usuario = `<documentos>\n${documentos}\n</documentos>\n\n<pregunta_usuario>${pregunta.replace(/[<>]/g, '')}</pregunta_usuario>`;
    return conRespaldo(
      () => this.claude.generar(this.prompt, usuario, RespuestaSchema, 'low', 2000),
      () => this.respaldo.responder(pregunta, docs),
      (err) => this.log.warn(`Asistente: Claude falló (${(err as Error).message})`),
    );
  }
}
