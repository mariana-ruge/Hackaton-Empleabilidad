import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { RespuestaAsistente, WikiDoc } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

import { puntaje } from '../../core/busqueda';

/**
 * Wiki + asistente con IA que solo responde con documentos aprobados y cita la fuente.
 * Mientras se escribe, filtra los documentos; al buscar (Enter, botón o el buscador de arriba con ?q=),
 * la IA responde y sus fuentes se muestran primero y abiertas.
 */
@Component({
  selector: 'pc-consultar',
  imports: [FormsModule, IconoComponent],
  template: `
    <section class="tarjeta cabecera-pagina">
      <div>
        <h1>Consultar protocolos</h1>
        <p>Pregunta al asistente o revisa los documentos aprobados de atención a la ciudadanía.</p>
      </div>
    </section>
    <form class="tarjeta" (ngSubmit)="preguntar()">
      <label for="preg">Pregúntale al asistente</label>
      <div class="buscar-fila">
        <input id="preg" name="preg" type="search" autocomplete="off" [ngModel]="pregunta()" (ngModelChange)="pregunta.set($event)" maxlength="500"
          placeholder="Ej.: ¿cuál es el plazo para responder una petición?" />
        <button type="submit" [disabled]="pregunta().trim().length < 3 || cargando()">
          <pc-icono nombre="destello" [tam]="16" /> {{ cargando() ? 'Buscando…' : 'Preguntar a la IA' }}
        </button>
      </div>
      <p class="pequeno suave">La IA responde solo con documentos aprobados y cita la fuente. Si no está en el wiki, te lo dice.</p>
    </form>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    @if (cargando()) {
      <section class="tarjeta respuesta cargando" aria-live="polite">
        <p class="suave">La IA está revisando los documentos aprobados sobre «{{ preguntaHecha() }}»…</p>
      </section>
    }
    @if (!cargando() && respuesta(); as r) {
      <section class="tarjeta respuesta" [class.sin]="r.sin_cobertura" aria-live="polite">
        <div class="fila entre">
          <p class="mini negrita azul-txt"><pc-icono nombre="destello" [tam]="14" /> {{ conIA() ? 'Respuesta de la IA' : 'Respuesta automática' }} · «{{ preguntaHecha() }}»</p>
          <button type="button" class="enlace pequeno" (click)="limpiar()">Limpiar</button>
        </div>
        <p class="texto-respuesta">{{ r.respuesta }}</p>
        @if (r.fuentes.length) {
          <p class="pequeno suave">Fuentes:</p>
          <ul class="fuentes">
            @for (f of r.fuentes; track f.doc_id) {
              <li><button type="button" class="enlace" (click)="abrir(f.doc_id)">{{ f.titulo }}</button> <span class="mini suave">— {{ f.fuente }}</span></li>
            }
          </ul>
        }
      </section>
    }

    <div class="fila entre titulo-docs">
      <h2>{{ filtrando() ? 'Documentos relacionados' : 'Documentos aprobados' }} <span class="chip">{{ visibles().length }}</span></h2>
      @if (filtrando()) { <button type="button" class="enlace pequeno" (click)="limpiar()">Ver todos ({{ docs().length }})</button> }
    </div>
    @for (d of visibles(); track d.id) {
      <details class="tarjeta" [open]="abiertos().has(d.id)" (toggle)="alternar(d.id, $event)" [id]="'doc-' + d.id" [class.fuente-ia]="esFuente(d.id)">
        <summary>
          <strong>{{ d.titulo }}</strong>
          @if (esFuente(d.id)) { <span class="chip azul">Fuente de la respuesta</span> }
        </summary>
        <p style="white-space: pre-line">{{ d.contenido }}</p>
        <p class="pequeno suave">{{ d.fuente }} @if (d.revisado_el) { · revisado {{ d.revisado_el }} }</p>
        <span class="fila">@for (e of d.etiquetas; track e) { <span class="chip">{{ e }}</span> }</span>
      </details>
    } @empty {
      <p class="suave">Ningún documento coincide con «{{ pregunta() }}». Pulsa <strong>Preguntar a la IA</strong>: te dirá si el tema está cubierto.</p>
    }
  `,
  styles: `
    .enlace { background: none; color: var(--color-primario); text-decoration: underline; padding: 0; min-height: auto; font-weight: 400; border: none; cursor: pointer; }
    summary { cursor: pointer; min-height: var(--toque-minimo); display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
    .buscar-fila { display: flex; gap: 0.5rem; align-items: stretch; flex-wrap: wrap; margin-top: 0.35rem; }
    .buscar-fila input { flex: 1 1 260px; min-width: 0; }
    .buscar-fila button { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 0.4rem; }
    .respuesta { border-left: 4px solid var(--color-azul); }
    .respuesta.sin { border-left-color: var(--color-borde); }
    .respuesta.cargando { opacity: 0.85; }
    .texto-respuesta { font-size: 1.02rem; line-height: 1.55; margin: 0.5rem 0 0.75rem; white-space: pre-line; }
    .fuentes { margin: 0.25rem 0 0; padding-left: 1.1rem; }
    .fuentes li { margin: 0.2rem 0; }
    .titulo-docs { margin-top: 1.25rem; align-items: center; }
    .titulo-docs h2 { display: flex; align-items: center; gap: 0.5rem; margin: 0; }
    details.fuente-ia { border-color: var(--color-azul); }
    details { scroll-margin-top: 96px; }
  `,
})
export class ConsultarComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  readonly docs = signal<WikiDoc[]>([]);
  readonly respuesta = signal<(RespuestaAsistente & { proveedor?: string }) | null>(null);
  readonly cargando = signal(false);
  readonly abiertos = signal<Set<string>>(new Set());
  readonly error = signal('');
  readonly pregunta = signal('');
  readonly preguntaHecha = signal('');

  readonly conIA = computed(() => !!this.respuesta()?.proveedor && !this.respuesta()!.proveedor!.startsWith('demo'));
  private readonly idsFuente = computed(() => new Set(this.respuesta()?.fuentes.map((f) => f.doc_id) ?? []));
  readonly filtrando = computed(() => this.pregunta().trim().length >= 2);

  /** Documentos que coinciden con lo escrito (por palabras, sin tildes); las fuentes de la IA van primero. */
  readonly visibles = computed(() => {
    const docs = this.docs();
    const fuentes = this.idsFuente();
    if (!this.filtrando()) {
      return fuentes.size ? [...docs].sort((a, b) => Number(fuentes.has(b.id)) - Number(fuentes.has(a.id))) : docs;
    }
    const q = this.pregunta();
    return docs
      .map((d) => ({ d, p: puntaje(q, d.titulo + ' ' + d.etiquetas.join(' '), d.contenido) + (fuentes.has(d.id) ? 100 : 0) }))
      .filter((x) => x.p > 0)
      .sort((a, b) => b.p - a.p)
      .map((x) => x.d);
  });

  constructor() {
    const ruta = inject(ActivatedRoute);
    this.api.wiki().subscribe({
      next: (d) => {
        this.docs.set(d);
        const pedido = ruta.snapshot.queryParamMap.get('doc');
        if (pedido) this.abrir(pedido);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
    // Búsqueda desde la barra superior: /consultar?q=... pregunta a la IA directamente (también si ya estás aquí).
    ruta.queryParamMap.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((p) => {
      const q = (p.get('q') ?? '').trim();
      if (q.length >= 3 && q !== this.preguntaHecha()) {
        this.pregunta.set(q);
        this.preguntar();
      }
    });
  }

  esFuente(id: string) {
    return this.idsFuente().has(id);
  }

  preguntar() {
    const q = this.pregunta().trim();
    if (q.length < 3) return;
    this.cargando.set(true);
    this.error.set('');
    this.preguntaHecha.set(q);
    this.api.preguntar(q).subscribe({
      next: (r) => {
        this.respuesta.set(r);
        this.abiertos.set(new Set(r.fuentes.slice(0, 1).map((f) => f.doc_id)));
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.cargando.set(false);
      },
    });
  }

  limpiar() {
    this.pregunta.set('');
    this.preguntaHecha.set('');
    this.respuesta.set(null);
    this.abiertos.set(new Set());
    this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  abrir(id: string) {
    this.abiertos.update((s) => new Set(s).add(id));
    setTimeout(() => document.getElementById('doc-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  alternar(id: string, e: Event) {
    const abierto = (e.target as HTMLDetailsElement).open;
    this.abiertos.update((s) => {
      const n = new Set(s);
      if (abierto) n.add(id);
      else n.delete(id);
      return n;
    });
  }
}
