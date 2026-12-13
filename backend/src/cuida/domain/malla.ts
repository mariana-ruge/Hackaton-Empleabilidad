import type { ModuloMalla } from '../../shared/infrastructure/contenido/contenido';

/** Porcentaje mínimo para demostrar dominio del módulo curricular y obtener su insignia. */
export const APROBACION_MALLA = 0.8;

/** Estados del sistema de gamificación curricular (Hoja 4: visto, practicado, demostrado). */
export type EstadoDominioModulo = 'por_iniciar' | 'visto' | 'practicado' | 'demostrado';

export interface AvanceModulo {
  avance: number;
  estadoDominio: EstadoDominioModulo;
  microleccionesCompletadas: number;
  totalMicrolecciones: number;
}

export interface ResultadoEvaluacionModulo {
  aciertos: number;
  total: number;
  porcentaje: number;
  aprobado: boolean;
  detalle: Array<{ correcta: boolean; correctaIndice: number; elegida: number | null; explicacion: string }>;
}

/**
 * Calcula el avance (0-100 %) y el estado de dominio de un módulo:
 * - 0 microlecciones y sin intentos: 0 % ('por_iniciar')
 * - Algunas microlecciones completadas: hasta 75 % ('visto')
 * - Todas las microlecciones completadas o evaluación intentada sin aprobar: 75 % ('practicado')
 * - Evaluación aprobada (>= 80 %): 100 % cuando completó microlecciones (o 90 % si aún le falta leer alguna), 'demostrado'
 */
export function calcularAvanceModulo(entrada: {
  microleccionesCompletadas: number;
  totalMicrolecciones: number;
  aprobado: boolean;
  intentos: number;
}): AvanceModulo {
  const total = Math.max(1, entrada.totalMicrolecciones);
  const hechas = Math.max(0, Math.min(total, entrada.microleccionesCompletadas));

  if (entrada.aprobado) {
    return {
      avance: hechas >= total ? 100 : Math.max(85, Math.round(60 + (hechas / total) * 40)),
      estadoDominio: 'demostrado',
      microleccionesCompletadas: hechas,
      totalMicrolecciones: total,
    };
  }

  if (hechas >= total) {
    return {
      avance: 75,
      estadoDominio: 'practicado',
      microleccionesCompletadas: hechas,
      totalMicrolecciones: total,
    };
  }

  if (hechas > 0 || entrada.intentos > 0) {
    const pct = Math.max(15, Math.round((hechas / total) * 75));
    return {
      avance: Math.min(74, pct),
      estadoDominio: entrada.intentos > 0 ? 'practicado' : 'visto',
      microleccionesCompletadas: hechas,
      totalMicrolecciones: total,
    };
  }

  return {
    avance: 0,
    estadoDominio: 'por_iniciar',
    microleccionesCompletadas: 0,
    totalMicrolecciones: total,
  };
}

/** Califica la evaluación aplicada de un módulo curricular con retroalimentación explicativa. */
export function calificarModuloMalla(modulo: ModuloMalla, respuestas: Array<number | null>): ResultadoEvaluacionModulo {
  const detalle = modulo.preguntas.map((p, i) => {
    const elegida = respuestas[i] ?? null;
    return {
      correcta: elegida === p.correcta,
      correctaIndice: p.correcta,
      elegida,
      explicacion: p.explicacion,
    };
  });
  const aciertos = detalle.filter((d) => d.correcta).length;
  const total = modulo.preguntas.length;
  return {
    aciertos,
    total,
    porcentaje: Math.round((aciertos / total) * 100),
    aprobado: aciertos / total >= APROBACION_MALLA,
    detalle,
  };
}

/**
 * Calcula el porcentaje visible en la cabecera de cada dimensión:
 * Si el servidor ya tiene capacidad medida (diagnóstico/prácticas), la combina con su avance formativo
 * en la malla (70 % capacidad actual + 30 % progreso en actividades de la dimensión); si aún no tiene
 * diagnóstico, muestra directamente su progreso formativo en la dimensión.
 */
export function porcentajeDimensionRuta(entrada: {
  capacidadActual: number | null;
  avancesModulos: number[];
  sesionesInscritas: number;
  totalSesiones: number;
}): number {
  const promModulos = entrada.avancesModulos.length
    ? entrada.avancesModulos.reduce((s, v) => s + v, 0) / entrada.avancesModulos.length
    : 0;
  const pctSesiones = entrada.totalSesiones > 0 ? (entrada.sesionesInscritas / entrada.totalSesiones) * 100 : 0;
  const progresoFormativo = Math.round(promModulos * 0.75 + pctSesiones * 0.25);

  if (entrada.capacidadActual === null) return progresoFormativo;
  if (progresoFormativo === 0) return entrada.capacidadActual;
  return Math.min(100, Math.round(entrada.capacidadActual * 0.7 + progresoFormativo * 0.3));
}
