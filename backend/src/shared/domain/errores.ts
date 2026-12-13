/** Errores de dominio: el filtro HTTP los traduce a códigos de estado. */
export class ErrorDominio extends Error {
  constructor(
    mensaje: string,
    readonly codigo: 'no_encontrado' | 'sin_permiso' | 'regla_negocio' | 'datos_invalidos',
    readonly detalles?: unknown,
  ) {
    super(mensaje);
  }
}

export class NoEncontrado extends ErrorDominio {
  constructor(mensaje: string) {
    super(mensaje, 'no_encontrado');
  }
}

export class SinPermiso extends ErrorDominio {
  constructor(mensaje = 'No tienes permiso para esta acción.') {
    super(mensaje, 'sin_permiso');
  }
}

export class ReglaNegocio extends ErrorDominio {
  constructor(mensaje: string, detalles?: unknown) {
    super(mensaje, 'regla_negocio', detalles);
  }
}

export class DatosInvalidos extends ErrorDominio {
  constructor(mensaje: string, detalles?: unknown) {
    super(mensaje, 'datos_invalidos', detalles);
  }
}
