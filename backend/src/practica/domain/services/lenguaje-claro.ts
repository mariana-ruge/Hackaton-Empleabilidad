import { Puntajes } from '../../../shared/domain/tipos';
import { encontrar, LEXICO } from './lexico';

/** Parte de la evaluación medible por código (Guía de Lenguaje Claro). */
export interface MetricasLenguajeClaro {
  promedio_palabras_por_frase: number;
  frases_largas: number;
  alertas_jerga: string[];
  alertas_apelativos: string[];
  tiene_cierre_resumen: boolean;
  tope_aplicado: boolean;
  razones_tope: string[];
}

const META_PALABRAS = 15;
const LIMITE_TOPE = 22;
const MARCADORES_CIERRE = [
  'resumen', 'para confirmar', 'quedó claro', 'quedo claro', 'alguna duda', 'me hice entender',
  'confirmo los pasos', 'siguiente paso', 'le repito', 'repito',
];

export function analizarLenguajeClaro(mensajesServidor: string[]): MetricasLenguajeClaro {
  const texto = mensajesServidor.join(' ').trim();
  const frases = texto
    .split(/[.!?;\n]+/)
    .map((f) => f.trim())
    .filter(Boolean);
  const palabras = frases.map((f) => f.split(/\s+/).filter(Boolean).length);
  const promedio = frases.length ? Number((palabras.reduce((a, b) => a + b, 0) / frases.length).toFixed(1)) : 0;

  const jerga = encontrar(texto, LEXICO.jerga);
  const apelativos = encontrar(texto, LEXICO.apelativos);
  const ultimo = (mensajesServidor[mensajesServidor.length - 1] ?? '').toLowerCase();
  const cierre = MARCADORES_CIERRE.some((m) => ultimo.includes(m));

  const razones: string[] = [];
  if (apelativos.length) razones.push(`Apelativos o términos inadecuados: ${apelativos.join(', ')}`);
  if (jerga.length >= 2) razones.push(`Jerga sin explicar: ${jerga.join(', ')}`);
  if (promedio > LIMITE_TOPE) razones.push(`Frases muy largas (${promedio} palabras por frase; meta ≤ ${META_PALABRAS})`);

  return {
    promedio_palabras_por_frase: promedio,
    frases_largas: palabras.filter((n) => n > META_PALABRAS).length,
    alertas_jerga: jerga,
    alertas_apelativos: apelativos,
    tiene_cierre_resumen: cierre,
    tope_aplicado: razones.length > 0,
    razones_tope: razones,
  };
}

/** Topes deterministas de content/rubrica.md: la IA no puede saltárselos. */
export function aplicarTopesLenguajeClaro(p: Puntajes, m: MetricasLenguajeClaro): Puntajes {
  const r = { ...p };
  if (m.alertas_apelativos.length > 0) r.contener = Math.min(r.contener, 2);
  if (m.alertas_jerga.length >= 2 || m.promedio_palabras_por_frase > LIMITE_TOPE) r.solucionar = Math.min(r.solucionar, 2);
  return r;
}
