import { ConfigXp, NivelXp } from '../../../shared/domain/reglas';
import { EJES, Puntajes } from '../../../shared/domain/tipos';

export interface ResultadoXp {
  total: number;
  porEje: Puntajes;
  repetido: boolean;
  topeAlcanzado: boolean;
}

/**
 * Sección 5.6: 10 por completar + 5 por cada punto sobre TU PROPIO promedio del eje.
 * Menos XP al repetir caso y tope diario. Se mide contra uno mismo, no contra otros.
 */
export function calcularXp(
  entrada: { puntajes: Puntajes; promedioPrevio: Puntajes | null; repetido: boolean; xpHoy: number },
  cfg: ConfigXp,
): ResultadoXp {
  const factor = entrada.repetido ? cfg.factorCasoRepetido : 1;
  const bruto = {} as Puntajes;
  for (const eje of EJES) {
    const prom = entrada.promedioPrevio?.[eje] ?? entrada.puntajes[eje];
    bruto[eje] = (cfg.porCompletar / EJES.length + cfg.porPuntoSobrePromedio * Math.max(0, entrada.puntajes[eje] - prom)) * factor;
  }
  const sumaBruta = EJES.reduce((a, e) => a + bruto[e], 0);
  const disponible = Math.max(0, cfg.topeDiario - entrada.xpHoy);
  const total = Math.min(Math.round(sumaBruta), disponible);
  const escala = sumaBruta > 0 ? total / sumaBruta : 0;
  const porEje = {} as Puntajes;
  for (const eje of EJES) porEje[eje] = Math.round(bruto[eje] * escala);
  return { total, porEje, repetido: entrada.repetido, topeAlcanzado: Math.round(sumaBruta) > disponible };
}

/** Niveles: Aprendiz, Constante, Referente. Nunca bajan porque el XP solo crece. */
export function nivelPorXp(xp: number, niveles: NivelXp[]): string {
  return [...niveles].sort((a, b) => a.desde - b.desde).reduce((n, nivel) => (xp >= nivel.desde ? nivel.nombre : n), niveles[0].nombre);
}

export function siguienteNivel(xp: number, niveles: NivelXp[]): { nombre: string; faltan: number } | null {
  const sig = [...niveles].sort((a, b) => a.desde - b.desde).find((n) => n.desde > xp);
  return sig ? { nombre: sig.nombre, faltan: sig.desde - xp } : null;
}
