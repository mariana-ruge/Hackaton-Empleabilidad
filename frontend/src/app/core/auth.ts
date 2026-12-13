import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Rol, Yo } from './models';

const CLAVE = 'pc-usuario-demo';

/**
 * Login simulado: guarda el header x-demo-user. En producción se reemplaza por MSAL (Entra ID).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly cabecera = signal<string | null>(localStorage.getItem(CLAVE));
  readonly usuario = signal<Yo | null>(null);

  entrar(cabecera: string) {
    localStorage.setItem(CLAVE, cabecera);
    this.cabecera.set(cabecera);
  }

  salir() {
    localStorage.removeItem(CLAVE);
    this.cabecera.set(null);
    this.usuario.set(null);
  }

  tieneRol(...roles: Rol[]) {
    const u = this.usuario();
    return !!u && roles.includes(u.rol);
  }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const cabecera = auth.cabecera();
  const conCabecera = cabecera ? req.clone({ setHeaders: { 'x-demo-user': cabecera } }) : req;
  return next(conCabecera).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        auth.salir();
        router.navigate(['/entrar']);
      }
      return throwError(() => err);
    }),
  );
};

/** Rol que corresponde a cada usuario demo (para decidir la página de inicio antes de cargar /yo). */
const ROL_DEMO: Record<string, Rol> = { 'demo-servidor': 'cuidador', 'demo-lider': 'lider_entidad', 'demo-direccion': 'direccion_calidad' };

export function rutaInicio(rol: Rol): string {
  return rol === 'direccion_calidad' ? '/distrital' : rol === 'lider_entidad' ? '/gestion' : '/';
}

/** Cada rol aterriza en su propia página de inicio. */
export const inicioPorRol: CanActivateFn = () => {
  const auth = inject(AuthService);
  const rol = auth.usuario()?.rol ?? ROL_DEMO[auth.cabecera() ?? ''] ?? 'cuidador';
  return rol === 'cuidador' ? true : inject(Router).createUrlTree([rutaInicio(rol)]);
};

export const requiereSesion: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.cabecera() ? true : inject(Router).createUrlTree(['/entrar']);
};

/** Mensaje legible de un error del API. */
export function mensajeError(err: unknown): string {
  if (err instanceof HttpErrorResponse) return err.error?.mensaje ?? 'No se pudo conectar con el servidor.';
  return 'Ocurrió un error inesperado.';
}
