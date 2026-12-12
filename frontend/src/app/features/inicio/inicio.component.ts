import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'pc-inicio',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section>
      <div class="card" *ngIf="perfil() as p">
        <p style="margin:0; color:var(--color-muted); font-size:0.875rem;">{{ p.entidadNombre }}</p>
        <h2 style="margin:0.25rem 0;">Hola, {{ p.nombreDemo }}</h2>
        <p style="margin:0;">
          Nivel: <strong>{{ p.nivelTrayectoria }}</strong> · Sesiones del programa:
          <strong>{{ p.sesionesPrograma }}/3</strong>
        </p>
      </div>

      <div class="card" *ngIf="pendientes()?.casoDelDia as caso">
        <span style="font-size:0.8rem; font-weight:700; color:var(--color-accent);">CASO DEL DÍA · 3 MINUTOS</span>
        <h3 style="margin:0.25rem 0;">{{ caso.titulo }}</h3>
        <p style="color:var(--color-muted);">{{ caso.razon }}</p>
        <a routerLink="/practicar" style="display:block; text-decoration:none;">
          <button class="btn-primary">Practicar el caso del día</button>
        </a>
      </div>

      <div class="card" *ngIf="pendientes()?.recordacion90dPendiente as rec">
        <span style="font-size:0.8rem; font-weight:700; color:var(--color-primary);">REPASO A 90 DÍAS</span>
        <p>{{ rec.pregunta }}</p>
        <div *ngFor="let op of rec.opciones" style="margin-bottom:0.5rem;">
          <button class="btn-secondary" style="width:100%; text-align:left;" (click)="responderRec(rec.id, op)">
            {{ op }}
          </button>
        </div>
        <p *ngIf="resultadoRec()" style="font-weight:600;">{{ resultadoRec() }}</p>
      </div>
    </section>
  `,
})
export class InicioComponent implements OnInit {
  perfil = signal<any>(null);
  pendientes = signal<any>(null);
  resultadoRec = signal<string>('');

  constructor(private readonly api: ApiService) {}

  ngOnInit(): void {
    this.api.obtenerPerfil().subscribe((p) => {
      this.perfil.set(p);
      this.api.obtenerPendientes(p.id).subscribe((pend) => this.pendientes.set(pend));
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
