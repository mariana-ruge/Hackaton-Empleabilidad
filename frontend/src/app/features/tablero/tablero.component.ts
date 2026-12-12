import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'pc-tablero',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section>
      <div class="card" *ngIf="error()">
        <p style="color:var(--color-danger);">{{ error() }}</p>
        <p style="font-size:0.85rem;">Cambia el usuario demo arriba a "Dirección" o "Líder" para ver el tablero.</p>
      </div>
      <div *ngIf="tablero() as t">
        <div class="card" *ngFor="let ent of t.entidades">
          <h3 style="margin-top:0;">{{ ent.nombre }}</h3>
          <ng-container *ngIf="!ent.suprimidoPorPrivacidad">
            <p>
              <strong>4 Indicadores oficiales:</strong>
              Δ Satisfacción servidores: {{ ent.indicadoresOficiales.cambioSatisfaccionServidoresPct }}% ·
              Recurrentes: {{ ent.indicadoresOficiales.cuidadoresRecurrentesPct }}% ·
              Recordación 3m: {{ ent.indicadoresOficiales.recordacion3MesesPct }}% ·
              Uso activo: {{ ent.indicadoresOficiales.usoActivoPct }}%
            </p>
            <p>
              <strong>Eje más débil:</strong> {{ ent.seguimientoCalidad.ejeMasDebil }} ·
              <strong>Satisfacción simulada:</strong> {{ ent.seguimientoCalidad.satisfaccionSimuladaCiudadanoPct }}%
              (Ref. encuesta oficial: {{ ent.seguimientoCalidad.referenciaSatisfaccionCiudadanaOficialPct }}%)
            </p>
            <p style="background:#FEF3C7; padding:0.5rem; border-radius:8px;">
              <strong>Recomendación siguiente sesión:</strong> {{ ent.recomendacionProximaSesion }}
            </p>
          </ng-container>
        </div>
      </div>
    </section>
  `,
})
export class TableroComponent implements OnInit {
  tablero = signal<any>(null);
  error = signal<string>('');
  constructor(private readonly api: ApiService) {}
  ngOnInit(): void {
    this.api.obtenerTablero().subscribe({
      next: (t) => this.tablero.set(t),
      error: (err) => this.error.set(err?.error?.message ?? 'Sin permisos para ver el tablero.'),
    });
  }
}
