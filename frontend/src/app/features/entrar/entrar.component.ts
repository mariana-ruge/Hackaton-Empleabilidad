import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService, mensajeError, rutaInicio } from '../../core/auth';
import { UsuarioDemo } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

const ROLES = {
  cuidador: { nombre: 'Servidor Público', icono: 'usuario', texto: 'Diagnóstico, ruta de aprendizaje, retos diarios y Simulador IA.' },
  lider_entidad: { nombre: 'Admin. de Entidad', icono: 'edificio', texto: 'Avance de tus equipos, brechas y asignación de retos.' },
  direccion_calidad: { nombre: 'Admin. Distrital', icono: 'grafica', texto: 'Ranking de entidades, alertas y reporte ejecutivo.' },
} as const;

/** Login simulado para la demo. En producción: Entra ID (docs/identidad.md). */
@Component({
  selector: 'pc-entrar',
  imports: [IconoComponent],
  template: `
    <main class="entrar">
      <img class="logo-completo" src="/marca/savia-logo.png" alt="SAVIA · Aprendizaje para servir al ciudadano · Secretaría General, Alcaldía Mayor de Bogotá · Cuidadores de la Confianza" width="520" height="232" />
      <h1>Aprendizaje para servir al ciudadano</h1>
      <p class="suave">Elige una experiencia de rol para entrar a la demo.</p>
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      <div class="roles">
        @for (u of usuarios(); track u.id) {
          <button class="tarjeta rol" (click)="entrar(u)">
            <span class="icono"><pc-icono [nombre]="roles[u.rol].icono" [tam]="26" /></span>
            <strong>{{ roles[u.rol].nombre }}</strong>
            <span class="pequeno suave">{{ roles[u.rol].texto }}</span>
            <span class="mini">{{ u.alias }} · {{ u.entidad }}</span>
            <span class="ir">Entrar <pc-icono nombre="derecha" [tam]="16" /></span>
          </button>
        }
      </div>
      <p class="mini suave">Datos 100 % sintéticos. Ingreso simulado; en producción se usa la cuenta institucional.</p>
    </main>
  `,
  styles: `
    .entrar { max-width: 980px; margin: 0 auto; padding: 3.5rem 1.25rem; position: relative; }
    .entrar::before { content: ''; position: fixed; inset: 0 0 auto 0; height: 5px; background: linear-gradient(90deg, var(--color-amarillo) 0 50%, var(--color-azul) 50% 75%, var(--color-rojo-vivo) 75% 100%); }
    .logo-completo { display: block; width: min(100%, 520px); height: auto; margin: 0 0 1.75rem -0.5rem; }
    h1 { font-size: clamp(1.6rem, 4vw, 2.3rem); max-width: 680px; }
    .roles { display: grid; gap: var(--espacio); grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); margin: 1.75rem 0; }
    .rol { flex-direction: column; align-items: flex-start; gap: 0.5rem; text-align: left; background: var(--color-superficie); color: var(--color-texto); font-weight: 400; margin: 0; padding: 1.5rem; border-radius: var(--radio); min-height: 230px; }
    .rol:hover { background: var(--color-superficie-alt); border-color: var(--color-rojo-vivo); }
    .rol strong { color: var(--color-primario); font-size: 1.2rem; }
    .icono { width: 52px; height: 52px; border-radius: 14px; display: grid; place-items: center; background: var(--fondo-rojo); color: var(--color-rojo); margin-bottom: 0.25rem; }
    .ir { margin-top: auto; display: inline-flex; align-items: center; gap: 0.35rem; color: var(--color-rojo); font-weight: 700; }
  `,
})
export class EntrarComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly usuarios = signal<UsuarioDemo[]>([]);
  readonly error = signal('');
  readonly roles = ROLES;

  constructor() {
    this.api.usuariosDemo().subscribe({ next: (u) => this.usuarios.set(u), error: (e) => this.error.set(mensajeError(e)) });
  }

  entrar(u: UsuarioDemo) {
    this.auth.entrar(u.header);
    this.router.navigate([rutaInicio(u.rol)]);
  }
}
