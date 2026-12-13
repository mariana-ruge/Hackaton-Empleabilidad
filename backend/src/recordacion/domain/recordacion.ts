/** Pregunta de recordación a los 90 días (Indicador 3). */
export interface Pregunta {
  id: string;
  tema: string;
  pregunta: string;
  opciones: string[];
  opcionCorrecta: string;
  fuente: string;
}

export interface RecordacionRepositorio {
  /** Fecha de la sesión del programa más antigua que ya cumplió `dias` días, o null. */
  sesionCumplida(cuidadorId: number, dias: number): Promise<Date | null>;
  respondidas(cuidadorId: number): Promise<string[]>;
  guardar(cuidadorId: number, preguntaId: string, correcta: boolean, tema: string): Promise<void>;
}

export const RECORDACION_REPO = Symbol('RECORDACION_REPO');

/** Lo que ve el cuidador: sin la respuesta correcta. */
export function vistaPregunta(p: Pregunta) {
  return { id: p.id, tema: p.tema, pregunta: p.pregunta, opciones: p.opciones };
}

export function esCorrecta(p: Pregunta, respuesta: string): boolean {
  return p.opcionCorrecta.trim().toLowerCase() === respuesta.trim().toLowerCase();
}
