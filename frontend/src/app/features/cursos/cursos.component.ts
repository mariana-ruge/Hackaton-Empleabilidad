import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { CursoResumen, imagenInsignia } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

/** Cursos de formación y protocolo: cada uno otorga una insignia al aprobar su test. */
@Component({
  selector: 'pc-cursos',
  imports: [RouterLink, IconoComponent],
  template: `
    <section class="tarjeta cabecera-pagina">
      <div>
        <h1>Insignias de formación y protocolo</h1>
        <p>Toma cada curso corto, responde el test y gana su insignia. Necesitas 4 de 5 respuestas correctas; puedes repetirlo las veces que quieras.</p>
      </div>
      <div class="contador">
        <p class="cifra">{{ obtenidas() }} / {{ cursos().length || 12 }}</p>
        <p class="mini suave">insignias obtenidas</p>
        <div class="barra amarillo"><span [style.width.%]="cursos().length ? (obtenidas() / cursos().length) * 100 : 0"></span></div>
      </div>
    </section>

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    @for (g of grupos(); track g.nombre) {
      <h2 class="titulo-grupo">{{ g.nombre }}</h2>
      <div class="cursos">
        @for (c of g.cursos; track c.id) {
          <a class="tarjeta curso" [routerLink]="['/cursos', c.id]" [style.--color]="c.color">
            <img [src]="imagen(c.id)" [alt]="'Insignia ' + c.nombre" [class.bloqueada]="!c.aprobado" width="150" height="140" loading="lazy" />
            <span class="nombre">{{ c.nombre }}</span>
            <span class="pequeno suave">{{ c.descripcion }}</span>
            <span class="pie">
              @if (c.aprobado) {
                <span class="chip verde"><pc-icono nombre="checkCirculo" [tam]="14" /> Obtenida · {{ c.mejor }}%</span>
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
  `,
  styles: `
    .contador { min-width: 180px; text-align: right; }
    .contador p { margin: 0; }
    .contador .barra { margin-top: 0.5rem; }
    .titulo-grupo { margin: 1.5rem 0 0.85rem; }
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
  readonly grupos = computed(() => {
    const mapa = new Map<string, CursoResumen[]>();
    for (const c of this.cursos()) mapa.set(c.grupo, [...(mapa.get(c.grupo) ?? []), c]);
    return [...mapa.entries()].map(([nombre, cursos]) => ({ nombre: nombre === 'Ciudad' ? 'Conocer la ciudad que servimos' : 'Enfoque diferencial', cursos }));
  });

  constructor() {
    this.api.cursos().subscribe({ next: (c) => this.cursos.set(c), error: (e) => this.error.set(mensajeError(e)) });
  }
}
