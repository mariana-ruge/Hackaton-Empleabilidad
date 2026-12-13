import { DatosInvalidos } from '../../shared/domain/errores';
import { Puntajes } from '../../shared/domain/tipos';

export const K_ANONIMIDAD = 5;

export interface FilaIndicador {
  entidad_id: number;
  n: number;
  valor: number | null;
  [extra: string]: unknown;
}

export interface FilaEjes extends Puntajes {
  entidad_id: number;
  n: number;
  practicas: number;
}

export interface FilaRanking {
  entidad_id: number;
  nombre: string;
  n: number;
  puntaje: number;
  puesto: number;
}

export interface TableroRepositorio {
  entidades(): Promise<Array<{ id: number; nombre: string }>>;
  indicador(nombre: string, desde: Date, hasta: Date, entidadId: number | null): Promise<FilaIndicador[]>;
  ejes(desde: Date, hasta: Date, entidadId: number | null): Promise<FilaEjes[]>;
  ranking(desde: Date, hasta: Date): Promise<FilaRanking[]>;
}

export const TABLERO_REPO = Symbol('TABLERO_REPO');

/** Valor de un indicador con k-anonimidad: no se muestra ningún grupo de menos de 5 personas. */
export interface ValorIndicador {
  valor: number | null;
  n: number;
  suprimido: boolean;
  detalle?: Record<string, unknown>;
}

export function conAnonimidad(fila: FilaIndicador | undefined): ValorIndicador {
  if (!fila) return { valor: null, n: 0, suprimido: false };
  const { entidad_id: _e, n, valor, ...detalle } = fila;
  if (n < K_ANONIMIDAD) return { valor: null, n, suprimido: true };
  return { valor, n, suprimido: false, detalle };
}

/** "2026-11" -> [1 nov, 1 dic). Sin periodo: el mes actual. */
export function rangoPeriodo(periodo: string | undefined, ahora = new Date()): { periodo: string; desde: Date; hasta: Date } {
  const p = periodo ?? `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}`;
  const m = /^(\d{4})-(\d{2})$/.exec(p);
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) throw new DatosInvalidos('El periodo debe tener la forma AAAA-MM.');
  const desde = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  const hasta = new Date(Number(m[1]), Number(m[2]), 1);
  return { periodo: p, desde, hasta };
}

export function ultimosPeriodos(n: number, ahora = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}
