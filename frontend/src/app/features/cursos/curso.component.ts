import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { CuidaStore } from '../../core/cuida.store';
import { CursoDetalle, imagenInsignia, ResultadoCurso } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

/** Un curso: lección corta + test de 5 preguntas. Al aprobar (80 %) se obtiene la insignia. */
@Component({
  selector: 'pc-curso',
  imports: [RouterLink, IconoComponent],
  template: `
    <a class="volver pequeno" routerLink="/cursos">← Todos los cursos</a>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    @if (c(); as c) {
      <section class="tarjeta cabecera-pagina encabezado" [style.--color]="c.color">
        <img [src]="imagen(c.id)" [alt]="'Insignia ' + c.nombre" [class.bloqueada]="!c.aprobado && !resultado()?.aprobado" width="140" height="130" />
        <div>
          <span class="chip">{{ c.grupo === 'Ciudad' ? 'Conocer la ciudad' : 'Enfoque diferencial' }} · {{ c.minutos }} min</span>
          <h1>{{ c.nombre }}</h1>
          <p>{{ c.descripcion }}</p>
          @if (c.aprobado) { <span class="chip verde"><pc-icono nombre="checkCirculo" [tam]="14" /> Insignia obtenida · mejor resultado {{ c.mejor }}%</span> }
        </div>
      </section>

      <section class="tarjeta">
        <h2><pc-icono nombre="libro" [tam]="20" /> Lo que debes saber</h2>
        <ol class="leccion">
          @for (p of c.leccion; track $index) { <li>{{ p }}</li> }
        </ol>
        <p class="mini suave">Fuente: {{ c.fuente }}. Contenido de formación: valídalo con el área jurídica de tu entidad antes de publicarlo.</p>
      </section>

      @if (resultado(); as r) {
        <section class="tarjeta resultado" [class.aprobado]="r.aprobado" role="status" aria-live="polite">
          @if (r.aprobado) {
            <img [src]="imagen(c.id)" alt="" width="120" height="112" class="ganada" />
            <div>
              <h2>{{ r.insigniaNueva ? '¡Ganaste la insignia!' : '¡Aprobado otra vez!' }}</h2>
              <p>{{ r.aciertos }} de {{ r.total }} respuestas correctas ({{ r.porcentaje }}%). {{ r.insigniaNueva ? 'Ya aparece en Mis logros.' : '' }}</p>
              <div class="fila"><a class="boton" routerLink="/cursos">Ver más cursos</a><a class="boton secundario" routerLink="/logros">Mis logros</a></div>
            </div>
          } @else {
            <div>
              <h2>Te faltó poco</h2>
              <p>{{ r.aciertos }} de {{ r.total }} correctas ({{ r.porcentaje }}%). Necesitas 4 de 5. Revisa las explicaciones y vuelve a intentarlo.</p>
              <button class="rojo" (click)="reiniciar()">Intentar de nuevo</button>
            </div>
          }
        </section>
      }

      <section class="tarjeta">
        <h2><pc-icono nombre="portapapeles" [tam]="20" /> Test · {{ c.preguntas.length }} preguntas</h2>
        @for (p of c.preguntas; track $index; let i = $index) {
          <fieldset class="pregunta">
            <legend><span class="num">{{ i + 1 }}</span> {{ p.pregunta }}</legend>
            @for (o of p.opciones; track $index; let j = $index) {
              <button type="button" [class]="claseOpcion(i, j)" [attr.aria-pressed]="respuestas()[i] === j" (click)="elegir(i, j)" [disabled]="!!resultado()">
                {{ 'ABCD'[j] }}. {{ o }}
              </button>
            }
            @if (resultado()?.detalle?.[i]; as d) {
              <p class="explicacion" [class.bien]="d.correcta">{{ d.correcta ? 'Correcto.' : 'Incorrecto.' }} {{ d.explicacion }}</p>
            }
          </fieldset>
        }
        @if (!resultado()) {
          <div class="fila entre enviar">
            <span class="pequeno suave">{{ respondidas() }} de {{ c.preguntas.length }} respondidas</span>
            <button class="rojo" (click)="enviar()" [disabled]="respondidas() < c.preguntas.length || enviando()">{{ enviando() ? 'Calificando…' : 'Enviar respuestas' }}</button>
          </div>
        }
      </section>
    } @else if (!error()) {
      <p class="suave">Cargando curso…</p>
    }
  `,
  styles: `
    .volver { display: inline-block; margin-bottom: 0.75rem; color: var(--color-primario); font-weight: 600; text-decoration: none; }
    .encabezado { align-items: center; justify-content: flex-start; gap: 1.5rem; flex-wrap: nowrap; }
    .encabezado h1 { margin: 0.6rem 0 0.35rem; }
    .encabezado img { flex-shrink: 0; object-fit: contain; }
    img.bloqueada { filter: grayscale(0.85) opacity(0.6); }
    h2 { display: flex; align-items: center; gap: 0.5rem; }
    .leccion { padding-left: 1.25rem; }
    .leccion li { margin-bottom: 0.65rem; }
    .pregunta { border: 0; border-top: 1px solid var(--color-borde); padding: 1.1rem 0 0.5rem; margin: 0; }
    .pregunta legend { font-weight: 600; color: var(--color-primario); padding: 0; margin-bottom: 0.75rem; display: flex; gap: 0.6rem; align-items: baseline; }
    .num { width: 26px; height: 26px; border-radius: 50%; background: var(--fondo-azul); color: var(--color-primario); display: inline-grid; place-items: center; font-size: 0.8rem; flex-shrink: 0; }
    .pregunta .opcion:disabled { opacity: 1; cursor: default; }
    .explicacion { padding: 0.75rem 1rem; border-radius: 10px; background: var(--fondo-rojo); border: 1px solid var(--borde-rojo); font-size: 0.9rem; }
    .explicacion.bien { background: var(--fondo-verde); border-color: var(--borde-verde); }
    .enviar { border-top: 1px solid var(--color-borde); padding-top: 1rem; margin-top: 0.5rem; }
    .resultado { display: flex; gap: 1.25rem; align-items: center; background: var(--fondo-amarillo); border-color: var(--borde-amarillo); }
    .resultado.aprobado { background: var(--fondo-verde); border-color: var(--borde-verde); }
    .resultado h2 { margin: 0 0 0.35rem; }
    .ganada { animation: aparecer 0.6s ease-out; flex-shrink: 0; }
    @keyframes aparecer { from { transform: scale(0.4) rotate(-12deg); opacity: 0; } to { transform: none; opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .ganada { animation: none; } }
    @media (max-width: 600px) { .encabezado, .resultado { flex-direction: column; align-items: flex-start; } }
  `,
})
export class CursoComponent {
  private readonly api = inject(ApiService);
  private readonly store = inject(CuidaStore);
  private readonly ruta = inject(ActivatedRoute);
  private id = '';

  readonly c = signal<CursoDetalle | null>(null);
  readonly respuestas = signal<Array<number | null>>([]);
  readonly resultado = signal<ResultadoCurso | null>(null);
  readonly enviando = signal(false);
  readonly error = signal('');
  readonly imagen = imagenInsignia;
  readonly respondidas = computed(() => this.respuestas().filter((r) => r !== null).length);

  constructor() {
    // El mismo componente se reutiliza al pasar de un curso a otro: recarga cuando cambia el id.
    this.ruta.paramMap.pipe(takeUntilDestroyed()).subscribe((p) => this.cargar(p.get('id') ?? ''));
  }

  private cargar(id: string) {
    this.id = id;
    this.c.set(null);
    this.resultado.set(null);
    this.error.set('');
    this.api.curso(id).subscribe({
      next: (c) => {
        this.c.set(c);
        this.respuestas.set(c.preguntas.map(() => null));
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  elegir(i: number, j: number) {
    this.respuestas.update((r) => r.map((v, k) => (k === i ? j : v)));
  }

  claseOpcion(i: number, j: number) {
    const d = this.resultado()?.detalle[i];
    if (!d) return this.respuestas()[i] === j ? 'opcion elegida' : 'opcion';
    if (j === d.correctaIndice) return 'opcion correcta';
    return d.elegida === j ? 'opcion incorrecta' : 'opcion';
  }

  enviar() {
    this.enviando.set(true);
    this.api.responderCurso(this.id, this.respuestas()).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.resultado.set(r);
        if (r.aprobado) this.c.update((c) => (c ? { ...c, aprobado: true, mejor: Math.max(c.mejor ?? 0, r.porcentaje) } : c));
        this.store.cargar();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      error: (e) => {
        this.enviando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  reiniciar() {
    this.resultado.set(null);
    this.respuestas.update((r) => r.map(() => null));
  }
}
