import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { Pool } from 'pg';
import { SinPermiso } from '../../domain/errores';
import { Rol, Usuario } from '../../domain/tipos';
import { PG_POOL } from '../database/database.module';

/**
 * Login simulado del hackatón: el header `x-demo-user` dice quién es el usuario.
 * En producción este guard valida el token OIDC de Microsoft Entra ID (docs/identidad.md).
 */
export const USUARIOS_DEMO: Record<string, number> = {
  'demo-servidor': 1,
  'demo-lider': 201,
  'demo-direccion': 202,
};

const ES_PUBLICO = 'es_publico';
const ROLES = 'roles';

export const Publico = () => SetMetadata(ES_PUBLICO, true);
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES, roles);

export const UsuarioActual = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Usuario => ctx.switchToHttp().getRequest<Request & { usuario: Usuario }>().usuario,
);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(PG_POOL) private readonly pool: Pool,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const objetivos = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(ES_PUBLICO, objetivos)) return true;

    const req = ctx.switchToHttp().getRequest<Request & { usuario?: Usuario }>();
    const cabecera = String(req.headers['x-demo-user'] ?? '').trim();
    const id = USUARIOS_DEMO[cabecera] ?? (/^\d+$/.test(cabecera) ? Number(cabecera) : NaN);
    if (!Number.isInteger(id)) throw new UnauthorizedException('Falta el header x-demo-user.');

    const { rows } = await this.pool.query(
      'SELECT id, alias, rol, entidad_id, canal, consentimiento FROM cuidador WHERE id = $1',
      [id],
    );
    if (!rows[0]) throw new UnauthorizedException('Usuario demo no encontrado.');
    const r = rows[0];
    req.usuario = {
      id: r.id,
      alias: r.alias,
      rol: r.rol,
      entidadId: r.entidad_id,
      canal: r.canal,
      consentimiento: r.consentimiento,
    };

    const roles = this.reflector.getAllAndOverride<Rol[] | undefined>(ROLES, objetivos);
    if (roles && !roles.includes(req.usuario.rol)) throw new SinPermiso();
    return true;
  }
}
