import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'pc-trayectoria',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section *ngIf="data() as d">
      <div class="card">
        <h2 style="margin-top:0;">Mi trayectoria</h2>
        <p>
          Nivel: <strong>{{ d.cuidador.nivelTrayectoria }}</strong> ·
          Constancia semanal: <strong>{{ d.constanciaSemanal }}/{{ d.metaSemanal }}</strong> ·
          Percentil privado en tu entidad: <strong>P{{ d.percentilPrivadoEntidad }}</strong>
        </p>
        <p>
          <strong>Dominio por eje (0-4):</strong>
          Hacer {{ d.promedioPorEje.hacer }} · Contener {{ d.promedioPorEje.contener }} ·
          Solucionar {{ d.promedioPorEje.solucionar }} · Reaccionar {{ d.promedioPorEje.reaccionar }}
        </p>
      </div>
      <div class="card">
        <h3>Línea de tiempo</h3>
        <div *ngFor="let ev of d.lineaDeTiempo" style="border-left:3px solid var(--color-primary); padding-left:0.75rem; margin-bottom:0.75rem;">
          <strong>{{ ev.titulo }}</strong>
          <div style="font-size:0.8rem; color:var(--color-muted);">{{ ev.fecha | date:'short' }} · {{ ev.tipo }}</div>
        </div>
      </div>
    </section>
  `,
})
export class TrayectoriaComponent implements OnInit {
  data = signal<any>(null);
  constructor(private readonly api: ApiService) {}
  ngOnInit(): void {
    this.api.obtenerTrayectoria(this.api.usuarioActivo()).subscribe((d) => this.data.set(d));
  }
}
