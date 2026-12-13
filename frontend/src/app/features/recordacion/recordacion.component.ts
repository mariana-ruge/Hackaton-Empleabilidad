import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService, mensajeError } from '../../core/auth';
import { PreguntaRecordacion } from '../../core/models';

/** Pregunta de repaso a los 90 días de una sesión del programa (Indicador 3). */
@Component({
  selector: 'pc-recordacion',
  imports: [RouterLink],
  template: `
    <h1>Repaso de 90 días</h1>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (pregunta(); as p) {
      <section class="tarjeta">
        <span class="etiqueta">{{ p.tema }}</span>
        <h2>{{ p.pregunta }}</h2>
        <div role="radiogroup" aria-label="Opciones">
          @for (o of p.opciones; track o) {
            <button class="secundario opcion" [disabled]="!!resultado()" (click)="responder(p.id, o)" [class.elegida]="elegida() === o">{{ o }}</button>
          }
        </div>
        @if (resultado(); as r) {
          <p [class]="r.correcta ? 'exito' : 'error'" role="status">{{ r.correcta ? '¡Correcto!' : 'No es correcto.' }}</p>
          @if (!r.correcta) { <p>La respuesta es: {{ r.opcionCorrecta }}</p> }
          <p class="pequeno suave">Fuente: {{ r.fuente }}</p>
          <a class="boton" routerLink="/">Volver al inicio</a>
        }
      </section>
    } @else if (cargado()) {
      <p>No tienes preguntas de repaso pendientes. <a routerLink="/">Volver</a></p>
    }
  `,
  styles: `.opcion { display: flex; width: 100%; margin-bottom: 0.5rem; text-align: left; justify-content: flex-start; } .elegida { background: #e0ecf5; }`,
})
export class RecordacionComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly pregunta = signal<PreguntaRecordacion | null>(null);
  readonly resultado = signal<{ correcta: boolean; opcionCorrecta: string; fuente: string } | null>(null);
  readonly elegida = signal('');
  readonly cargado = signal(false);
  readonly error = signal('');

  constructor() {
    effect(() => {
      const u = this.auth.usuario();
      if (!u) return;
      this.api.pendientes(u.id).subscribe({
        next: (p) => {
          this.pregunta.set(p.recordacion);
          this.cargado.set(true);
        },
        error: (e) => this.error.set(mensajeError(e)),
      });
    });
  }

  responder(id: string, opcion: string) {
    this.elegida.set(opcion);
    this.api.responderRecordacion(id, opcion).subscribe({ next: (r) => this.resultado.set(r), error: (e) => this.error.set(mensajeError(e)) });
  }
}
