import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { RespuestaAsistente, WikiDoc } from '../../core/models';

/** Wiki + asistente que solo responde con documentos aprobados y cita la fuente. */
@Component({
  selector: 'pc-consultar',
  imports: [FormsModule],
  template: `
    <section class="tarjeta cabecera-pagina">
      <div>
        <h1>Consultar protocolos</h1>
        <p>Pregunta al asistente o revisa los documentos aprobados de atención a la ciudadanía.</p>
      </div>
    </section>
    <form class="tarjeta" (ngSubmit)="preguntar()">
      <label for="preg">Pregúntale al asistente</label>
      <input id="preg" name="preg" [(ngModel)]="pregunta" maxlength="500" placeholder="Ej.: ¿cuál es el plazo para responder una petición?" />
      <button type="submit" style="margin-top: 0.5rem" [disabled]="pregunta.trim().length < 3 || cargando()">Preguntar</button>
      <p class="pequeno suave">Responde solo con documentos aprobados. Si no está en el wiki, te lo dice.</p>
    </form>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (respuesta(); as r) {
      <section class="tarjeta" aria-live="polite">
        <p>{{ r.respuesta }}</p>
        @for (f of r.fuentes; track f.doc_id) {
          <p class="pequeno">Fuente: <button class="enlace" (click)="abrir(f.doc_id)">{{ f.titulo }}</button> — {{ f.fuente }}</p>
        }
      </section>
    }

    <h2>Documentos aprobados</h2>
    @for (d of docs(); track d.id) {
      <details class="tarjeta" [open]="abierto() === d.id" [id]="'doc-' + d.id">
        <summary><strong>{{ d.titulo }}</strong></summary>
        <p style="white-space: pre-line">{{ d.contenido }}</p>
        <p class="pequeno suave">{{ d.fuente }} @if (d.revisado_el) { · revisado {{ d.revisado_el }} }</p>
        <span class="fila">@for (e of d.etiquetas; track e) { <span class="chip">{{ e }}</span> }</span>
      </details>
    }
  `,
  styles: `.enlace { background: none; color: var(--color-primario); text-decoration: underline; padding: 0; min-height: auto; font-weight: 400; } summary { cursor: pointer; min-height: var(--toque-minimo); display: flex; align-items: center; }`,
})
export class ConsultarComponent {
  private readonly api = inject(ApiService);
  readonly docs = signal<WikiDoc[]>([]);
  readonly respuesta = signal<RespuestaAsistente | null>(null);
  readonly cargando = signal(false);
  readonly abierto = signal('');
  readonly error = signal('');
  pregunta = '';

  constructor() {
    const pedido = inject(ActivatedRoute).snapshot.queryParamMap.get('doc');
    this.api.wiki().subscribe({
      next: (d) => {
        this.docs.set(d);
        if (pedido) {
          this.abierto.set(pedido);
          setTimeout(() => document.getElementById('doc-' + pedido)?.scrollIntoView({ block: 'start' }));
        }
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  preguntar() {
    this.cargando.set(true);
    this.error.set('');
    this.api.preguntar(this.pregunta.trim()).subscribe({
      next: (r) => {
        this.respuesta.set(r);
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.cargando.set(false);
      },
    });
  }

  abrir(id: string) {
    this.abierto.set(id);
  }
}
