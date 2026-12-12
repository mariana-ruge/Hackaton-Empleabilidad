import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';

@Component({
  selector: 'pc-consultar',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section>
      <div class="card">
        <h2 style="margin-top:0;">Asistente oficial con fuentes aprobadas</h2>
        <form (ngSubmit)="preguntar()" style="display:flex; flex-direction:column; gap:0.5rem;">
          <input
            [(ngModel)]="pregunta"
            name="pregunta"
            placeholder="Ej: ¿Cómo atender a una persona con discapacidad física?"
            style="padding:0.75rem; border-radius:8px; border:1px solid #CBD5E1;"
          />
          <button class="btn-primary" type="submit">Consultar fuentes oficiales</button>
        </form>
      </div>
      <div class="card" *ngIf="respuesta() as r">
        <p style="white-space:pre-line;">{{ r.respuesta }}</p>
        <div *ngIf="r.fuentes?.length">
          <strong>Fuentes citadas:</strong>
          <ul>
            <li *ngFor="let f of r.fuentes">{{ f.titulo }} — {{ f.fuente }}</li>
          </ul>
        </div>
      </div>
    </section>
  `,
})
export class ConsultarComponent {
  pregunta = '';
  respuesta = signal<any>(null);
  constructor(private readonly api: ApiService) {}
  preguntar(): void {
    if (!this.pregunta.trim()) return;
    this.api.preguntarWiki(this.pregunta).subscribe((r) => this.respuesta.set(r));
  }
}
