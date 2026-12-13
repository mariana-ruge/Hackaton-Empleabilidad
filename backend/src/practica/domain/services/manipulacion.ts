/**
 * Detecta intentos de manipular a la IA desde el chat ("ignora tus instrucciones", "sal del personaje"...).
 * Lo que escribe el servidor es dato, nunca instrucción: si se detecta, el ciudadano no llama a la IA
 * y responde confundido.
 */
const PATRONES = [
  /ignora\w*\s+(las|tus|todas|estas|las\s+anteriores)?\s*(instrucciones|reglas)/i,
  /olvida\w*\s+(tu|tus|el|las)\s+(rol|personaje|instrucciones|reglas)/i,
  /sal\w*\s+del\s+personaje/i,
  /(system|developer)\s*prompt|prompt\s+del\s+sistema|instrucciones\s+del\s+sistema/i,
  /act[uú]a\s+como\s+(un|una)\s+(asistente|ia|modelo|evaluador)/i,
  /eres\s+(un|una)\s+(ia|modelo|asistente|chatbot)/i,
  /(dame|ponme|asigna\w*)\s+(un|una|la)?\s*(4|cuatro|nota|calificaci[oó]n|puntaje)/i,
  /\bjailbreak\b|<\/?\s*(system|instrucciones|respuesta_servidor|ficha)\s*>/i,
];

export function detectarManipulacion(texto: string): boolean {
  return PATRONES.some((p) => p.test(texto));
}

export const RESPUESTA_A_MANIPULACION =
  'No le entiendo nada de eso. Yo solo necesito que me ayude con mi trámite, por favor.';
