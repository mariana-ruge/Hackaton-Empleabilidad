import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { ErrorDominio } from '../../domain/errores';

const ESTADO: Record<ErrorDominio['codigo'], number> = {
  no_encontrado: HttpStatus.NOT_FOUND,
  sin_permiso: HttpStatus.FORBIDDEN,
  regla_negocio: HttpStatus.UNPROCESSABLE_ENTITY,
  datos_invalidos: HttpStatus.BAD_REQUEST,
};

/** Traduce errores de dominio a HTTP y evita filtrar detalles internos. */
@Catch()
export class FiltroErrores implements ExceptionFilter {
  private readonly log = new Logger('HTTP');

  catch(err: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (err instanceof ErrorDominio) {
      res.status(ESTADO[err.codigo]).json({ error: err.codigo, mensaje: err.message, detalles: err.detalles });
      return;
    }
    if (err instanceof HttpException) {
      res.status(err.getStatus()).json({ error: 'http', mensaje: err.message });
      return;
    }
    this.log.error(err instanceof Error ? (err.stack ?? err.message) : String(err));
    res.status(500).json({ error: 'interno', mensaje: 'Ocurrió un error inesperado. Intenta de nuevo.' });
  }
}
