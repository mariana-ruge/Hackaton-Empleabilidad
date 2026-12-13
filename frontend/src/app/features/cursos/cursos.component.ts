import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { AVANZAR_INSIGNIA, CursoResumen, imagenInsignia, Insignia } from '../../core/models';
import { CuidaStore } from '../../core/cuida.store';
import { IconoComponent } from '../../shared/ui/icono.component';

/** Cursos (se aprueban con su test) e insignias (se ganan practicando): dos cosas distintas en la misma página. */
@Component({
  selector: 'pc-cursos',
  imports: [RouterLink, IconoComponent],
  template: `
    <section class="tarjeta cabecera-pagina">
      <div>
        <h1>Cursos e insignias</h1>
        <p><strong>Cursos:</strong> lecciones cortas que apruebas con un test de 5 preguntas (4 correctas; puedes repetirlo). <strong>Insignias:</strong> se ganan con tu práctica en el Simulador IA y los retos diarios.</p>
      </div>
      <div class="contadores">
        <button type="button" class="contador" (click)="irA('seccion-cursos')">
          <p class="cifra">{{ obtenidas() }} / {{ cursos().length || 12 }}</p>
          <p class="mini suave">cursos aprobados</p>
          <div class="barra azul"><span [style.width.%]="cursos().length ? (obtenidas() / cursos().length) * 100 : 0"></span></div>
        </button>
        <button type="button" class="contador" (click)="irA('seccion-insignias')">
          <p class="cifra">{{ practicaObtenidas() }} / {{ practica().length || 6 }}</p>
          <p class="mini suave">insignias ganadas</p>
          <div class="barra amarillo"><span [style.width.%]="practica().length ? (practicaObtenidas() / practica().length) * 100 : 0"></span></div>
        </button>
      </div>
    </section>

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    <section class="banner-malla">
      <div class="fila" style="gap: 0.85rem;">
        <span class="icono-malla"><pc-icono nombre="ruta" [tam]="22" /></span>
        <div>
          <p class="negrita" style="margin: 0;">Etapa 2 · Ruta de aprendizaje por modalidad y Malla Curricular (6 módulos)</p>
          <p class="pequeno suave" style="margin: 0.15rem 0 0;">Explora las sesiones sincrónicas en vivo y los módulos asincrónicos en Habilidades Técnicas, Socioemocionales y Estratégicas.</p>
        </div>
      </div>
      <a class="boton rojo" routerLink="/ruta/aprendizaje">
        Abrir modalidades y malla <pc-icono nombre="derecha" [tam]="16" />
      </a>
    </section>

    <h2 class="titulo-bloque" id="seccion-cursos">Cursos</h2>
    @for (g of grupos(); track g.nombre) {
      <h3 class="titulo-grupo">{{ g.nombre }}</h3>
      <div class="cursos">
        @for (c of g.cursos; track c.id) {
          <a class="tarjeta curso" [routerLink]="['/cursos', c.id]" [style.--color]="c.color">
            <img [src]="imagen(c.id)" [alt]="'Emblema del curso ' + c.nombre" [class.bloqueada]="!c.aprobado" width="150" height="140" loading="lazy" />
            <span class="nombre">{{ c.nombre }}</span>
            <span class="pequeno suave">{{ c.descripcion }}</span>
            <span class="pie">
              @if (c.aprobado) {
                <span class="chip verde"><pc-icono nombre="checkCirculo" [tam]="14" /> Aprobado · {{ c.mejor }}%</span>
              } @else if (c.intentos) {
                <span class="chip amarillo">Mejor intento {{ c.mejor }}%</span>
              } @else {
                <span class="chip">{{ c.minutos }} min · {{ c.preguntas }} preguntas</span>
              }
              <pc-icono nombre="derecha" [tam]="18" />
            </span>
          </a>
        }
      </div>
    } @empty {
      @if (!error()) { <p class="suave">Cargando cursos…</p> }
    }

    @if (practica().length) {
      <h2 class="titulo-bloque" id="seccion-insignias">Insignias</h2>
      <p class="pequeno suave sub-grupo">No dependen de los cursos: se ganan con el Simulador IA y los retos diarios.</p>
      <div class="cursos">
        @for (i of practica(); track i.id) {
          <a class="tarjeta curso" [routerLink]="avanzar(i).ruta" [queryParams]="avanzar(i).query" [class.aspiracional]="i.aspiracional">
            <img [src]="'/insignias/logro-' + i.id + '.png'" [alt]="'Insignia ' + i.nombre" [class.bloqueada]="!i.obtenida && !i.aspiracional" width="150" height="140" loading="lazy" />
            <span class="nombre">{{ i.nombre }}</span>
            <span class="pequeno suave">{{ i.descripcion }}</span>
            <span class="pie">
              @if (i.obtenida) {
                <span class="chip verde"><pc-icono nombre="checkCirculo" [tam]="14" /> Ganada · {{ i.nivel }}</span>
              } @else if (i.aspiracional) {
                <span class="chip amarillo">Meta final · {{ i.avance }}%</span>
              } @else {
                <span class="chip amarillo">{{ i.avance }} / {{ i.meta }} · {{ avanzar(i).texto }}</span>
              }
              <pc-icono nombre="derecha" [tam]="18" />
            </span>
          </a>
        }
      </div>
    }
  `,
  styles: `
    .contadores { display: flex; gap: 0.75rem; flex-wrap: wrap; }
    .banner-malla {
      display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap;
      padding: 1rem 1.25rem; margin-bottom: 0.5rem; border-radius: var(--radio);
      background: var(--fondo-azul); border: 1px solid var(--borde-azul);
    }
    .icono-malla {
      width: 42px; height: 42px; border-radius: 12px; flex-shrink: 0;
      background: var(--color-boton-primario); color: #fff; display: grid; place-items: center;
    }
    .contador { min-width: 160px; text-align: left; margin: 0; padding: 0.75rem 1rem; border: 1px solid var(--color-borde); border-radius: 12px; background: var(--color-superficie-alt); color: inherit; font: inherit; cursor: pointer; }
    .contador:hover { border-color: var(--color-azul); }
    .contador p { margin: 0; }
    .contador .barra { margin-top: 0.5rem; }
    .titulo-bloque { margin: 2rem 0 0.25rem; font-size: 1.5rem; scroll-margin-top: 96px; }
    h3.titulo-grupo { font-size: 1.1rem; color: var(--color-texto-suave); }
    .titulo-grupo { margin: 1.5rem 0 0.85rem; }
    .sub-grupo { margin: -0.5rem 0 0.85rem; }
    .curso.aspiracional { background: linear-gradient(180deg, var(--fondo-amarillo), var(--color-superficie)); }
    .cursos { display: grid; gap: var(--espacio); grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr)); }
    .curso { margin: 0; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 0.5rem; text-decoration: none; color: inherit; border-top: 4px solid var(--color, var(--color-borde)); }
    .curso:hover { border-color: var(--color); border-top-width: 4px; }
    .curso img { width: 150px; height: 140px; object-fit: contain; transition: filter 0.2s; }
    .curso img.bloqueada { filter: grayscale(0.85) opacity(0.55); }
    .curso:hover img.bloqueada { filter: grayscale(0.3) opacity(0.85); }
    .nombre { font-weight: 700; color: var(--color-primario); font-size: 1.02rem; }
    .pie { margin-top: auto; width: 100%; display: flex; justify-content: space-between; align-items: center; padding-top: 0.6rem; border-top: 1px solid var(--color-borde); color: var(--color-primario); }
    @media (max-width: 640px) { .contador { text-align: left; } }
  `,
})
export class CursosComponent {
  private readonly api = inject(ApiService);
  readonly cursos = signal<CursoResumen[]>([]);
  readonly error = signal('');
  readonly imagen = imagenInsignia;
  readonly obtenidas = computed(() => this.cursos().filter((c) => c.aprobado).length);
  private readonly store = inject(CuidaStore);
  /** Las 6 insignias que se ganan practicando (mismas de Mis logros). */
  readonly practica = computed(() => this.store.resumen()?.logros.insignias ?? []);
  readonly practicaObtenidas = computed(() => this.practica().filter((i) => i.obtenida).length);
  irA(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  avanzar(i: Insignia) {
    return AVANZAR_INSIGNIA[i.id] ?? AVANZAR_INSIGNIA['gran'];
  }
  readonly grupos = computed(() => {
    const mapa = new Map<string, CursoResumen[]>();
    for (const c of this.cursos()) mapa.set(c.grupo, [...(mapa.get(c.grupo) ?? []), c]);
    return [...mapa.entries()].map(([nombre, cursos]) => ({ nombre: nombre === 'Ciudad' ? 'Conocer la ciudad que servimos' : 'Enfoque diferencial', cursos }));
  });

  constructor() {
    this.store.cargar();
    this.api.cursos().subscribe({ next: (c) => this.cursos.set(c), error: (e) => this.error.set(mensajeError(e)) });
  }
}
