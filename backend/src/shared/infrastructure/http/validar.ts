import { z } from 'zod';
import { DatosInvalidos } from '../../domain/errores';

/** Valida el cuerpo o la query de una petición; lo que escribe el usuario siempre es dato. */
export function validar<S extends z.ZodType>(esquema: S, valor: unknown): z.infer<S> {
  const r = esquema.safeParse(valor);
  if (!r.success) {
    throw new DatosInvalidos(
      'Datos inválidos',
      r.error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
    );
  }
  return r.data;
}
