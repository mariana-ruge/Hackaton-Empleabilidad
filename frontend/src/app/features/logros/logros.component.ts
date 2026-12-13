import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { CuidaStore } from '../../core/cuida.store';
import { CursoResumen, imagenInsignia, Insignia } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

/** Aspecto de cada insignia (colores de los mockups). */
const ASPECTO: Record<string, { icono: string; fondo: string; trazo: string; barra: string; borde: string }> = {
  corazon: { icono: 'corazon', fondo: '#b81d18', trazo: '#ffd500', barra: 'verde', borde: '#ffd500' },
  faro: { icono: 'faro', fondo: '#12345a', trazo: '#ffd500', barra: 'verde', borde: '#bcd0e6' },
  guardian: { icono: 'escudo', fondo: '#004182', trazo: '#ffd500', barra: 'verde', borde: '#b9dcc9' },
  voz: { icono: 'chat', fondo: 'var(--color-superficie-alt)', trazo: 'var(--color-azul)', barra: '', borde: 'var(--color-borde)' },
  mano: { icono: 'mano', fondo: 'var(--color-superficie-alt)', trazo: 'var(--color-amarillo)', barra: 'amarillo', borde: 'var(--color-borde)' },
  gran: { icono: 'estrella', fondo: 'var(--fondo-amarillo)', trazo: 'var(--color-rojo-vivo)', barra: 'rojo', borde: 'var(--borde-amarillo)' },
};

/** 6. Mis logros y reconocimientos (mockup). */
@Component({
  selector: 'pc-logros',
  imports: [RouterLink, IconoComponent],
  template: `
    @if (store.resumen(); as r) {
      <section class="tarjeta cabecera-pagina columna-cab">
        <div>
          <h1>Mis logros y reconocimientos</h1>
          <p>Tu constancia y compromiso fortalecen la confianza ciudadana en cada atención.</p>
        </div>
        <div class="rejilla-4 resumen">
          <div class="kpi"><p class="rotulo">Insignias obtenidas</p><p class="valor">{{ r.logros.obtenidas + formacion() }}</p></div>
          <div class="kpi amarillo"><p class="rotulo">Racha de aprendizaje</p><p class="valor">{{ r.logros.rachaSemanas }} {{ r.logros.rachaSemanas === 1 ? 'semana' : 'semanas' }}</p></div>
          <div class="kpi rojo"><p class="rotulo">Retos completados</p><p class="valor">{{ r.logros.retosCompletados }}</p></div>
          <div class="kpi verde"><p class="rotulo">Certificaciones</p><p class="valor">{{ r.logros.certificaciones }}</p></div>
        </div>
      </section>

      <div class="fila entre titulo-seccion">
        <div>
          <h2>Insignias de formación y protocolo</h2>
          <p class="pequeno suave">Se ganan aprobando el test de cada curso. Las grises aún están por ganar.</p>
        </div>
        <a class="chip azul" routerLink="/cursos">{{ formacion() }} de {{ cursos().length }} obtenidas · Ver cursos →</a>
      </div>
      <div class="formacion">
        @for (c of cursos(); track c.id) {
          <a class="medalla" [routerLink]="['/cursos', c.id]" [attr.aria-label]="c.nombre + (c.aprobado ? ', obtenida' : ', pendiente')" [title]="c.nombre">
            <img [src]="imagen(c.id)" alt="" [class.bloqueada]="!c.aprobado" width="130" height="122" loading="lazy" />
            <span class="mini" [class.negrita]="c.aprobado">{{ c.aprobado ? 'Obtenida' : 'Por ganar' }}</span>
          </a>
        }
      </div>

      <div class="fila entre titulo-seccion">
        <div>
          <h2>Reconocimientos por práctica</h2>
          <p class="pequeno suave">Distinciones distritales que reconocen tu impacto en la confianza ciudadana.</p>
        </div>
        <span class="chip amarillo"><pc-icono nombre="estrella" [tam]="15" /> {{ r.logros.obtenidas }} obtenidas · {{ granDistincion() ? '1 gran distinción' : 'gran distinción en curso' }}</span>
      </div>

      <div class="insignias">
        @for (i of r.logros.insignias; track i.id) {
          <article class="tarjeta insignia" [class.obtenida]="i.obtenida" [class.aspiracional]="i.aspiracional" [style.border-color]="aspecto(i).borde">
            <img class="medallon" [class.bloqueada]="!i.obtenida && !i.aspiracional" [src]="'/insignias/logro-' + (ASPECTO_IDS.has(i.id) ? i.id : 'gran') + '.png'" alt="" width="150" height="150" loading="lazy" />
            <span class="chip nivel" [class.oscuro]="i.obtenida && !i.aspiracional" [class.rojo-solido]="i.aspiracional">{{ i.obtenida || i.aspiracional ? i.nivel : 'En curso' }}</span>
            <h3>{{ i.nombre }}</h3>
            <p class="pequeno suave">{{ i.descripcion }}</p>
            <div class="avance">
              <div class="fila entre mini">
                <span [class.verde-txt]="i.obtenida" [class.rojo-txt]="i.aspiracional">{{ i.aspiracional ? 'Meta aspiracional' : i.obtenida ? 'Desbloqueada' : 'Progreso' }}</span>
                <strong>{{ i.unidad === '%' ? i.avance + '%' : i.avance + ' / ' + i.meta + (i.unidad ? ' ' + i.unidad : '') }}</strong>
              </div>
              <div class="barra gruesa" [class]="'barra gruesa ' + (i.obtenida ? 'verde' : aspecto(i).barra)"><span [style.width.%]="(i.avance / i.meta) * 100"></span></div>
            </div>
          </article>
        }
      </div>

      <section class="tarjeta">
        <div class="tarjeta-titulo"><h2>Habilidades dominadas</h2><a class="pequeno negrita" routerLink="/perfil">Ver certificaciones en Mi perfil →</a></div>
        @for (h of r.habilidades; track h.nombre) {
          <div class="fila entre habilidad">
            <span>{{ h.nombre }}</span>
            <span class="chip" [class.verde]="h.porcentaje >= 86" [class.azul]="h.porcentaje >= 70 && h.porcentaje < 86" [class.amarillo]="h.porcentaje < 70">
              {{ nivel(h.porcentaje) }} · {{ h.porcentaje }}%
            </span>
          </div>
        }
      </section>
    } @else if (store.error()) {
      <p class="error" role="alert">{{ store.error() }}</p>
    } @else {
      <p class="suave">Cargando tus logros…</p>
    }
  `,
  styles: `
    .columna-cab { flex-direction: column; flex-wrap: nowrap; align-items: stretch; }
    .resumen { margin-top: 1.25rem; }
    .resumen .kpi { box-shadow: none; padding: 1.25rem; }
    .resumen .valor { font-size: 2rem; }
    .titulo-seccion { margin: 1.75rem 0 1rem; align-items: flex-end; }
    .titulo-seccion h2 { margin: 0 0 0.2rem; }
    .titulo-seccion p { margin: 0; }
    .formacion { display: grid; gap: 0.75rem; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); margin-bottom: 0.5rem; }
    .medalla { display: flex; flex-direction: column; align-items: center; gap: 0.25rem; text-decoration: none; color: var(--color-texto-suave); padding: 0.5rem; border-radius: 12px; }
    .medalla:hover { background: var(--color-superficie-alt); }
    .medalla img { width: 100%; max-width: 130px; height: auto; transition: transform 0.2s; }
    .medalla:hover img { transform: scale(1.05); }
    .medalla img.bloqueada { filter: grayscale(0.9) opacity(0.5); }
    .medalla .negrita { color: var(--color-verde); }
    .insignias { display: grid; gap: var(--espacio); grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); margin-bottom: var(--espacio); }
    .insignia { margin: 0; text-align: center; display: flex; flex-direction: column; align-items: center; border-width: 2px; padding: 1.5rem 1.25rem 1.25rem; }
    .insignia.aspiracional { background: linear-gradient(180deg, var(--fondo-amarillo), var(--color-superficie)); }
    .medallon { width: 150px; height: 150px; object-fit: contain; transition: transform 0.2s; }
    .insignia:hover .medallon { transform: scale(1.04); }
    .medallon.bloqueada { filter: grayscale(0.85) opacity(0.6); }
    .nivel { margin-top: 0.25rem; position: relative; background: var(--color-superficie); border: 1px solid var(--color-borde); }
    .nivel.oscuro { background: var(--color-boton-primario); color: #fff; border-color: var(--color-boton-primario); }
    .nivel.rojo-solido { background: var(--color-rojo-vivo); color: #fff; border-color: var(--color-rojo-vivo); }
    .insignia h3 { margin: 0.85rem 0 0.35rem; font-size: 1.15rem; font-weight: 600; }
    .avance { width: 100%; margin-top: auto; text-align: left; }
    .avance .fila { margin-bottom: 0.35rem; }
    .verde-txt { color: var(--color-verde); font-weight: 700; }
    .rojo-txt { color: var(--color-rojo); font-weight: 700; }
    .habilidad { padding: 0.85rem 0; border-bottom: 1px solid var(--color-borde); }
    .habilidad:last-child { border-bottom: 0; }
  `,
})
export class LogrosComponent implements OnInit {
  readonly store = inject(CuidaStore);
  private readonly api = inject(ApiService);
  readonly cursos = signal<CursoResumen[]>([]);
  readonly formacion = computed(() => this.cursos().filter((c) => c.aprobado).length);
  readonly imagen = imagenInsignia;
  readonly granDistincion = computed(() => this.store.resumen()?.logros.insignias.some((i) => i.aspiracional && i.obtenida) ?? false);

  ngOnInit() {
    this.store.cargar();
    this.api.cursos().subscribe({ next: (c) => this.cursos.set(c) });
  }

  readonly ASPECTO_IDS = new Set(Object.keys(ASPECTO));

  aspecto(i: Insignia) {
    return ASPECTO[i.id] ?? ASPECTO['gran'];
  }

  nivel(p: number) {
    return p >= 86 ? 'Avanzado' : p >= 70 ? 'Competente' : p >= 41 ? 'En desarrollo' : 'Inicial';
  }
}
