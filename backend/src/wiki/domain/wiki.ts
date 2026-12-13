export interface WikiDoc {
  id: string;
  titulo: string;
  contenido: string;
  fuente: string;
  etiquetas: string[];
  estado: 'borrador' | 'aprobado';
  revisado_el: string | null;
}

export interface RespuestaAsistente {
  respuesta: string;
  fuentes: string[];
  sin_cobertura: boolean;
}

export const SIN_COBERTURA =
  'No encuentro esta información en los documentos aprobados del wiki. Por favor consulta a tu enlace de entidad.';

export interface WikiRepositorio {
  listar(incluirBorradores: boolean): Promise<WikiDoc[]>;
  porId(id: string): Promise<WikiDoc | null>;
  /** Búsqueda de texto completo solo sobre documentos aprobados. */
  buscarAprobados(pregunta: string, n: number): Promise<WikiDoc[]>;
  crearBorrador(doc: Omit<WikiDoc, 'estado' | 'revisado_el'>, entidadId: number): Promise<void>;
  aprobar(id: string): Promise<boolean>;
  registrarConsulta(cuidadorId: number, docs: string[], conCobertura: boolean): Promise<void>;
  /** Evento 'consejo' aparte, para no inflar el Indicador 4 (consultas al wiki). */
  registrarConsejo(cuidadorId: number, docs: string[]): Promise<void>;
}

/** Asistente que responde SOLO con contenido aprobado y cita la fuente. */
export interface AsistentePort {
  readonly nombre: string;
  responder(pregunta: string, docs: WikiDoc[]): Promise<RespuestaAsistente>;
}

export const WIKI_TOKENS = { REPO: Symbol('WIKI_REPO'), ASISTENTE: Symbol('ASISTENTE') };

/** La IA solo puede citar documentos que se le entregaron; si no cita ninguno, no hay cobertura. */
export function validarRespuesta(r: RespuestaAsistente, docs: WikiDoc[]): RespuestaAsistente {
  const ids = new Set(docs.map((d) => d.id));
  const fuentes = [...new Set(r.fuentes.filter((f) => ids.has(f)))];
  if (r.sin_cobertura || !fuentes.length) return { respuesta: SIN_COBERTURA, fuentes: [], sin_cobertura: true };
  return { respuesta: r.respuesta, fuentes, sin_cobertura: false };
}
