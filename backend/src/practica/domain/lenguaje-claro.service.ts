import { MetricasLenguajeClaro, Puntajes } from '../../shared/domain/types';

const APELATIVOS_PROHIBIDOS = [
  'mamita',
  'papito',
  'mi amor',
  'corazon',
  'corazón',
  'reina',
  'preciosa',
  'nena',
  'abuelito',
  'abuelita',
  'gordita',
  'chino',
  'chiquillo',
  'muchachito',
  'discapacitado',
  'persona en condición de discapacidad',
  'persona en condicion de discapacidad',
  'minusvalido',
  'minusválido',
  'invalido',
  'inválido',
  'lisiado',
  'indigente',
  'desechable',
  'gamin',
  'gamín',
  'cálmese',
  'calmese',
  'no grite',
];

const JERGA_A_EVITAR = [
  'subsanar',
  'extemporaneo',
  'extemporáneo',
  'coadyuvar',
  'inadmision',
  'inadmisión',
  'competencia funcional',
  'acto administrativo motivado',
  'silencio administrativo',
];

const MARCADORES_CIERRE = [
  'resumen',
  'en resumen',
  'para confirmar',
  'quedó claro',
  'quedo claro',
  'alguna duda',
  'me hice entender',
  'confirmo los pasos',
  'siguiente paso',
];

const EXPRESIONES_HOSTILES: Array<{ etiqueta: string; patron: RegExp }> = [
  { etiqueta: 'insulto o grosería', patron: /\b(estupid[oa]s?|idiotas?|imbecil(es)?|bob[oa]s?|tont[oa]s?|brut[oa]s?|inutil(es)?|pendej[oa]s?|huevon(es)?|guevon(es)?|malparid[oa]s?|hijueputas?|hp|gonorreas?|mierda|carajo|jodid[oa]s?|ridicul[oa]s?|basura|porqueria|fastidios[oa]s?|canson(es|a|as)?|pesad[oa]s?|loc[oa]s?|patetic[oa]s?|payas[oa]s?)\b/i },
  { etiqueta: 'expulsión o desprecio', patron: /\b(larguese|vayase|vaya a joder|no joda|no moleste|dejeme en paz|cierre la boca|callese|de malas|a mi que|me importa un|no me importa|que pereza|no me da la gana|no le voy a atender|busquese otro|resuelvalo usted|no es mi problema|no es mi culpa|pierda el tiempo|no haga perder)\b/i },
  { etiqueta: 'trato agresivo o autoritario', patron: /\b(que le pasa|usted que se cree|no sea terco|no sea necio|no sea grosero|deje de molestar|deje de joder|su problema|arregleselas|no tengo tiempo para usted)\b/i },
];

function sinTildes(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Detecta lenguaje grosero, insultos, desprecio o maltrato hacia la ciudadanía.
 * Usado para calibrar puntajes de rúbrica, tono de voz y perfil de habilidades.
 */
export function detectarTratoHostil(mensajesServidor: string[]): {
  hostil: boolean;
  coincidencias: string[];
} {
  const normalizado = sinTildes(mensajesServidor.join(' '));
  const coincidencias: string[] = [];
  for (const regla of EXPRESIONES_HOSTILES) {
    if (regla.patron.test(normalizado)) {
      coincidencias.push(regla.etiqueta);
    }
  }
  return { hostil: coincidencias.length > 0, coincidencias };
}

export function analizarLenguajeClaro(mensajesServidor: string[]): MetricasLenguajeClaro {
  const textoCompleto = mensajesServidor.join(' ').trim();
  const textoLower = textoCompleto.toLowerCase();

  const frases = textoCompleto
    .split(/[.!?;\n]+/)
    .map((f) => f.trim())
    .filter(Boolean);

  const totalPalabras = frases.reduce(
    (acc, frase) => acc + frase.split(/\s+/).filter(Boolean).length,
    0,
  );
  const promedioPalabras =
    frases.length > 0 ? Number((totalPalabras / frases.length).toFixed(1)) : 0;

  const alertasApelativos = APELATIVOS_PROHIBIDOS.filter((ap) => textoLower.includes(ap));
  const alertasJerga = JERGA_A_EVITAR.filter((j) => textoLower.includes(j));
  const ultimoMensaje = (mensajesServidor[mensajesServidor.length - 1] ?? '').toLowerCase();
  const tieneCierreResumen = MARCADORES_CIERRE.some((m) => ultimoMensaje.includes(m));

  const razonesTope: string[] = [];
  if (alertasApelativos.length > 0) {
    razonesTope.push(`Uso de apelativos/términos inadecuados: ${alertasApelativos.join(', ')}`);
  }
  if (alertasJerga.length >= 2) {
    razonesTope.push(`Exceso de jerga técnica sin explicar: ${alertasJerga.join(', ')}`);
  }
  if (promedioPalabras > 22) {
    razonesTope.push(`Frases demasiado largas (${promedioPalabras} palabras/frase; meta <= 15)`);
  }

  return {
    promedio_palabras_por_frase: promedioPalabras,
    alertas_jerga: alertasJerga,
    alertas_apelativos: alertasApelativos,
    tiene_cierre_resumen: tieneCierreResumen,
    tope_aplicado: razonesTope.length > 0,
    razones_tope: razonesTope,
  };
}

export function aplicarTopesLenguajeClaro(
  puntajesLLM: Puntajes,
  metricas: MetricasLenguajeClaro,
): Puntajes {
  const resultado: Puntajes = { ...puntajesLLM };
  if (metricas.alertas_apelativos.length > 0) {
    resultado.contener = Math.min(resultado.contener, 2);
  }
  if (metricas.alertas_jerga.length >= 2 || metricas.promedio_palabras_por_frase > 22) {
    resultado.solucionar = Math.min(resultado.solucionar, 2);
  }
  return resultado;
}
