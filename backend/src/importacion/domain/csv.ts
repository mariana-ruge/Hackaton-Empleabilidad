import { z } from 'zod';

export type TipoImportacion = 'asistencia' | 'pruebas';

/** CSV simple separado por comas o punto y coma, con encabezado. Admite campos entre comillas. */
export function parsearCsv(texto: string): Record<string, string>[] {
  const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lineas.length) return [];
  const sep = (lineas[0].match(/;/g)?.length ?? 0) > (lineas[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const partir = (linea: string) => {
    const campos: string[] = [];
    let actual = '';
    let comillas = false;
    for (const c of linea) {
      if (c === '"') comillas = !comillas;
      else if (c === sep && !comillas) {
        campos.push(actual.trim());
        actual = '';
      } else actual += c;
    }
    campos.push(actual.trim());
    return campos;
  };
  const encabezado = partir(lineas[0]).map((h) => h.toLowerCase());
  return lineas.slice(1).map((l) => {
    const v = partir(l);
    return Object.fromEntries(encabezado.map((h, i) => [h, v[i] ?? '']));
  });
}

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'fecha debe ser AAAA-MM-DD');
const entero = z.coerce.number().int().positive();

export const FilaAsistenciaSchema = z.object({ cuidador_id: entero, fecha, curso_id: entero });
export const FilaPruebaSchema = FilaAsistenciaSchema.extend({ puntaje: z.coerce.number().min(0).max(100) });

export type FilaAsistencia = z.infer<typeof FilaAsistenciaSchema>;
export type FilaPrueba = z.infer<typeof FilaPruebaSchema>;

export interface ErrorFila {
  fila: number;
  mensaje: string;
}

export function validarFilas<T>(filas: Record<string, string>[], esquema: z.ZodType<T>) {
  const validas: T[] = [];
  const errores: ErrorFila[] = [];
  filas.forEach((f, i) => {
    const r = esquema.safeParse(f);
    if (r.success) validas.push(r.data);
    else errores.push({ fila: i + 2, mensaje: r.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ') });
  });
  return { validas, errores };
}

/** Lo que se registra de cada archivo subido (tabla carga). */
export interface MetaCarga {
  tipo: TipoImportacion;
  archivo: string;
  usuarioId: number;
  filas: number;
  errores: ErrorFila[];
}

export interface ResultadoGuardado {
  cargaId: number;
  insertadas: number;
  duplicadas: number;
  certificados: number;
}

export interface CargaRegistrada {
  id: number;
  tipo: TipoImportacion;
  archivo: string;
  usuario: string;
  fecha: string;
  filas: number;
  insertadas: number;
  duplicadas: number;
  rechazadas: number;
  certificados: number;
}

export interface ImportacionRepositorio {
  cuidadoresExistentes(ids: number[]): Promise<Set<number>>;
  cursos(): Promise<Map<number, string>>;
  /**
   * Guarda en una transacción el registro de la carga y sus filas. Omite las filas que ya
   * existen (mismo servidor, tipo, día y curso), también si se repiten dentro del archivo.
   */
  guardar(filas: Array<FilaAsistencia | FilaPrueba>, cursos: Map<number, string>, meta: MetaCarga): Promise<ResultadoGuardado>;
  cargasRecientes(limite: number): Promise<CargaRegistrada[]>;
}

export const IMPORTACION_REPO = Symbol('IMPORTACION_REPO');
