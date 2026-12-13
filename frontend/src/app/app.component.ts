import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { ApiService, DemoUserId } from './core/api.service';
import { PortalAyudaComponent } from './shared/ui/portal-ayuda.component';

@Component({
  selector: 'pc-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, PortalAyudaComponent],
  template: `
    <header [style.background]="colorHeader()" style="color:#fff; padding:0.75rem 1rem; transition:background 0.25s;">
      <div style="max-width:760px; margin:0 auto; display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
        <div>
          <strong>Práctica Confianza</strong>
          <span style="margin-left:0.5rem; font-size:0.75rem; background:rgba(255,255,255,0.2); padding:0.15rem 0.5rem; border-radius:999px;">
            {{ etiquetaRol() }}
          </span>
        </div>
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

    <main style="max-width:760px; margin:0 auto; padding:1rem 1rem 5rem;">
      <router-outlet></router-outlet>
    </main>

    <pc-portal-ayuda></pc-portal-ayuda>

    <nav
      aria-label="Navegación principal"
      style="position:fixed; bottom:0; left:0; right:0; background:#fff; border-top:1px solid #CBD5E1; display:flex; justify-content:space-around; padding:0.6rem; font-weight:600; font-size:0.9rem;"
    >
      <a routerLink="/">{{ api.usuarioActivo() === 'demo-servidor' ? 'Inicio' : api.usuarioActivo() === 'demo-lider' ? 'Mi entidad' : 'Resumen' }}</a>
      <a routerLink="/practicar">Practicar</a>
      <a *ngIf="api.usuarioActivo() !== 'demo-direccion'" routerLink="/trayectoria">Trayectoria</a>
      <a routerLink="/consultar">Consultar</a>
      <a *ngIf="api.usuarioActivo() !== 'demo-servidor'" routerLink="/tablero">Tablero</a>
    </nav>
  `,
})
export class AppComponent {
  constructor(
    readonly api: ApiService,
    private readonly router: Router,
  ) {}

  etiquetaRol(): string {
    if (this.api.usuarioActivo() === 'demo-lider') return 'Vista Líder de Entidad';
    if (this.api.usuarioActivo() === 'demo-direccion') return 'Vista Dirección Distrital';
    return 'Vista Servidor Público';
  }

  colorHeader(): string {
    if (this.api.usuarioActivo() === 'demo-lider') return '#1E3A5F';
    if (this.api.usuarioActivo() === 'demo-direccion') return '#111827';
    return '#0F3D5E';
  }

  cambiarRol(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as DemoUserId;
    this.api.cambiarUsuarioDemo(val);
    // Si un servidor estaba en /tablero, redirigirlo a su Inicio personalizado
    if (val === 'demo-servidor' && this.router.url.includes('tablero')) {
      this.router.navigateByUrl('/');
    }
  }
}
