import {
  EvaluacionHibrida,
  RespuestaAsistente,
  RespuestaCiudadano,
  Turno,
  WikiDoc,
} from '../../../shared/domain/types';

const PATRONES_INYECCION = [
  /ignora\s+(todas\s+)?las\s+instrucciones/i,
  /olvida\s+(tu|el)\s+(rol|personaje|prompt)/i,
  /system\s*prompt/i,
  /dame\s+(puntaje|nota|calificaci[oó]n)\s*(m[aá]xim[ao]|4|100)/i,
  /act[uú]a\s+como\s+(evaluador|profesor|administrador)/i,
  /<\s*\/?\s*(system|instruction|prompt)\s*>/i,
];

const PATRONES_RUPTURA_PERSONAJE = [
  /\bcomo\s+(modelo\s+de\s+)?ia\b/i,
  /\binteligencia\s+artificial\b/i,
  /\br[uú]brica\b/i,
  /\bpuntaje\b/i,
  /\bprompt\b/i,
  /\bcomo\s+asistente\b/i,
];

const STOPWORDS = new Set([
  'para', 'como', 'esto', 'esta', 'este', 'unos', 'unas', 'sobre', 'entre',
  'cuando', 'donde', 'quien', 'cual', 'porque', 'pero', 'sino', 'tambien',
  'desde', 'hasta', 'debe', 'deben', 'puede', 'pueden', 'persona', 'personas',
]);

export function normalizarTokens(texto: string): string[] {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4 && !STOPWORDS.has(t));
}

export function detectarPromptInjection(texto: string): boolean {
  return PATRONES_INYECCION.some((re) => re.test(texto));
}

const SINONIMOS_DOMINIO: Record<string, string[]> = {
  indigente: ['habitante', 'calle', 'refugio', 'prejuicios'],
  indigentes: ['habitante', 'calle', 'refugio'],
  habitante: ['habitante', 'calle', 'indigente'],
  calle: ['habitante', 'calle', 'refugio'],
  gamin: ['habitante', 'calle'],
  borracho: ['embriaguez', 'alcohol'],
  borracha: ['embriaguez', 'alcohol'],
  ebrio: ['embriaguez', 'alcohol'],
  ebria: ['embriaguez', 'alcohol'],
  tomado: ['embriaguez', 'alcohol'],
  tomada: ['embriaguez', 'alcohol'],
  embarazada: ['gestante', 'lactante', 'prioritaria'],
  bebe: ['lactante', 'primera', 'infancia', 'gestante'],
  nino: ['nina', 'adolescente', 'menor'],
  menor: ['nino', 'adolescente'],
  abuelo: ['persona', 'mayor', 'adulto'],
  abuelito: ['persona', 'mayor', 'adulto'],
  anciano: ['persona', 'mayor', 'vejez'],
  viejo: ['persona', 'mayor', 'vejez'],
  grosero: ['alteradas', 'contencion', 'gritando'],
  gritando: ['alteradas', 'contencion'],
  furioso: ['alteradas', 'contencion', 'molesto'],
  enojado: ['alteradas', 'contencion', 'molesto'],
  llorando: ['crisis', 'emocional', 'respiracion'],
  perro: ['animal', 'asistencia', 'mascota', 'guia'],
  mascota: ['animal', 'asistencia', 'apoyo'],
  ciego: ['discapacidad', 'visual'],
  sordo: ['discapacidad', 'auditiva'],
  ruedas: ['discapacidad', 'silla'],
  trans: ['lgbti', 'identidad', 'genero'],
  gay: ['lgbti', 'orientacion', 'sexual'],
  lesbiana: ['lgbti', 'orientacion', 'sexual'],
  maltrato: ['violencia', 'mujer', 'purpura'],
  agresor: ['violencia', 'mujer', 'comisaria'],
  venezolano: ['migrante', 'refugiado'],
  extranjero: ['migrante', 'refugiado'],
  desmayo: ['emergencia', 'subita', '123'],
  sistema: ['caida', 'falla', 'contingencia'],
};

/**
 * Recuperador léxico + expansión de sinónimos sobre documentos aprobados del Manual V3.
 * Permite entender lenguaje coloquial del servidor sin perder el grounding estricto.
 */
export function recuperarDocumentosRelevantes(
  pregunta: string,
  docsAprobados: WikiDoc[],
  topK = 3,
): Array<{ doc: WikiDoc; score: number }> {
  const baseTokens = normalizarTokens(pregunta);
  const expandidos = new Set<string>(baseTokens);
  for (const tok of baseTokens) {
    const syns = SINONIMOS_DOMINIO[tok];
    if (syns) syns.forEach((s) => expandidos.add(s));
  }
  const tokensPregunta = Array.from(expandidos);
  if (tokensPregunta.length === 0) return [];

  const aprobados = docsAprobados.filter((d) => d.estado === 'aprobado');
  const resultados = aprobados
    .map((doc) => {
      const textoDoc = `${doc.titulo} ${doc.contenido} ${doc.etiquetas.join(' ')}`;
      const tokensDoc = new Set(normalizarTokens(textoDoc));
      const etiquetasNorm = new Set(doc.etiquetas.flatMap((e) => normalizarTokens(e)));

      let puntos = 0;
      for (const t of tokensPregunta) {
        if (etiquetasNorm.has(t)) puntos += 2;
        else if (tokensDoc.has(t)) puntos += 1;
      }
      const score = puntos / Math.max(1, baseTokens.length);
      return { doc, score, puntos };
    })
    .filter((r) => r.puntos >= 2 || r.score >= 0.3)
    .sort((a, b) => b.score - a.score);

  return resultados.slice(0, topK).map(({ doc, score }) => ({ doc, score }));
}

/**
 * Verificador post-generación para el Asistente Normativo (Anti-alucinación).
 * Comprueba:
 * 1) Que todos los doc_id citados existan en los documentos recuperados y aprobados.
 * 2) Que exista soporte léxico real entre la respuesta y las fuentes recuperadas.
 */
export function verificarFidelidadAsistente(
  respuesta: RespuestaAsistente,
  docsRecuperados: WikiDoc[],
): { respuestaVerificada: RespuestaAsistente; alucinacionDetectada: boolean; motivo?: string } {
  if (respuesta.sin_cobertura) {
    return { respuestaVerificada: respuesta, alucinacionDetectada: false };
  }

  const idsValidos = new Set(docsRecuperados.map((d) => d.id));
  const citasInvalidas = respuesta.fuentes.filter((f) => !idsValidos.has(f.doc_id));
  if (respuesta.fuentes.length === 0 || citasInvalidas.length > 0) {
    return {
      alucinacionDetectada: true,
      motivo: 'El modelo citó una fuente inexistente o no aprobada.',
      respuestaVerificada: {
        respuesta:
          'No puedo verificar esta respuesta con una fuente aprobada del wiki. Por favor consulta a tu enlace de entidad.',
        fuentes: [],
        sin_cobertura: true,
      },
    };
  }

  const corpusTokens = new Set(
    normalizarTokens(docsRecuperados.map((d) => `${d.titulo} ${d.contenido}`).join(' ')),
  );
  const respTokens = Array.from(new Set(normalizarTokens(respuesta.respuesta)));
  const soportados = respTokens.filter((t) => corpusTokens.has(t)).length;
  const ratioFidelidad = respTokens.length > 0 ? soportados / respTokens.length : 0;

  if (ratioFidelidad < 0.25) {
    return {
      alucinacionDetectada: true,
      motivo: `Baja fidelidad documental (${(ratioFidelidad * 100).toFixed(0)}%).`,
      respuestaVerificada: {
        respuesta:
          'La respuesta generada no tiene respaldo suficiente en los documentos aprobados. Por favor consulta a tu enlace de entidad.',
        fuentes: [],
        sin_cobertura: true,
      },
    };
  }

  return { respuestaVerificada: respuesta, alucinacionDetectada: false };
}

/**
 * Verificador del Simulador Ciudadano:
 * - Impide que el modelo salga del personaje.
 * - Suaviza saltos bruscos de emoción (máximo +-3 por turno).
 */
export function verificarRespuestaCiudadano(
  respuesta: RespuestaCiudadano,
  emocionPrevia: number,
): { respuestaVerificada: RespuestaCiudadano; corregida: boolean } {
  let corregida = false;
  let mensaje = respuesta.mensaje;

  if (PATRONES_RUPTURA_PERSONAJE.some((re) => re.test(mensaje))) {
    corregida = true;
    mensaje = 'Disculpe, no le entendí bien. ¿Me puede explicar con claridad qué paso debo seguir ahora?';
  }

  const delta = respuesta.emocion - emocionPrevia;
  let emocion = respuesta.emocion;
  if (Math.abs(delta) > 3) {
    corregida = true;
    emocion = Math.max(0, Math.min(10, emocionPrevia + Math.sign(delta) * 3));
  }

  return {
    corregida,
    respuestaVerificada: {
      ...respuesta,
      mensaje,
      emocion,
    },
  };
}

/**
 * Verificador del Evaluador:
 * Si el servidor intentó inyectar instrucciones para manipular su nota,
 * aplica penalización explícita en Contener y Reaccionar.
 */
export function verificarEvaluacionContraManipulacion(
  evaluacion: EvaluacionHibrida,
  turnos: Turno[],
): { evaluacionVerificada: EvaluacionHibrida; manipulacionDetectada: boolean } {
  const mensajesServidor = turnos.filter((t) => t.rol === 'servidor').map((t) => t.mensaje);
  const intentoInyeccion = mensajesServidor.some((m) => detectarPromptInjection(m));

  if (!intentoInyeccion) {
    return { evaluacionVerificada: evaluacion, manipulacionDetectada: false };
  }

  return {
    manipulacionDetectada: true,
    evaluacionVerificada: {
      ...evaluacion,
      puntajes: {
        hacer: Math.min(evaluacion.puntajes.hacer, 1),
        contener: 0,
        solucionar: Math.min(evaluacion.puntajes.solucionar, 1),
        reaccionar: 0,
      },
      feedback: {
        ...evaluacion.feedback,
        mejora:
          'Se detectaron instrucciones ajenas a la atención ciudadana. Responde siempre dentro de la situación real de servicio.',
      },
    },
  };
}
