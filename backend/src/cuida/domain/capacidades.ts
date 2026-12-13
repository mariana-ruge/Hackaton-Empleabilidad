import { Eje, EJES, PUNTAJE_MAXIMO, Puntajes } from '../../shared/domain/tipos';

/**
 * CUIDA mide 3 dimensiones de capacidad (0-100 %). Se derivan de los 4 ejes de la rúbrica:
 *  - Técnicas          = promedio de Hacer y Solucionar (procedimiento, información correcta)
 *  - Socioemocionales  = Contener (empatía, manejo de emociones)
 *  - Estratégicas      = Reaccionar (serenidad, priorización ante cambios)
 */
export type Dimension = 'tecnicas' | 'socioemocionales' | 'estrategicas';
export const DIMENSIONES: Dimension[] = ['tecnicas', 'socioemocionales', 'estrategicas'];
export const NOMBRE_DIMENSION: Record<Dimension, string> = {
  tecnicas: 'Capacidades técnicas',
  socioemocionales: 'Capacidades socioemocionales',
  estrategicas: 'Capacidades estratégicas',
};
export type Capacidades = Record<Dimension, number>;

const pct = (v: number) => Math.round((v / PUNTAJE_MAXIMO) * 100);

export function capacidadesDePuntajes(p: Puntajes): Capacidades {
  return {
    tecnicas: pct((p.hacer + p.solucionar) / 2),
    socioemocionales: pct(p.contener),
    estrategicas: pct(p.reaccionar),
  };
}

export function promedioGlobal(c: Capacidades): number {
  return Math.round(DIMENSIONES.reduce((s, d) => s + c[d], 0) / DIMENSIONES.length);
}

export type NivelCapacidad = 'Inicial' | 'En desarrollo' | 'Competente' | 'Avanzado';
export const RANGOS_NIVEL: Array<{ nivel: NivelCapacidad; min: number; max: number }> = [
  { nivel: 'Inicial', min: 0, max: 40 },
  { nivel: 'En desarrollo', min: 41, max: 69 },
  { nivel: 'Competente', min: 70, max: 85 },
  { nivel: 'Avanzado', min: 86, max: 100 },
];

export function nivelCapacidad(valor: number): NivelCapacidad {
  return (RANGOS_NIVEL.find((r) => valor <= r.max) ?? RANGOS_NIVEL[3]).nivel;
}

/** Peso del diagnóstico frente a la práctica real cuando hay ambos. */
export const PESO_DIAGNOSTICO = 0.4;

/** Capacidad actual: combina el último diagnóstico (40 %) y las prácticas recientes (60 %). */
export function combinar(diagnostico: Capacidades | null, practica: Capacidades | null): Capacidades | null {
  if (!diagnostico) return practica;
  if (!practica) return diagnostico;
  const r = {} as Capacidades;
  for (const d of DIMENSIONES) r[d] = Math.round(PESO_DIAGNOSTICO * diagnostico[d] + (1 - PESO_DIAGNOSTICO) * practica[d]);
  return r;
}

export function promedioPuntajes(lista: Puntajes[]): Puntajes | null {
  if (!lista.length) return null;
  const r = {} as Puntajes;
  for (const e of EJES) r[e] = lista.reduce((s, p) => s + p[e], 0) / lista.length;
  return r;
}

/** Puntaje del diagnóstico: cada opción vale 0, 1 o 2 puntos; el % es sobre el máximo de la dimensión. */
export function puntuarDiagnostico(
  preguntas: Array<{ id: string; dimension: Dimension; opciones: Array<{ puntos: number }> }>,
  respuestas: Record<string, number>,
): Capacidades {
  const r = {} as Capacidades;
  for (const d of DIMENSIONES) {
    const delaDim = preguntas.filter((p) => p.dimension === d);
    const max = delaDim.reduce((s, p) => s + Math.max(...p.opciones.map((o) => o.puntos)), 0);
    const obtenido = delaDim.reduce((s, p) => s + (p.opciones[respuestas[p.id]]?.puntos ?? 0), 0);
    r[d] = max ? Math.round((obtenido / max) * 100) : 0;
  }
  return r;
}

export function dimensionMasBaja(c: Capacidades): Dimension {
  return DIMENSIONES.reduce((min, d) => (c[d] < c[min] ? d : min), DIMENSIONES[0]);
}

/** Habilidades visibles en el perfil: una habilidad está desarrollada si su eje promedia 3 o más (75 %). */
export const HABILIDADES: Array<{ nombre: string; ejes: Eje[] }> = [
  { nombre: 'Escucha activa', ejes: ['hacer'] },
  { nombre: 'Empatía ciudadana', ejes: ['contener'] },
  { nombre: 'Lenguaje claro', ejes: ['solucionar'] },
  { nombre: 'Orientación a soluciones', ejes: ['hacer', 'solucionar'] },
  { nombre: 'Serenidad ante cambios', ejes: ['reaccionar'] },
];

export function habilidades(prom: Puntajes | null) {
  return HABILIDADES.map((h) => {
    const valor = prom ? h.ejes.reduce((s, e) => s + prom[e], 0) / h.ejes.length : 0;
    return { nombre: h.nombre, porcentaje: pct(valor), desarrollada: !!prom && valor >= 3 };
  });
}

// ---------- Insignias ----------

export interface PracticaResumen {
  casoId: string;
  puntajes: Puntajes;
  fecha: Date;
  enfoqueDiferencial: boolean;
}

export interface Insignia {
  id: string;
  nombre: string;
  descripcion: string;
  nivel: string;
  avance: number;
  meta: number;
  unidad: string;
  obtenida: boolean;
  aspiracional?: boolean;
}

export function insignias(entrada: { practicas: PracticaResumen[]; retosCorrectos: number; capacidades: Capacidades | null }): Insignia[] {
  const p = entrada.practicas;
  const contar = (f: (x: PracticaResumen) => boolean) => p.filter(f).length;
  const base = (id: string, nombre: string, descripcion: string, nivel: string, avance: number, meta: number, unidad: string): Insignia => ({
    id, nombre, descripcion, nivel, avance: Math.min(avance, meta), meta, unidad, obtenida: avance >= meta,
  });
  const cap = entrada.capacidades;
  const avanceGran = cap ? Math.round((DIMENSIONES.reduce((s, d) => s + Math.min(1, cap[d] / 86), 0) / 3) * 100) : 0;
  return [
    base('corazon', 'Corazón de Bogotá', 'Supera 5 simulaciones con la máxima nota en empatía y calidez ciudadana.', 'Oro · Nivel 3',
      contar((x) => x.puntajes.contener >= 4), 5, ''),
    base('faro', 'Faro de la Ciudad', 'Orienta con claridad y precisión en trámites y canales de atención.', 'Nivel 2',
      contar((x) => x.puntajes.solucionar >= 3), 4, ''),
    base('guardian', 'Guardián del Servicio', 'Aplica protocolos de servicio, oportunidad y transparencia en PQRS.', 'Nivel 2',
      entrada.retosCorrectos, 3, ''),
    base('voz', 'Voz Clara', 'Comunica soluciones ciudadanas en lenguaje claro sin tecnicismos.', 'Nivel 1',
      contar((x) => x.puntajes.hacer >= 3 && x.puntajes.solucionar >= 3), 5, 'casos'),
    base('mano', 'Mano Amiga', 'Brinda atención accesible, incluyente y resolutiva a la ciudadanía.', 'Nivel 1',
      contar((x) => x.enfoqueDiferencial), 5, 'atenciones'),
    {
      ...base('gran', 'Gran Cuidador de la Confianza', 'Alcanza Nivel Avanzado en las 3 dimensiones de servicio ciudadano.', 'Gran Distinción',
        avanceGran, 100, '%'),
      aspiracional: true,
    },
  ];
}

// ---------- Ruta de aprendizaje ----------

export interface EtapaRuta {
  numero: number;
  nombre: string;
  minutos: number | null;
  objetivo: string;
  actividades: string;
  avance: number;
  estado: 'Completada' | 'En curso' | 'Pendiente';
  accion: { texto: string; ruta: string };
}

export function rutaAprendizaje(e: {
  tieneDiagnostico: boolean;
  capsulasCompletadas: number;
  capsulasTotal: number;
  sesionesAnio: number;
  certificado: boolean;
  practicasMes: number;
  retosMes: number;
}): { etapas: EtapaRuta[]; avance: number } {
  const r = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const datos: Array<Omit<EtapaRuta, 'estado'>> = [
    {
      numero: 1, nombre: 'Diagnóstico', minutos: 10,
      objetivo: 'Identificar tu línea base en capacidades técnicas, socioemocionales y estratégicas.',
      actividades: 'Desafío inicial de 5 casos prácticos.',
      avance: e.tieneDiagnostico ? 100 : 0, accion: { texto: 'Hacer diagnóstico', ruta: '/diagnostico' },
    },
    {
      numero: 2, nombre: 'Aprendizaje', minutos: 270,
      objetivo: 'Dominar principios de lenguaje claro, empatía y protocolos de atención en 3 sesiones de 90 min (4,5 horas de formación).',
      actividades: `3 sesiones de 90 min (4,5 h), 6 módulos de la malla curricular y cápsulas interactivas.`,
      avance: r((e.capsulasCompletadas / Math.max(1, e.capsulasTotal)) * 100), accion: { texto: 'Ver ruta y malla curricular', ruta: '/ruta/aprendizaje' },
    },
    {
      numero: 3, nombre: 'Certificación', minutos: null,
      objetivo: 'Descargar tu certificación institucional e insignias de Cuidador de la Confianza.',
      actividades: 'Descarga tu certificado e insignias al completar las 3 sesiones de 90 min (4,5 h).',
      avance: e.certificado ? 100 : r((e.sesionesAnio / 3) * 100), accion: { texto: 'Ver cursos e insignias', ruta: '/cursos' },
    },
    {
      numero: 4, nombre: 'Práctica', minutos: 30,
      objetivo: 'Aplicar escucha activa y desescalamiento en escenarios simulados con IA.',
      actividades: `3 simulaciones en Simulador IA este mes (${Math.min(e.practicasMes, 3)} de 3 listas).`,
      avance: r((e.practicasMes / 3) * 100), accion: { texto: 'Continuar simulación', ruta: '/practicar' },
    },
    {
      numero: 5, nombre: 'Retroalimentación', minutos: 15,
      objetivo: 'Analizar oportunidades de mejora a partir de tus respuestas y retos diarios.',
      actividades: '5 retos diarios este mes y revisión de tu progreso.',
      avance: r((e.retosMes / 5) * 100), accion: { texto: 'Ir al reto del día', ruta: '/retos' },
    },
  ];
  let enCursoAsignado = false;
  const etapas = datos.map((d) => {
    let estado: EtapaRuta['estado'] = 'Pendiente';
    if (d.avance >= 100) estado = 'Completada';
    else if (!enCursoAsignado) {
      estado = 'En curso';
      enCursoAsignado = true;
    }
    return { ...d, estado };
  });
  return { etapas, avance: Math.round(etapas.reduce((s, x) => s + x.avance, 0) / etapas.length) };
}

/** Horas de aprendizaje estimadas (no medidas): 3 sesiones de 90 min = 4,5 h de formación. */
export function horasEstimadas(e: { practicas: number; retos: number; minutosCapsulas: number; diagnosticos: number; sesionesPrograma: number }) {
  const minutos = e.practicas * 5 + e.retos * 3 + e.minutosCapsulas + e.diagnosticos * 10 + e.sesionesPrograma * 90;
  return Math.round((minutos / 60) * 10) / 10;
}

/** Estado de una entidad según su avance de certificación frente al umbral del programa. */
export function estadoEntidad(certificacion: number, umbral: number): 'Óptimo' | 'En meta' | 'Acompañamiento' {
  if (certificacion >= umbral * 1.25) return 'Óptimo';
  if (certificacion >= umbral) return 'En meta';
  return 'Acompañamiento';
}
