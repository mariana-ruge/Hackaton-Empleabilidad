/** Búsqueda por palabras clave, compartida por la barra superior y Consultar protocolos. */

/** Minúsculas y sin tildes, para que "peticion" encuentre "petición". */
export const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Palabras que no ayudan a buscar. */
const VACIAS = new Set([
  'el', 'la', 'los', 'las', 'de', 'del', 'que', 'en', 'un', 'una', 'unos', 'unas', 'para', 'por', 'con', 'sin', 'como', 'cual', 'cuales',
  'es', 'son', 'se', 'a', 'y', 'o', 'al', 'lo', 'le', 'les', 'mi', 'me', 'su', 'sus', 'si', 'no', 'hay', 'debo', 'hago', 'hacer', 'puedo',
  'cuando', 'donde', 'quien', 'llega', 'viene', 'tiene', 'esta', 'este', 'ese', 'esa', 'muy', 'mas', 'pero', 'porque', 'persona', 'senor', 'senora',
]);

/** Palabras con significado de lo que se escribió (sin tildes, sin palabras vacías). */
export function palabrasClave(texto: string): string[] {
  return [...new Set(normalizar(texto).split(/[^a-z0-9ñ]+/).filter((p) => p.length > 2 && !VACIAS.has(p)))];
}

/**
 * Qué tanto coincide un texto con la búsqueda: cada palabra pesa 3 si está en el título o etiquetas, 1 si está en el cuerpo.
 * Si la búsqueda no tiene palabras clave (p. ej. "pe"), se compara el texto completo como antes.
 */
export function puntaje(busqueda: string, titulo: string, cuerpo = ''): number {
  const t = normalizar(titulo);
  const c = normalizar(cuerpo);
  const palabras = palabrasClave(busqueda);
  if (!palabras.length) {
    const q = normalizar(busqueda);
    return q.length >= 2 && (t.includes(q) || c.includes(q)) ? 1 : 0;
  }
  return palabras.reduce((s, p) => s + (t.includes(p) ? 3 : 0) + (c.includes(p) ? 1 : 0), 0);
}
