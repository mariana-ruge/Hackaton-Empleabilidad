import { Component, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'pc-inicio',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section *ngIf="perfil() as p">
      <!-- Encabezado personalizado según rol -->
      <div class="card">
        <p style="margin:0; color:var(--color-muted); font-size:0.85rem;">
          {{ p.entidadNombre }} · {{ p.nivelEmpleo }} · Ciclo {{ p.cicloVital }} años
        </p>
        <h2 style="margin:0.25rem 0;">Hola, {{ p.nombreDemo }}</h2>
        <p style="margin:0; font-size:0.9rem;">
          Rol: <strong>{{ p.rol }}</strong> · Nivel: <strong>{{ p.nivelTrayectoria }}</strong> ·
          Canal: <strong>{{ p.canal }}</strong>
        </p>
      </div>

      <!-- 1. VISTA SERVIDOR PÚBLICO -->
      <ng-container *ngIf="p.rol === 'cuidador'">
        <div class="card" *ngIf="pendientes()?.casoDelDia as caso">
          <span style="font-size:0.8rem; font-weight:700; color:var(--color-accent);">
            CASO DEL DÍA PERSONALIZADO · 3 MINUTOS
          </span>
          <h3 style="margin:0.25rem 0;">{{ caso.titulo }}</h3>
          <p style="color:var(--color-muted); margin-bottom:0.75rem;">{{ caso.razon }}</p>
          <a routerLink="/practicar" style="display:block; text-decoration:none;">
            <button class="btn-primary">Practicar ahora (voz o texto)</button>
          </a>
        </div>

        <div class="card" *ngIf="pendientes()?.recordacion90dPendiente as rec">
          <span style="font-size:0.8rem; font-weight:700; color:var(--color-primary);">
            SEGUIMIENTO A 90 DÍAS (RECORDACIÓN)
          </span>
          <p>{{ rec.pregunta }}</p>
          <div *ngFor="let op of rec.opciones" style="margin-bottom:0.5rem;">
            <button class="btn-secondary" style="width:100%; text-align:left;" (click)="responderRec(rec.id, op)">
              {{ op }}
            </button>
          </div>
          <p *ngIf="resultadoRec()" style="font-weight:600; color:var(--color-success);">{{ resultadoRec() }}</p>
        </div>
      </ng-container>

      <!-- 2. VISTA LÍDER / ENLACE DE ENTIDAD -->
      <ng-container *ngIf="p.rol === 'lider_entidad' && tablero() as t">
        <div class="card" *ngFor="let ent of t.entidades">
          <span style="font-size:0.8rem; font-weight:700; color:var(--color-accent);">
            PANEL DE MI ENTIDAD (AGREGADOS ANÓNIMOS ≥ 5 PERSONAS)
          </span>
          <h3 style="margin:0.25rem 0;">{{ ent.nombre }}</h3>
          <p>
            <strong>Uso activo mensual:</strong> {{ ent.indicadoresOficiales.usoActivoPct }}% ·
            <strong>Avance certificación:</strong> {{ ent.avanceCertificacionPct }}% (meta {{ ent.umbralCertificacionPct }}%)
          </p>
          <p style="background:#FEF3C7; padding:0.75rem; border-radius:8px;">
            <strong>Acción recomendada por la IA:</strong> {{ ent.recomendacionProximaSesion }}
          </p>
          <a routerLink="/tablero" style="display:block; text-decoration:none; margin-top:0.5rem;">
            <button class="btn-primary">Abrir tablero detallado de mi entidad</button>
          </a>
        </div>
      </ng-container>

      <!-- 3. VISTA DIRECCIÓN DISTRITAL DE CALIDAD -->
      <ng-container *ngIf="p.rol === 'direccion_calidad' && tablero() as t">
        <div class="card">
          <span style="font-size:0.8rem; font-weight:700; color:var(--color-primary);">
            DIRECCIÓN DISTRITAL DE CALIDAD — RANKING DE ENTIDADES
          </span>
          <h3 style="margin:0.25rem 0;">Resumen ejecutivo del Distrito</h3>
          <div *ngFor="let r of t.rankingEntidades" style="display:flex; justify-content:space-between; padding:0.4rem 0; border-bottom:1px solid #E2E8F0;">
            <span><strong>#{{ r.posicion }}</strong> {{ r.nombre }}</span>
            <span><strong>{{ r.usoActivoPct }}%</strong> uso activo</span>
          </div>
          <a routerLink="/tablero" style="display:block; text-decoration:none; margin-top:0.75rem;">
            <button class="btn-primary">Ver los 4 indicadores oficiales y brechas por entidad</button>
          </a>
        </div>
      </ng-container>
    </section>
  `,
})
export class InicioComponent {
  perfil = signal<any>(null);
  pendientes = signal<any>(null);
  tablero = signal<any>(null);
  resultadoRec = signal<string>('');

  constructor(private readonly api: ApiService) {
    // Reacciona automáticamente cada vez que el usuario cambia de rol demo
    effect(() => {
      const uid = this.api.usuarioActivo();
      this.resultadoRec.set('');
      this.pendientes.set(null);
      this.tablero.set(null);

      this.api.obtenerPerfil().subscribe((p) => {
        this.perfil.set(p);
        if (p.rol === 'cuidador') {
          this.api.obtenerPendientes(uid).subscribe((pend) => this.pendientes.set(pend));
        } else {
          this.api.obtenerTablero().subscribe((t) => this.tablero.set(t));
        }
      });
    });
  }

  responderRec(recId: string, opcion: string): void {
    const uid = this.perfil()?.id ?? 'demo-servidor';
    this.api.responderRecordacion(uid, recId, opcion).subscribe((r) => {
      this.resultadoRec.set(
        r.acerto
          ? '¡Correcto! Recordación registrada en tu trayectoria.'
          : `Respuesta esperada: ${r.opcionCorrecta}`,
      );
    });
  }
}
