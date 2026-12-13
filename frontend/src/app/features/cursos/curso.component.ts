import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { CuidaStore } from '../../core/cuida.store';
import { CursoDetalle, imagenInsignia, ResultadoCurso } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

/** Un curso: lección corta + test progresivo (1 pregunta a la vez, estilo Duolingo). Se aprueba con 80 %. */
@Component({
  selector: 'pc-curso',
  imports: [RouterLink, IconoComponent],
  template: `
    <a class="volver pequeno" routerLink="/cursos">← Todos los cursos</a>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    @if (c(); as c) {
      <section class="tarjeta cabecera-pagina encabezado" [style.--color]="c.color">
        <img [src]="imagen(c.id)" [alt]="'Emblema del curso ' + c.nombre" [class.bloqueada]="!c.aprobado && !resultado()?.aprobado" width="140" height="130" />
        <div>
          <span class="chip">{{ c.grupo === 'Ciudad' ? 'Conocer la ciudad' : 'Enfoque diferencial' }} · {{ c.minutos }} min</span>
          <h1>{{ c.nombre }}</h1>
          <p>{{ c.descripcion }}</p>
          @if (c.aprobado) { <span class="chip verde"><pc-icono nombre="checkCirculo" [tam]="14" /> Curso aprobado · mejor resultado {{ c.mejor }}%</span> }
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
              <h2>{{ r.insigniaNueva ? '¡Aprobaste el curso!' : '¡Aprobado otra vez!' }}</h2>
              <p>{{ r.aciertos }} de {{ r.total }} respuestas correctas ({{ r.porcentaje }}%). {{ r.insigniaNueva ? 'Ya aparece en Mis logros.' : '' }}</p>
              <div class="fila"><a class="boton" routerLink="/cursos">Ver más cursos</a><a class="boton secundario" routerLink="/logros">Mis logros</a></div>
            </div>
          } @else {
            <div>
              <h2>Te faltó poco</h2>
              <p>{{ r.aciertos }} de {{ r.total }} correctas ({{ r.porcentaje }}%). Necesitas 4 de 5. Revisa las explicaciones paso a paso y vuelve a intentarlo.</p>
              <button class="rojo" (click)="reiniciar()">Intentar de nuevo</button>
            </div>
          }
        </section>
      }

      @if (preguntaActual(); as p) {
        <section class="tarjeta quiz-progresivo" aria-live="polite">
          <div class="fila entre quiz-cabecera">
            <h2><pc-icono nombre="portapapeles" [tam]="20" /> {{ resultado() ? 'Revisión paso a paso' : 'Desafío del curso' }}</h2>
            <span class="mono">Pregunta {{ paso() + 1 }} de {{ c.preguntas.length }}</span>
          </div>

          <!-- Barra progresiva estilo Duolingo -->
          <div class="duo-progreso">
            <div class="barra gruesa verde">
              <span [style.width.%]="progresoPct()"></span>
            </div>
            <div class="duo-pasos" role="tablist" aria-label="Pasos del cuestionario">
              @for (item of c.preguntas; track $index; let i = $index) {
                <button
                  type="button"
                  class="duo-punto"
                  [class.actual]="paso() === i"
                  [class.respondido]="!resultado() && respuestas()[i] !== null"
                  [class.bien]="resultado()?.detalle?.[i]?.correcta === true"
                  [class.mal]="resultado()?.detalle?.[i]?.correcta === false"
                  (click)="irAPaso(i)"
                  [attr.aria-label]="'Ir a la pregunta ' + (i + 1)"
                >
                  {{ i + 1 }}
                </button>
              }
            </div>
          </div>

          <div class="duo-pregunta">
            <h3 class="duo-enunciado">{{ p.pregunta }}</h3>

            <div class="duo-opciones" role="radiogroup" [attr.aria-label]="p.pregunta">
              @for (o of p.opciones; track $index; let j = $index) {
                <button
                  type="button"
                  class="duo-opcion"
                  [class]="claseOpcion(paso(), j)"
                  [attr.aria-pressed]="respuestas()[paso()] === j"
                  (click)="elegir(paso(), j)"
                  [disabled]="!!resultado()"
                >
                  <span class="duo-letra">{{ 'ABCD'[j] }}</span>
                  <span class="duo-texto">{{ o }}</span>
                </button>
              }
            </div>

            @if (resultado()?.detalle?.[paso()]; as d) {
              <div class="explicacion" [class.bien]="d.correcta">
                <pc-icono [nombre]="d.correcta ? 'checkCirculo' : 'alerta'" [tam]="18" />
                <div>
                  <strong>{{ d.correcta ? '¡Correcto!' : 'Para repasar:' }}</strong>
                  {{ d.explicacion }}
                </div>
              </div>
            }
          </div>

          <div class="fila entre duo-pie">
            <button type="button" class="secundario" (click)="anterior()" [disabled]="paso() === 0">
              Anterior
            </button>

            @if (!resultado()) {
              @if (paso() < c.preguntas.length - 1) {
                <button
                  type="button"
                  class="rojo"
                  (click)="siguiente()"
                  [disabled]="respuestas()[paso()] === null"
                >
                  Continuar <pc-icono nombre="derecha" [tam]="16" />
                </button>
              } @else {
                <button
                  type="button"
                  class="rojo"
                  (click)="enviar()"
                  [disabled]="respondidas() < c.preguntas.length || enviando()"
                >
                  {{ enviando() ? 'Calificando…' : 'Finalizar y calificar' }} <pc-icono nombre="check" [tam]="16" />
                </button>
              }
            } @else {
              <div class="fila">
                @if (paso() < c.preguntas.length - 1) {
                  <button type="button" (click)="siguiente()">
                    Siguiente <pc-icono nombre="derecha" [tam]="16" />
                  </button>
                } @else {
                  <button type="button" class="rojo" (click)="reiniciar()">Repetir test</button>
                }
              </div>
            }
          </div>
        </section>
      }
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
    h2 { display: flex; align-items: center; gap: 0.5rem; margin: 0; }
    .leccion { padding-left: 1.25rem; }
    .leccion li { margin-bottom: 0.65rem; }

    /* Cuestionario progresivo estilo Duolingo */
    .quiz-cabecera { margin-bottom: 0.85rem; }
    .duo-progreso { display: flex; flex-direction: column; gap: 0.65rem; margin-bottom: 1.25rem; }
    .duo-pasos { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .duo-punto {
      min-height: 32px; width: 32px; padding: 0; border-radius: 50%;
      background: var(--color-superficie-alt); color: var(--color-texto-suave);
      border: 1.5px solid var(--color-borde); font-size: 0.82rem; font-weight: 700;
    }
    .duo-punto.respondido { background: var(--fondo-azul); border-color: var(--borde-azul); color: var(--color-azul); }
    .duo-punto.actual { background: var(--color-rojo-vivo); border-color: var(--color-rojo-vivo); color: #fff; transform: scale(1.08); }
    .duo-punto.bien { background: var(--fondo-verde); border-color: var(--color-verde); color: var(--color-verde); }
    .duo-punto.mal { background: var(--fondo-rojo); border-color: var(--color-rojo); color: var(--color-rojo); }
    .duo-punto.bien.actual { background: var(--color-verde); color: #fff; }
    .duo-punto.mal.actual { background: var(--color-rojo-vivo); color: #fff; }

    .duo-enunciado { font-size: 1.12rem; color: var(--color-primario); margin: 0 0 1rem; line-height: 1.4; }
    .duo-opciones { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; margin-bottom: 1rem; }
    .duo-opcion {
      display: flex; align-items: center; justify-content: flex-start; gap: 0.75rem;
      width: 100%; min-height: 60px; padding: 0.75rem 0.95rem; text-align: left;
      border-radius: 12px; background: var(--color-superficie); color: var(--color-texto);
      border: 1.5px solid var(--color-borde); font-weight: 400; line-height: 1.35;
      transition: border-color 0.15s, background 0.15s, transform 0.12s;
    }
    .duo-opcion:hover:not(:disabled) { background: var(--color-superficie-alt); border-color: var(--color-azul); transform: translateY(-1px); }
    .duo-opcion:disabled { opacity: 1; cursor: default; }
    .duo-opcion.elegida { background: var(--fondo-amarillo); border-color: var(--borde-amarillo); font-weight: 600; }
    .duo-opcion.correcta { background: var(--fondo-verde); border-color: var(--color-verde); font-weight: 600; }
    .duo-opcion.incorrecta { background: var(--fondo-rojo); border-color: var(--color-rojo); font-weight: 600; }

    .duo-letra {
      width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0;
      display: grid; place-items: center; font-size: 0.82rem; font-weight: 700;
      background: var(--fondo-azul); color: var(--color-azul);
    }
    .duo-opcion.elegida .duo-letra { background: var(--color-rojo-vivo); color: #fff; }
    .duo-opcion.correcta .duo-letra { background: var(--color-verde); color: #fff; }
    .duo-opcion.incorrecta .duo-letra { background: var(--color-rojo-vivo); color: #fff; }
    .duo-texto { flex: 1; font-size: 0.92rem; }

    .explicacion {
      display: flex; align-items: flex-start; gap: 0.6rem;
      padding: 0.8rem 1rem; border-radius: 10px;
      background: var(--fondo-rojo); border: 1px solid var(--borde-rojo);
      font-size: 0.9rem; margin-bottom: 0.75rem;
    }
    .explicacion.bien { background: var(--fondo-verde); border-color: var(--borde-verde); }

    .duo-pie { border-top: 1px solid var(--color-borde); padding-top: 0.95rem; margin-top: 0.25rem; }

    .resultado { display: flex; gap: 1.25rem; align-items: center; background: var(--fondo-amarillo); border-color: var(--borde-amarillo); }
    .resultado.aprobado { background: var(--fondo-verde); border-color: var(--borde-verde); }
    .resultado h2 { margin: 0 0 0.35rem; }
    .ganada { animation: aparecer 0.6s ease-out; flex-shrink: 0; }
    @keyframes aparecer { from { transform: scale(0.4) rotate(-12deg); opacity: 0; } to { transform: none; opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .ganada { animation: none; } }
    @media (max-width: 680px) {
      .encabezado, .resultado { flex-direction: column; align-items: flex-start; }
      .duo-opciones { grid-template-columns: 1fr; }
    }
  `,
})
export class CursoComponent {
  private readonly api = inject(ApiService);
  private readonly store = inject(CuidaStore);
  private readonly ruta = inject(ActivatedRoute);
  private id = '';

  readonly c = signal<CursoDetalle | null>(null);
  readonly paso = signal(0);
  readonly respuestas = signal<Array<number | null>>([]);
  readonly resultado = signal<ResultadoCurso | null>(null);
  readonly enviando = signal(false);
  readonly error = signal('');
  readonly imagen = imagenInsignia;

  readonly respondidas = computed(() => this.respuestas().filter((r) => r !== null).length);
  readonly preguntaActual = computed(() => this.c()?.preguntas[this.paso()] ?? null);
  readonly progresoPct = computed(() => {
    const total = this.c()?.preguntas.length ?? 0;
    if (!total) return 0;
    return Math.round(((this.paso() + (this.respuestas()[this.paso()] !== null ? 1 : 0)) / total) * 100);
  });

  constructor() {
    // El mismo componente se reutiliza al pasar de un curso a otro: recarga cuando cambia el id.
    this.ruta.paramMap.pipe(takeUntilDestroyed()).subscribe((p) => this.cargar(p.get('id') ?? ''));
  }

  private cargar(id: string) {
    this.id = id;
    this.c.set(null);
    this.paso.set(0);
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
    if (this.resultado()) return;
    this.respuestas.update((r) => r.map((v, k) => (k === i ? j : v)));
  }

  irAPaso(i: number) {
    this.paso.set(i);
  }

  anterior() {
    this.paso.update((p) => Math.max(0, p - 1));
  }

  siguiente() {
    const max = (this.c()?.preguntas.length ?? 1) - 1;
    this.paso.update((p) => Math.min(max, p + 1));
  }

  claseOpcion(i: number, j: number) {
    const d = this.resultado()?.detalle[i];
    if (!d) return this.respuestas()[i] === j ? 'duo-opcion elegida' : 'duo-opcion';
    if (j === d.correctaIndice) return 'duo-opcion correcta';
    return d.elegida === j ? 'duo-opcion incorrecta' : 'duo-opcion';
  }

  enviar() {
    this.enviando.set(true);
    this.api.responderCurso(this.id, this.respuestas()).subscribe({
      next: (r) => {
        this.enviando.set(false);
        this.resultado.set(r);
        this.paso.set(0);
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
    this.paso.set(0);
    this.respuestas.update((r) => r.map(() => null));
  }
}
