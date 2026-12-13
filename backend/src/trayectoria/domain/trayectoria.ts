import { Eje, Puntajes } from '../../shared/domain/tipos';

export const SESIONES_PARA_CERTIFICARSE = 3;

export interface EventoLinea {
  tipo: string;
  fecha: Date;
  datos: Record<string, unknown>;
}

export interface TrayectoriaRepositorio {
  eventos(cuidadorId: number, limite: number): Promise<EventoLinea[]>;
  promediosUltimas(cuidadorId: number, n: number): Promise<{ puntajes: Puntajes | null; practicas: number }>;
  xpPorEje(cuidadorId: number): Promise<{ total: number; porEje: Puntajes }>;
  sesionesProgramaAnio(cuidadorId: number): Promise<number>;
  certificadoAnio(cuidadorId: number): Promise<boolean>;
  fechasPracticas(cuidadorId: number): Promise<Date[]>;
  percentil(cuidadorId: number): Promise<{ n: number; percentil: number | null }>;
  posicionEntidad(entidadId: number): Promise<{ puesto: number | null; total: number }>;
  practicasEntidadMes(entidadId: number): Promise<{ practicas: number; cuidadores: number }>;
  registrarPulso(cuidadorId: number, valor: number, momento: 'antes' | 'despues'): Promise<void>;
}

export const TRAYECTORIA_REPO = Symbol('TRAYECTORIA_REPO');

/** Inicio (lunes) de la semana ISO de una fecha, como número de semana absoluto. */
function semanaAbsoluta(fecha: Date): number {
  const d = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()));
  const dia = (d.getUTCDay() + 6) % 7; // lunes = 0
  return Math.floor((d.getTime() / 86_400_000 - dia + 3) / 7);
}

/**
 * Racha SEMANAL (no diaria, sección 5.6): semanas seguidas con al menos una práctica.
 * Cuenta desde esta semana o la anterior, para no castigar a quien aún no practica esta semana.
 */
export function rachaSemanal(fechas: Date[], ahora = new Date()): number {
  const semanas = new Set(fechas.map(semanaAbsoluta));
  let actual = semanaAbsoluta(ahora);
  if (!semanas.has(actual)) actual -= 1;
  let racha = 0;
  while (semanas.has(actual)) {
    racha++;
    actual--;
  }
  return racha;
}

export function proximoPaso(entrada: {
  sesionesAnio: number;
  certificado: boolean;
  ejeMasBajo: Eje | null;
  practicasEstaSemana: boolean;
}): string {
  if (!entrada.practicasEstaSemana) {
    return entrada.ejeMasBajo
      ? `Haz una práctica de 3 minutos esta semana para fortalecer "${entrada.ejeMasBajo}".`
      : 'Haz tu primera práctica de 3 minutos.';
  }
  if (!entrada.certificado && entrada.sesionesAnio < SESIONES_PARA_CERTIFICARSE) {
    const faltan = SESIONES_PARA_CERTIFICARSE - entrada.sesionesAnio;
    return `Te ${faltan === 1 ? 'falta 1 sesión' : `faltan ${faltan} sesiones`} del programa para certificarte este año.`;
  }
  if (entrada.certificado) return 'Ya te certificaste este año. Sigue practicando para mantener lo aprendido.';
  return entrada.ejeMasBajo ? `Sigue trabajando "${entrada.ejeMasBajo}" con una nueva práctica.` : 'Sigue practicando.';
}
