import { afterNextRender, Component, computed, effect, inject, Injector, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { CuidaStore } from '../../core/cuida.store';
import { AVANZAR_INSIGNIA as AVANZAR, CursoResumen, imagenInsignia, Insignia } from '../../core/models';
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
          <a class="kpi kpi-enlace" href="#seccion-formacion" (click)="$event.preventDefault(); irA('seccion-formacion')">
            <p class="rotulo">Cursos aprobados</p>
            <p class="valor">{{ formacion() }} <span class="de">de {{ cursos().length }}</span></p>
            <div class="barra"><span [style.width.%]="cursos().length ? (formacion() / cursos().length) * 100 : 0"></span></div>
            <p class="siguiente">{{ proximoCurso() ? 'Sigue: ' + proximoCurso()!.nombre : 'Todos aprobados' }}</p>
          </a>
          <a class="kpi azul kpi-enlace" href="#seccion-practica" (click)="$event.preventDefault(); irA('seccion-practica')">
            <p class="rotulo">Insignias ganadas</p>
            <p class="valor">{{ practicaObtenidas() }} <span class="de">de {{ practicaTotal() }}</span></p>
            <div class="barra"><span [style.width.%]="practicaTotal() ? (practicaObtenidas() / practicaTotal()) * 100 : 0"></span></div>
            <p class="siguiente">{{ masCercana() ? 'Más cerca: ' + masCercana()!.nombre + ' (' + masCercana()!.avance + '/' + masCercana()!.meta + ')' : 'Todos obtenidos' }}</p>
          </a>
          <a class="kpi verde kpi-enlace" routerLink="/ruta">
            <p class="rotulo">Certificación {{ anio }}</p>
            @if (r.progreso.certificadoAnio) {
              <p class="valor">Obtenida</p>
              <p class="siguiente">Cuidador de la Confianza {{ anio }}</p>
            } @else {
              <p class="valor">{{ sesiones(r.progreso.sesionesAnio) }} <span class="de">de 3 sesiones</span></p>
              <div class="barra"><span [style.width.%]="(sesiones(r.progreso.sesionesAnio) / 3) * 100"></span></div>
              <p class="siguiente">{{ 3 - sesiones(r.progreso.sesionesAnio) === 1 ? 'Te falta 1 sesión' : 'Te faltan ' + (3 - sesiones(r.progreso.sesionesAnio)) + ' sesiones' }} · Ver mi ruta</p>
            }
          </a>
          <a class="kpi amarillo kpi-enlace" routerLink="/retos">
            <p class="rotulo">Racha de aprendizaje</p>
            <p class="valor">{{ r.logros.rachaSemanas }} <span class="de">{{ r.logros.rachaSemanas === 1 ? 'semana' : 'semanas' }}</span></p>
            <div class="barra"><span [style.width.%]="r.retoHoyRespondido ? 100 : 0"></span></div>
            <p class="siguiente">{{ r.logros.retosCompletados }} retos respondidos · {{ r.retoHoyRespondido ? 'Reto de hoy hecho ✓' : 'Haz el reto de hoy' }}</p>
          </a>
        </div>
      </section>

      <div class="fila entre titulo-seccion" id="seccion-formacion">
        <div>
          <h2>Cursos aprobados</h2>
          <p class="pequeno suave">Cada curso se aprueba con su test. Los grises aún están pendientes.</p>
        </div>
        <a class="chip azul" routerLink="/cursos">{{ formacion() }} de {{ cursos().length }} aprobados · Ver cursos →</a>
      </div>
      <div class="formacion">
        @for (c of cursos(); track c.id) {
          <a class="medalla" [routerLink]="['/cursos', c.id]" [attr.aria-label]="c.nombre + (c.aprobado ? ', aprobado' : ', pendiente')" [title]="c.nombre">
            <img [src]="imagen(c.id)" alt="" [class.bloqueada]="!c.aprobado" width="130" height="122" loading="lazy" />
            <span class="mini" [class.negrita]="c.aprobado">{{ c.aprobado ? 'Aprobado' : 'Pendiente' }}</span>
          </a>
        }
      </div>

      <div class="fila entre titulo-seccion" id="seccion-practica">
        <div>
          <h2>Insignias</h2>
          <p class="pequeno suave">Se ganan con tu práctica en el simulador y los retos. Reconocen tu impacto en la confianza ciudadana.</p>
        </div>
        <span class="chip amarillo"><pc-icono nombre="estrella" [tam]="15" /> {{ r.logros.obtenidas }} ganadas · {{ granDistincion() ? '1 gran distinción' : 'gran distinción en curso' }}</span>
      </div>

      <div class="insignias">
        @for (i of r.logros.insignias; track i.id) {
          <a class="tarjeta insignia" [routerLink]="avanzar(i).ruta" [queryParams]="avanzar(i).query" [attr.aria-label]="i.nombre + ': ' + avanzar(i).texto" [id]="'logro-' + i.id" [class.destacada]="destacada() === 'logro-' + i.id" [class.obtenida]="i.obtenida" [class.aspiracional]="i.aspiracional" [style.border-color]="aspecto(i).borde">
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
            @if (!i.obtenida) { <p class="mini suave pista">{{ avanzar(i).pista }}</p> }
            <span class="ir-avanzar">{{ i.obtenida ? 'Seguir practicando' : avanzar(i).texto }} <pc-icono nombre="derecha" [tam]="16" /></span>
          </a>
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
    /* Las 4 tarjetas miden siempre lo mismo: 4, 2 o 1 columnas según el ancho disponible (nunca 3 + 1) y filas de igual alto. */
    :host { display: block; container-type: inline-size; }
    .resumen { margin-top: 1.25rem; display: grid; gap: 1rem; grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-rows: 1fr; }
    @container (max-width: 900px) { .resumen { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @container (max-width: 420px) { .resumen { grid-template-columns: minmax(0, 1fr); grid-auto-rows: auto; } }
    .resumen .kpi .rotulo { margin: 0 0 0.35rem; }
    .resumen .kpi .valor { margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .resumen .kpi .siguiente { margin-top: auto !important; padding-top: 0.6rem; }
    .resumen .kpi { box-shadow: none; padding: 1.25rem; }
    .resumen .valor { font-size: 2rem; }
    .resumen .kpi { display: flex; flex-direction: column; text-align: left; align-items: stretch; justify-content: flex-start; height: 100%; box-sizing: border-box; margin: 0; font: inherit; color: inherit; cursor: pointer; text-decoration: none; transition: transform 0.15s, border-color 0.15s; min-height: 0; }
    .resumen .kpi:hover { transform: translateY(-2px); }
    .resumen .kpi:focus-visible { outline: 3px solid var(--color-azul); outline-offset: 2px; }
    .resumen .kpi .de { font-size: 1rem; font-weight: 500; opacity: 0.8; }
    .resumen .kpi .barra { margin-top: 0.7rem; height: 6px; }
    .resumen .kpi .siguiente { margin: 0.6rem 0 0; font-size: 0.82rem; color: var(--color-texto-suave); line-height: 1.35; }
    .resumen .kpi.azul { background: var(--fondo-azul); border-color: var(--color-borde); }
    #seccion-formacion, #seccion-practica { scroll-margin-top: 96px; }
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
    a.insignia { text-decoration: none; color: inherit; cursor: pointer; transition: box-shadow 0.3s, transform 0.15s; }
    a.insignia:hover { transform: translateY(-3px); }
    a.insignia:focus-visible { outline: 3px solid var(--color-azul); outline-offset: 3px; }
    .pista { margin: 0.6rem 0 0; }
    .ir-avanzar { margin-top: auto; padding-top: 0.9rem; display: inline-flex; align-items: center; gap: 0.3rem; font-weight: 600; font-size: 0.9rem; color: var(--color-azul); }
    a.insignia:hover .ir-avanzar { text-decoration: underline; }
    .insignia.destacada { box-shadow: 0 0 0 4px var(--color-azul); }
    .insignia { scroll-margin-top: 96px; transition: box-shadow 0.3s; margin: 0; text-align: center; display: flex; flex-direction: column; align-items: center; border-width: 2px; padding: 1.5rem 1.25rem 1.25rem; }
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
  private readonly rutaActiva = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  /** Insignia a la que se llegó desde Mi perfil (#logro-id): se lleva a la vista y se resalta. */
  readonly destacada = signal<string | null>(this.rutaActiva.snapshot.fragment);
  private readonly irAInsignia = effect(() => {
    const id = this.destacada();
    if (!id || !this.store.resumen()) return;
    afterNextRender(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), { injector: this.injector });
    setTimeout(() => this.destacada.set(null), 2500);
  });
  private readonly api = inject(ApiService);
  readonly cursos = signal<CursoResumen[]>([]);
  readonly formacion = computed(() => this.cursos().filter((c) => c.aprobado).length);
  readonly imagen = imagenInsignia;
  readonly anio = new Date().getFullYear();
  readonly proximoCurso = computed(() => this.cursos().find((c) => !c.aprobado) ?? null);
  private readonly practica = computed(() => this.store.resumen()?.logros.insignias ?? []);
  readonly practicaObtenidas = computed(() => this.practica().filter((i) => i.obtenida).length);
  readonly practicaTotal = computed(() => this.practica().length);
  /** El reconocimiento sin obtener al que le falta menos, para saber qué practicar. */
  readonly masCercana = computed(() =>
    this.practica().filter((i) => !i.obtenida && !i.aspiracional).sort((a, b) => b.avance / b.meta - a.avance / a.meta)[0] ?? null,
  );
  sesiones(n: number) {
    return Math.min(n, 3);
  }
  irA(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  readonly granDistincion = computed(() => this.store.resumen()?.logros.insignias.some((i) => i.aspiracional && i.obtenida) ?? false);

  ngOnInit() {
    this.store.cargar();
    this.api.cursos().subscribe({ next: (c) => this.cursos.set(c) });
  }

  readonly ASPECTO_IDS = new Set(Object.keys(ASPECTO));
  avanzar(i: Insignia) {
    return AVANZAR[i.id] ?? AVANZAR['gran'];
  }

  aspecto(i: Insignia) {
    return ASPECTO[i.id] ?? ASPECTO['gran'];
  }

  nivel(p: number) {
    return p >= 86 ? 'Avanzado' : p >= 70 ? 'Competente' : p >= 41 ? 'En desarrollo' : 'Inicial';
  }
}
