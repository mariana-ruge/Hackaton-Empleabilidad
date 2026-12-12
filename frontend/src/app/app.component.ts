import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { ApiService, DemoUserId } from './core/api.service';

@Component({
  selector: 'pc-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  template: `
    <header style="background:var(--color-primary); color:#fff; padding:0.75rem 1rem;">
      <div style="max-width:720px; margin:0 auto; display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
        <strong>Práctica Confianza</strong>
        <label style="font-size:0.8rem;">
          Rol demo:
          <select
            [value]="api.usuarioActivo()"
            (change)="cambiarRol($event)"
            style="padding:0.25rem 0.5rem; border-radius:6px; margin-left:0.25rem;"
          >
            <option value="demo-servidor">Servidora (SuperCADE)</option>
            <option value="demo-lider">Líder (Movilidad)</option>
            <option value="demo-direccion">Dirección de Calidad</option>
          </select>
        </label>
      </div>
    </header>

    <main style="max-width:720px; margin:0 auto; padding:1rem 1rem 5rem;">
      <router-outlet></router-outlet>
    </main>

    <nav
      aria-label="Navegación principal"
      style="position:fixed; bottom:0; left:0; right:0; background:#fff; border-top:1px solid #CBD5E1; display:flex; justify-content:space-around; padding:0.5rem;"
    >
      <a routerLink="/">Inicio</a>
      <a routerLink="/practicar">Practicar</a>
      <a routerLink="/trayectoria">Trayectoria</a>
      <a routerLink="/consultar">Consultar</a>
      <a routerLink="/tablero">Tablero</a>
    </nav>
  `,
})
export class AppComponent {
  constructor(readonly api: ApiService) {}

  cambiarRol(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as DemoUserId;
    this.api.cambiarUsuarioDemo(val);
  }
}
