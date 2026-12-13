import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { CuidaStore } from '../../core/cuida.store';
import { EstadoDominioModulo, MicroleccionMallaVista, ModuloMallaDetalle, ResultadoModuloMalla } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

const ETIQUETA_DOMINIO: Record<EstadoDominioModulo, string> = {
  por_iniciar: 'Por iniciar',
  visto: 'Visto',
  practicado: 'Practicado',
  demostrado: 'Dominio demostrado',
};

/** Vista de contenidos de un módulo de la Malla Curricular: ficha pedagógica, microlecciones y reto evaluativo. */
@Component({
  selector: 'pc-modulo-malla',
  imports: [RouterLink, IconoComponent],
  template: `
    <nav class="miga-modulo pequeno" aria-label="Ruta de navegación">
      <a routerLink="/ruta">Mi ruta</a>
      <span aria-hidden="true">/</span>
      <a routerLink="/ruta/aprendizaje">Etapa 2 · Modalidades y malla</a>
      @if (m(); as m) {
        <span aria-hidden="true">/</span>
        <span class="actual">Módulo {{ m.numero }}</span>
      }
    </nav>

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    @if (m(); as m) {
      <!-- Cabecera del módulo curricular -->
      <section class="tarjeta cabecera-pagina mod-cabecera" [attr.data-dim]="m.dimension">
        <div class="mod-cab-info">
          <div class="fila" style="gap: 0.45rem; flex-wrap: wrap; margin-bottom: 0.45rem;">
            <span class="chip" [class.azul]="m.dimension === 'tecnicas'" [class.rojo]="m.dimension === 'socioemocionales'" [class.verde]="m.dimension === 'estrategicas'">
              Dimensión {{ nombreDim(m.dimension) }}
            </span>
            <span class="chip">{{ m.minutos }} min · {{ m.formato }}</span>
            <span class="chip amarillo"><pc-icono nombre="medalla" [tam]="13" /> Insignia «{{ m.insignia }}»</span>
          </div>
          <h1>{{ m.titulo }}</h1>
          <p>{{ m.proposito }}</p>
        </div>

        <div class="mod-avance-caja">
          <div class="fila entre mini">
            <span class="negrita">{{ etiquetaDominio(m.estadoDominio) }}</span>
            <strong>{{ m.avance }}%</strong>
          </div>
          <div class="barra gruesa" [class.verde]="m.avance >= 100" [class.azul]="m.avance < 100">
            <span [style.width.%]="m.avance"></span>
          </div>
          <p class="mini suave" style="margin: 0.35rem 0 0;">
            {{ m.microleccionesCompletadas }} de {{ m.totalMicrolecciones }} microlecciones ·
            {{ m.aprobado ? 'Evaluación aprobada (' + m.mejorPuntaje + '%)' : 'Evaluación pendiente (mín. 80%)' }}
          </p>
        </div>
      </section>

      <!-- Ficha pedagógica de la malla curricular -->
      <div class="rejilla-3 ficha-pedagogica">
        <article class="tarjeta ficha-item">
          <div class="fila" style="gap: 0.5rem;">
            <span class="ficha-ico azul"><pc-icono nombre="diana" [tam]="17" /></span>
            <h3>Microexperiencia práctica</h3>
          </div>
          <p class="pequeno negrita" style="margin: 0.35rem 0 0.2rem;">{{ m.microexperiencia.titulo }}</p>
          <p class="pequeno suave">{{ m.microexperiencia.descripcion }}</p>
        </article>

        <article class="tarjeta ficha-item">
          <div class="fila" style="gap: 0.5rem;">
            <span class="ficha-ico verde"><pc-icono nombre="sello" [tam]="17" /></span>
            <h3>Evidencia y gamificación</h3>
          </div>
          <p class="pequeno"><strong>Evidencia:</strong> {{ m.microexperiencia.evidencia }}</p>
          <p class="mini suave">{{ m.gamificacion }}</p>
        </article>

        <article class="tarjeta ficha-item">
          <div class="fila" style="gap: 0.5rem;">
            <span class="ficha-ico amarillo"><pc-icono nombre="libro" [tam]="17" /></span>
            <h3>Base y validación</h3>
          </div>
          <p class="pequeno"><strong>Fuente:</strong> {{ m.fuente }}</p>
          <p class="mini suave">{{ m.validacionRequerida }}</p>
        </article>
      </div>

      <!-- Secuencia interactiva de microlecciones -->
      <section class="tarjeta seccion-unidades">
        <div class="fila entre unidades-cab">
          <h2><pc-icono nombre="libro" [tam]="20" /> Secuencia de microlecciones ({{ m.microleccionesCompletadas }}/{{ m.totalMicrolecciones }})</h2>
          <span class="mini suave">{{ m.duracionOrientativa }}</span>
        </div>

        <div class="unidades-layout">
          <aside class="unidades-menu" role="tablist" aria-label="Unidades del módulo">
            @for (u of m.microlecciones; track u.id; let idx = $index) {
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="unidadActiva() === idx"
                [class.activa]="unidadActiva() === idx"
                [class.hecha]="u.completada"
                (click)="unidadActiva.set(idx)"
              >
                <span class="u-estado">
                  @if (u.completada) {
                    <pc-icono nombre="check" [tam]="14" />
                  } @else {
                    {{ idx + 1 }}
                  }
                </span>
                <span class="u-texto">
                  <span class="u-titulo">{{ u.titulo }}</span>
                  <span class="mini suave">{{ u.minutos }} min</span>
                </span>
              </button>
            }
          </aside>

          @if (unidadActual(); as u) {
            <article class="unidad-visor" aria-live="polite">
              <div class="fila entre">
                <span class="chip azul">Unidad {{ unidadActiva() + 1 }} de {{ m.microlecciones.length }} · {{ u.minutos }} min</span>
                @if (u.completada) {
                  <span class="chip verde"><pc-icono nombre="checkCirculo" [tam]="14" /> Microlección estudiada</span>
                }
              </div>

              <h3>{{ u.titulo }}</h3>
              <p class="objetivo-caja"><strong>Objetivo puntual:</strong> {{ u.objetivo }}</p>

              <ul class="puntos-contenido">
                @for (parrafo of u.contenido; track $index) {
                  <li>{{ parrafo }}</li>
                }
              </ul>

              <div class="actividad-caja">
                <div>
                  <span class="mini negrita etiqueta-act"><pc-icono nombre="rayo" [tam]="14" /> Actividad / reto de la unidad</span>
                  <p class="pequeno">{{ u.actividad }}</p>
                </div>
                <div class="evidencia-tag mini">
                  <strong>Evidencia esperada:</strong> {{ u.evidencia }}
                </div>
              </div>

              <div class="fila entre unidad-pie">
                <button type="button" class="secundario" [disabled]="unidadActiva() === 0" (click)="irUnidad(unidadActiva() - 1)">
                  ← Unidad anterior
                </button>

                <button
                  type="button"
                  class="rojo"
                  [disabled]="guardandoUnidad()"
                  (click)="marcarYSiguiente(u)"
                >
                  <pc-icono [nombre]="u.completada ? 'derecha' : 'check'" [tam]="16" />
                  {{
                    guardandoUnidad()
                      ? 'Guardando avance…'
                      : u.completada
                        ? unidadActiva() < m.microlecciones.length - 1 ? 'Siguiente microlección' : 'Ir al reto integrador'
                        : 'Completar microlección y avanzar'
                  }}
                </button>
              </div>
            </article>
          }
        </div>
      </section>

      <!-- Sesiones sincrónicas vinculadas -->
      @if (m.sesionesRelacionadas.length) {
        <section class="tarjeta sesiones-rel">
          <div class="fila entre" style="flex-wrap: wrap; gap: 0.75rem;">
            <div>
              <h2><pc-icono nombre="video" [tam]="19" /> Espacio sincrónico complementario en vivo</h2>
              <p class="pequeno suave" style="margin: 0.2rem 0 0;">Refuerza este módulo en grupo con facilitación experta.</p>
            </div>
            <div class="fila" style="flex-wrap: wrap; gap: 0.65rem;">
              @for (s of m.sesionesRelacionadas; track s.id) {
                <div class="sesion-pill">
                  <div>
                    <strong class="pequeno">{{ s.titulo }}</strong>
                    <span class="mini suave" style="display: block;">{{ s.horario }} · {{ s.espacio }} ({{ s.minutos }} min)</span>
                  </div>
                  <button
                    type="button"
                    [class]="s.inscrito ? 'secundario' : 'rojo'"
                    style="min-height: 34px; font-size: 0.82rem;"
                    (click)="alternarSesion(s.id, s.inscrito)"
                  >
                    {{ s.inscrito ? 'Cupo inscrito ✓' : s.accionTexto }}
                  </button>
                </div>
              }
            </div>
          </div>
        </section>
      }

      <!-- Resultado de evaluación curricular -->
      @if (resultado(); as r) {
        <section class="tarjeta resultado-malla" [class.aprobado]="r.aprobado" role="status" aria-live="polite">
          <span class="insignia-sello" [class.ganada]="r.aprobado">
            <pc-icono [nombre]="r.aprobado ? 'medalla' : 'alerta'" [tam]="28" />
          </span>
          <div style="flex: 1;">
            <h2>
              {{ r.aprobado ? (r.insigniaNueva ? '¡Dominio demostrado! Ganaste la insignia «' + r.insignia + '»' : '¡Dominio confirmado en «' + r.insignia + '»!') : 'Revisa la retroalimentación y vuelve a intentarlo' }}
            </h2>
            <p class="pequeno" style="margin: 0.25rem 0 0.65rem;">
              Obtuviste {{ r.aciertos }} de {{ r.total }} respuestas fundamentadas ({{ r.porcentaje }}%).
              {{ r.aprobado ? 'Tu progreso en el módulo quedó actualizado en la ruta por modalidad.' : 'Se requiere 80% (4 de 5). Recuerda: el reintento es formativo y sin penalización.' }}
            </p>
            <div class="fila">
              <a class="boton" routerLink="/ruta/aprendizaje">Volver a modalidades y malla</a>
              @if (!r.aprobado) {
                <button type="button" class="rojo" (click)="reiniciarQuiz()">Intentar de nuevo</button>
              }
            </div>
          </div>
        </section>
      }

      <!-- Evaluación aplicada progresiva (1 pregunta a la vez) -->
      @if (preguntaActual(); as p) {
        <section class="tarjeta quiz-progresivo" id="reto-evaluacion" aria-live="polite">
          <div class="fila entre quiz-cabecera">
            <div>
              <h2><pc-icono nombre="portapapeles" [tam]="20" /> {{ resultado() ? 'Retroalimentación explicativa paso a paso' : 'Reto integrador y evaluación aplicada' }}</h2>
              <p class="mini suave" style="margin: 0.2rem 0 0;">{{ m.evaluacionSugerida }}</p>
            </div>
            <span class="mono">Pregunta {{ paso() + 1 }} de {{ m.preguntas.length }}</span>
          </div>

          <div class="duo-progreso">
            <div class="barra gruesa verde"><span [style.width.%]="progresoQuizPct()"></span></div>
            <div class="duo-pasos" role="tablist" aria-label="Preguntas del reto">
              @for (item of m.preguntas; track $index; let i = $index) {
                <button
                  type="button"
                  class="duo-punto"
                  [class.actual]="paso() === i"
                  [class.respondido]="!resultado() && respuestas()[i] !== null"
                  [class.bien]="resultado()?.detalle?.[i]?.correcta === true"
                  [class.mal]="resultado()?.detalle?.[i]?.correcta === false"
                  (click)="paso.set(i)"
                >
                  {{ i + 1 }}
                </button>
              }
            </div>
          </div>

          <h3 class="duo-enunciado">{{ p.pregunta }}</h3>

          <div class="duo-opciones" role="radiogroup" [attr.aria-label]="p.pregunta">
            @for (op of p.opciones; track $index; let j = $index) {
              <button
                type="button"
                [class]="claseOpcion(paso(), j)"
                [attr.aria-pressed]="respuestas()[paso()] === j"
                [disabled]="!!resultado()"
                (click)="elegirOpcion(paso(), j)"
              >
                <span class="duo-letra">{{ 'ABCD'[j] }}</span>
                <span class="duo-texto">{{ op }}</span>
              </button>
            }
          </div>

          @if (resultado()?.detalle?.[paso()]; as det) {
            <div class="explicacion" [class.bien]="det.correcta">
              <pc-icono [nombre]="det.correcta ? 'checkCirculo' : 'alerta'" [tam]="18" />
              <div>
                <strong>{{ det.correcta ? 'Criterio acertado:' : 'Retroalimentación formativa:' }}</strong>
                {{ det.explicacion }}
              </div>
            </div>
          }

          <div class="fila entre duo-pie">
            <button type="button" class="secundario" [disabled]="paso() === 0" (click)="paso.set(paso() - 1)">
              Anterior
            </button>

            @if (!resultado()) {
              @if (paso() < m.preguntas.length - 1) {
                <button type="button" class="rojo" [disabled]="respuestas()[paso()] === null" (click)="paso.set(paso() + 1)">
                  Continuar <pc-icono nombre="derecha" [tam]="16" />
                </button>
              } @else {
                <button
                  type="button"
                  class="rojo"
                  [disabled]="respondidas() < m.preguntas.length || enviandoQuiz()"
                  (click)="enviarEvaluacion()"
                >
                  <pc-icono nombre="check" [tam]="16" />
                  {{ enviandoQuiz() ? 'Validando respuestas…' : 'Validar dominio del módulo' }}
                </button>
              }
            } @else {
              <div class="fila">
                @if (paso() < m.preguntas.length - 1) {
                  <button type="button" (click)="paso.set(paso() + 1)">
                    Siguiente explicación <pc-icono nombre="derecha" [tam]="16" />
                  </button>
                } @else {
                  <button type="button" class="rojo" (click)="reiniciarQuiz()">Reintentar evaluación</button>
                }
              </div>
            }
          </div>
        </section>
      }
    } @else if (!error()) {
      <p class="suave">Cargando contenidos del módulo curricular…</p>
    }
  `,
  styles: `
    .miga-modulo {
      display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap;
      margin-bottom: 0.85rem; color: var(--color-texto-suave);
    }
    .miga-modulo a { color: var(--color-primario); font-weight: 600; text-decoration: none; }
    .miga-modulo a:hover { text-decoration: underline; }
    .miga-modulo .actual { color: var(--color-rojo); font-weight: 700; }

    .mod-cabecera { align-items: center; gap: 1.5rem; }
    .mod-cab-info { flex: 1; min-width: 260px; }
    .mod-avance-caja {
      min-width: 250px; max-width: 310px; width: 100%;
      padding: 0.9rem 1.05rem; border-radius: 14px;
      background: var(--color-superficie-alt); border: 1px solid var(--color-borde);
    }

    .ficha-pedagogica { margin-bottom: var(--espacio); }
    .ficha-item { margin: 0; display: flex; flex-direction: column; gap: 0.35rem; }
    .ficha-item h3 { margin: 0; font-size: 0.98rem; color: var(--color-primario); }
    .ficha-item p { margin: 0; }
    .ficha-ico {
      width: 32px; height: 32px; border-radius: 9px;
      display: grid; place-items: center; flex-shrink: 0;
    }
    .ficha-ico.azul { background: var(--fondo-azul); color: var(--color-azul); }
    .ficha-ico.verde { background: var(--fondo-verde); color: var(--color-verde); }
    .ficha-ico.amarillo { background: var(--fondo-amarillo); color: var(--texto-amarillo); }

    h2 { display: flex; align-items: center; gap: 0.5rem; margin: 0; font-size: 1.18rem; }
    .unidades-cab { margin-bottom: 1rem; flex-wrap: wrap; gap: 0.5rem; }

    .unidades-layout {
      display: grid;
      grid-template-columns: 280px minmax(0, 1fr);
      gap: 1.15rem;
      align-items: start;
    }
    .unidades-menu {
      display: flex; flex-direction: column; gap: 0.45rem;
    }
    .unidades-menu button {
      width: 100%; justify-content: flex-start; align-items: center; gap: 0.7rem;
      padding: 0.65rem 0.8rem; border-radius: 12px; text-align: left;
      background: var(--color-superficie-alt); color: var(--color-texto);
      border: 1.5px solid var(--color-borde); font-weight: 500;
    }
    .unidades-menu button:hover { border-color: var(--color-azul); }
    .unidades-menu button.activa {
      background: var(--fondo-azul); border-color: var(--color-azul);
    }
    .u-estado {
      width: 26px; height: 26px; border-radius: 50%; flex-shrink: 0;
      display: grid; place-items: center; font-size: 0.78rem; font-weight: 800;
      background: var(--color-superficie); border: 1px solid var(--color-borde);
      color: var(--color-texto-suave);
    }
    .unidades-menu button.activa .u-estado {
      background: var(--color-azul); border-color: var(--color-azul); color: #fff;
    }
    .unidades-menu button.hecha .u-estado {
      background: var(--color-verde); border-color: var(--color-verde); color: #fff;
    }
    .u-texto { display: flex; flex-direction: column; min-width: 0; }
    .u-titulo { font-size: 0.86rem; font-weight: 700; line-height: 1.25; color: var(--color-primario); }

    .unidad-visor {
      padding: 1.15rem 1.25rem; border-radius: 14px;
      background: var(--color-superficie-alt); border: 1px solid var(--color-borde);
      display: flex; flex-direction: column; gap: 0.85rem;
    }
    .unidad-visor h3 { margin: 0.1rem 0 0; font-size: 1.15rem; color: var(--color-primario); }
    .objetivo-caja {
      margin: 0; padding: 0.7rem 0.9rem; border-radius: 10px;
      background: var(--fondo-azul); border: 1px solid var(--borde-azul);
      font-size: 0.9rem;
    }
    .puntos-contenido {
      margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.55rem;
      line-height: 1.5;
    }
    .actividad-caja {
      padding: 0.85rem 1rem; border-radius: 12px;
      background: var(--fondo-amarillo); border: 1px solid var(--borde-amarillo);
      display: flex; flex-direction: column; gap: 0.45rem;
    }
    .actividad-caja p { margin: 0.25rem 0 0; }
    .etiqueta-act {
      display: inline-flex; align-items: center; gap: 0.35rem; color: var(--texto-amarillo);
    }
    .evidencia-tag {
      padding-top: 0.4rem; border-top: 1px dashed var(--borde-amarillo);
    }
    .unidad-pie { padding-top: 0.5rem; border-top: 1px solid var(--color-borde); flex-wrap: wrap; gap: 0.6rem; }

    .sesion-pill {
      display: flex; align-items: center; gap: 0.85rem; flex-wrap: wrap;
      padding: 0.65rem 0.9rem; border-radius: 12px;
      background: var(--color-superficie-alt); border: 1px solid var(--color-borde);
    }

    .resultado-malla {
      display: flex; align-items: center; gap: 1.1rem; flex-wrap: wrap;
      background: var(--fondo-amarillo); border-color: var(--borde-amarillo);
    }
    .resultado-malla.aprobado {
      background: var(--fondo-verde); border-color: var(--borde-verde);
    }
    .insignia-sello {
      width: 56px; height: 56px; border-radius: 16px;
      display: grid; place-items: center; flex-shrink: 0;
      background: var(--color-superficie); color: var(--texto-amarillo);
      border: 1.5px solid var(--borde-amarillo);
    }
    .insignia-sello.ganada {
      color: var(--color-verde); border-color: var(--color-verde);
    }

    /* Evaluación progresiva */
    .quiz-cabecera { margin-bottom: 0.85rem; flex-wrap: wrap; gap: 0.5rem; }
    .duo-progreso { display: flex; flex-direction: column; gap: 0.6rem; margin-bottom: 1.15rem; }
    .duo-pasos { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .duo-punto {
      min-height: 32px; width: 32px; padding: 0; border-radius: 50%;
      background: var(--color-superficie-alt); color: var(--color-texto-suave);
      border: 1.5px solid var(--color-borde); font-size: 0.82rem; font-weight: 700;
    }
    .duo-punto.respondido { background: var(--fondo-azul); border-color: var(--borde-azul); color: var(--color-azul); }
    .duo-punto.actual { background: var(--color-rojo-vivo); border-color: var(--color-rojo-vivo); color: #fff; }
    .duo-punto.bien { background: var(--fondo-verde); border-color: var(--color-verde); color: var(--color-verde); }
    .duo-punto.mal { background: var(--fondo-rojo); border-color: var(--color-rojo); color: var(--color-rojo); }

    .duo-enunciado { font-size: 1.08rem; color: var(--color-primario); margin: 0 0 0.95rem; line-height: 1.4; }
    .duo-opciones { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; margin-bottom: 1rem; }
    .duo-opcion {
      display: flex; align-items: center; justify-content: flex-start; gap: 0.75rem;
      width: 100%; min-height: 58px; padding: 0.75rem 0.95rem; text-align: left;
      border-radius: 12px; background: var(--color-superficie); color: var(--color-texto);
      border: 1.5px solid var(--color-borde); font-weight: 400; line-height: 1.35;
    }
    .duo-opcion:hover:not(:disabled) { background: var(--color-superficie-alt); border-color: var(--color-azul); }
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
    .duo-texto { flex: 1; font-size: 0.9rem; }

    .explicacion {
      display: flex; align-items: flex-start; gap: 0.6rem;
      padding: 0.8rem 1rem; border-radius: 10px;
      background: var(--fondo-rojo); border: 1px solid var(--borde-rojo);
      font-size: 0.9rem; margin-bottom: 0.75rem;
    }
    .explicacion.bien { background: var(--fondo-verde); border-color: var(--borde-verde); }
    .duo-pie { border-top: 1px solid var(--color-borde); padding-top: 0.95rem; }

    @media (max-width: 820px) {
      .unidades-layout { grid-template-columns: 1fr; }
      .duo-opciones { grid-template-columns: 1fr; }
    }
  `,
})
export class ModuloMallaComponent {
  private readonly api = inject(ApiService);
  private readonly store = inject(CuidaStore);
  private readonly route = inject(ActivatedRoute);
  private id = '';

  readonly m = signal<ModuloMallaDetalle | null>(null);
  readonly unidadActiva = signal(0);
  readonly guardandoUnidad = signal(false);

  readonly paso = signal(0);
  readonly respuestas = signal<Array<number | null>>([]);
  readonly resultado = signal<ResultadoModuloMalla | null>(null);
  readonly enviandoQuiz = signal(false);
  readonly error = signal('');

  readonly unidadActual = computed<MicroleccionMallaVista | null>(() => {
    const mod = this.m();
    return mod?.microlecciones[this.unidadActiva()] ?? null;
  });

  readonly preguntaActual = computed(() => this.m()?.preguntas[this.paso()] ?? null);
  readonly respondidas = computed(() => this.respuestas().filter((r) => r !== null).length);
  readonly progresoQuizPct = computed(() => {
    const total = this.m()?.preguntas.length ?? 0;
    if (!total) return 0;
    return Math.round(((this.paso() + (this.respuestas()[this.paso()] !== null ? 1 : 0)) / total) * 100);
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((p) => this.cargar(p.get('id') ?? ''));
  }

  private cargar(id: string) {
    this.id = id;
    this.m.set(null);
    this.unidadActiva.set(0);
    this.paso.set(0);
    this.resultado.set(null);
    this.error.set('');

    this.api.moduloMalla(id).subscribe({
      next: (mod) => {
        this.m.set(mod);
        const primeraPendiente = mod.microlecciones.findIndex((u) => !u.completada);
        this.unidadActiva.set(primeraPendiente >= 0 ? primeraPendiente : 0);
        this.respuestas.set(mod.preguntas.map(() => null));
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  etiquetaDominio(e: EstadoDominioModulo): string {
    return ETIQUETA_DOMINIO[e] ?? 'Por iniciar';
  }

  nombreDim(d: string): string {
    if (d === 'tecnicas') return 'Técnica';
    if (d === 'socioemocionales') return 'Socioemocional';
    return 'Estratégica';
  }

  irUnidad(idx: number) {
    const total = this.m()?.microlecciones.length ?? 0;
    if (idx >= 0 && idx < total) this.unidadActiva.set(idx);
  }

  marcarYSiguiente(u: MicroleccionMallaVista) {
    const mod = this.m();
    if (!mod) return;

    const avanzarSiguiente = () => {
      if (this.unidadActiva() < mod.microlecciones.length - 1) {
        this.unidadActiva.update((i) => i + 1);
      } else {
        document.getElementById('reto-evaluacion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    if (u.completada) {
      avanzarSiguiente();
      return;
    }

    this.guardandoUnidad.set(true);
    this.api.completarMicroleccionMalla(mod.id, u.id).subscribe({
      next: (res) => {
        this.guardandoUnidad.set(false);
        this.m.update((actual) =>
          actual
            ? {
                ...actual,
                avance: res.avance,
                estadoDominio: res.estadoDominio,
                microleccionesCompletadas: res.microleccionesCompletadas,
                microlecciones: actual.microlecciones.map((item) =>
                  item.id === u.id ? { ...item, completada: true } : item,
                ),
              }
            : actual,
        );
        this.store.cargar();
        avanzarSiguiente();
      },
      error: (e) => {
        this.guardandoUnidad.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  alternarSesion(sesionId: string, inscritoActual: boolean) {
    this.api.inscribirSesionMalla(sesionId, inscritoActual).subscribe({
      next: (r) => {
        this.m.update((actual) =>
          actual
            ? {
                ...actual,
                sesionesRelacionadas: actual.sesionesRelacionadas.map((s) =>
                  s.id === sesionId ? { ...s, inscrito: r.inscrito } : s,
                ),
              }
            : actual,
        );
        this.store.cargar();
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  elegirOpcion(i: number, j: number) {
    if (this.resultado()) return;
    this.respuestas.update((arr) => arr.map((v, k) => (k === i ? j : v)));
  }

  claseOpcion(i: number, j: number): string {
    const det = this.resultado()?.detalle[i];
    if (!det) return this.respuestas()[i] === j ? 'duo-opcion elegida' : 'duo-opcion';
    if (j === det.correctaIndice) return 'duo-opcion correcta';
    return det.elegida === j ? 'duo-opcion incorrecta' : 'duo-opcion';
  }

  enviarEvaluacion() {
    this.enviandoQuiz.set(true);
    this.api.evaluarModuloMalla(this.id, this.respuestas()).subscribe({
      next: (r) => {
        this.enviandoQuiz.set(false);
        this.resultado.set(r);
        this.paso.set(0);
        this.m.update((actual) =>
          actual
            ? {
                ...actual,
                avance: r.avance,
                estadoDominio: r.estadoDominio,
                aprobado: actual.aprobado || r.aprobado,
                mejorPuntaje: Math.max(actual.mejorPuntaje ?? 0, r.porcentaje),
              }
            : actual,
        );
        this.store.cargar();
      },
      error: (e) => {
        this.enviandoQuiz.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  reiniciarQuiz() {
    this.resultado.set(null);
    this.paso.set(0);
    this.respuestas.update((arr) => arr.map(() => null));
  }
}
