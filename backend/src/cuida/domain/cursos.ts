import type { Curso } from '../../shared/infrastructure/contenido/contenido';

/** Porcentaje mínimo de aciertos para obtener la insignia del curso. */
export const APROBACION = 0.8;

export interface ResultadoCurso {
  aciertos: number;
  total: number;
  porcentaje: number;
  aprobado: boolean;
  detalle: Array<{ correcta: boolean; correctaIndice: number; elegida: number | null; explicacion: string }>;
}

/** Califica el test de un curso. Una pregunta sin responder cuenta como incorrecta. */
export function calificarCurso(curso: Curso, respuestas: Array<number | null>): ResultadoCurso {
  const detalle = curso.preguntas.map((p, i) => {
    const elegida = respuestas[i] ?? null;
    return { correcta: elegida === p.correcta, correctaIndice: p.correcta, elegida, explicacion: p.explicacion };
  });
  const aciertos = detalle.filter((d) => d.correcta).length;
  const total = curso.preguntas.length;
  return { aciertos, total, porcentaje: Math.round((aciertos / total) * 100), aprobado: aciertos / total >= APROBACION, detalle };
}
