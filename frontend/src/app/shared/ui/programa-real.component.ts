import { Component, computed, inject, input, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { ProgramaReal } from '../../core/models';
import { IconoComponent } from './icono.component';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/**
 * Cifras del programa Cuidadores de la Confianza, calculadas en la base (GET /api/cuida/programa).
 * La población es sintética pero calibrada con los totales del tablero público de Power BI.
 * modo "completo": Centro distrital (KPI, asistencia por mes y entidades). modo "compacto": Inicio.
 */
@Component({
  selector: 'pc-programa-real',
  imports: [IconoComponent],
  template: `
    @if (p(); as p) {
    @if (modo() === 'compacto') {
      <section class="tarjeta compacto" aria-labelledby="programa-real-titulo">
        <div class="encabezado">
          <span class="chip verde">Programa {{ p.anio }}</span>
          <h2 id="programa-real-titulo">Haces parte de Cuidadores de la Confianza</h2>
        </div>
        <div class="cifras">
          <div><p class="valor">{{ n(p.servidoresEntrenados) }}</p><p class="rotulo">servidores entrenados</p></div>
          <div><p class="valor">{{ p.sesiones }}</p><p class="rotulo">sesiones de formación</p></div>
          <div><p class="valor verde-txt">{{ n(p.listosParaCertificarse) }}</p><p class="rotulo">listos para certificarse</p></div>
        </div>
        <p class="mini suave">Programa distrital de la Secretaría General de Bogotá · cifras calibradas con su tablero de Power BI</p>
      </section>
    } @else {
      <section class="tarjeta" aria-labelledby="programa-real-titulo">
        <div class="tarjeta-titulo">
          <div>
            <h2 id="programa-real-titulo">Programa · Cuidadores de la Confianza {{ p.anio }}</h2>
            <p class="mini suave">Calculado en la base de SAVIA · población sintética calibrada con el tablero de la Secretaría General</p>
          </div>
          <span class="chip verde">Calibrado con datos reales</span>
        </div>

        <div class="kpis">
          <div class="kpi"><p class="rotulo">Servidores entrenados</p><p class="valor">{{ n(p.servidoresEntrenados) }}</p></div>
          <div class="kpi"><p class="rotulo">Sesiones de formación</p><p class="valor">{{ p.sesiones }}</p></div>
          <div class="kpi verde"><p class="rotulo">Listos para certificarse</p><p class="valor">{{ n(p.listosParaCertificarse) }}</p></div>
          <div class="kpi"><p class="rotulo">Entidades con servidores listos</p><p class="valor">{{ p.listosPorEntidad.length }}</p></div>
        </div>

        <div class="rejilla">
          <div>
            <h3>Asistencia por mes</h3>
            <p class="mini suave">Registros de asistencia a sesiones ({{ n(totalRegistros()) }} en total)</p>
            <div class="barras" role="img" [attr.aria-label]="resumenMeses()">
              @for (m of meses(); track m.clave) {
                <div class="columna-mes" tabindex="0" [attr.aria-label]="m.nombre + ': ' + n(m.total) + ' registros en ' + m.dias + ' días con sesión'">
                  <span class="cifra">{{ n(m.total) }}</span>
                  <div class="pista">
                    <span [style.height.%]="(m.total / maxMes()) * 100">
                      <span class="globo" aria-hidden="true"><strong>{{ n(m.total) }}</strong> registros<br />{{ m.nombre }} · {{ m.dias }} días con sesión</span>
                    </span>
                  </div>
                  <span class="mes">{{ m.etiqueta }}</span>
                </div>
              }
            </div>
          </div>

          <div>
            <h3>Servidores listos para certificarse por entidad</h3>
            <ol class="entidades">
              @for (e of entidadesVisibles(); track e[0]; let i = $index) {
                <li>
                  <span class="nombre"><span class="pos">{{ i + 1 }}</span>{{ e[0] }}</span>
                  <div class="barra"><span [style.width.%]="(e[1] / maxEntidad()) * 100"></span></div>
                  <strong>{{ e[1] }}</strong>
                </li>
              }
            </ol>
            <button class="secundario" (click)="todas.set(!todas())">{{ todas() ? 'Ver solo las 10 primeras' : 'Ver las ' + p.listosPorEntidad.length + ' entidades' }}</button>
          </div>
        </div>
        <p class="mini suave nota"><pc-icono nombre="alerta" [tam]="14" /> Listos para certificarse: servidores con 3 o más sesiones en el año. No se usan nombres ni documentos.</p>
      </section>
    }
    }
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    .tarjeta-titulo { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
    .tarjeta-titulo h2 { margin: 0; }
    h3 { margin: 0 0 0.2rem; font-size: 1rem; }
    .kpis { display: grid; gap: 0.75rem; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 1rem 0; }
    @container (max-width: 820px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .kpis .kpi { background: var(--color-superficie); border-color: var(--color-borde); }
    .kpis .kpi .rotulo { color: var(--color-texto-suave); }
    .rejilla { display: grid; gap: 1.5rem; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); }
    @container (max-width: 820px) { .rejilla { grid-template-columns: 1fr; } }
    .barras { display: flex; align-items: stretch; gap: 0.4rem; height: 220px; margin-top: 0.75rem; }
    .columna-mes { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 0.3rem; min-width: 0; }
    .pista { flex: 1; width: 100%; max-width: 42px; display: flex; align-items: flex-end; border-radius: 8px; background: var(--color-superficie-alt); }
    .pista > span { display: block; width: 100%; border-radius: 8px; background: var(--color-amarillo); }
    .cifra { font-size: 0.72rem; font-weight: 700; color: var(--color-texto-suave); padding: 0.1rem 0.35rem; border-radius: 6px; transition: all 0.15s; }
    .columna-mes { position: relative; cursor: default; outline: none; }
    .columna-mes:hover, .columna-mes:focus-visible { z-index: 3; }
    .pista > span { position: relative; transition: filter 0.15s, opacity 0.15s; }
    /* Al pasar el cursor (o con el teclado) se resalta la columna y su cifra; las demás se atenúan */
    .barras:has(.columna-mes:hover, .columna-mes:focus-visible) .columna-mes:not(:hover, :focus-visible) .pista > span { opacity: 0.45; }
    .columna-mes:hover .cifra, .columna-mes:focus-visible .cifra { background: var(--color-amarillo); color: #1a1a1a; font-size: 0.85rem; }
    .columna-mes:hover .pista > span, .columna-mes:focus-visible .pista > span { filter: brightness(1.12); }
    .columna-mes:hover .mes, .columna-mes:focus-visible .mes { font-weight: 700; color: var(--color-texto); }
    .globo { position: absolute; left: 50%; top: 0.5rem; transform: translateX(-50%); z-index: 2; white-space: nowrap; padding: 0.4rem 0.6rem; border-radius: 8px; background: var(--color-superficie); border: 1px solid var(--color-borde); box-shadow: 0 6px 18px rgb(0 0 0 / 0.25); font-size: 0.75rem; line-height: 1.35; color: var(--color-texto); text-align: center; opacity: 0; pointer-events: none; transition: opacity 0.15s; }
    .globo strong { font-size: 0.95rem; color: var(--color-primario); }
    .columna-mes:hover .globo, .columna-mes:focus-visible .globo { opacity: 1; }
    .columna-mes:first-child .globo { left: 0; transform: none; }
    .columna-mes:last-child .globo { left: auto; right: 0; transform: none; }
    .mes { font-size: 0.78rem; text-transform: capitalize; }
    .entidades { list-style: none; padding: 0; margin: 0.75rem 0; display: grid; gap: 0.45rem; }
    .entidades li { display: grid; grid-template-columns: minmax(0, 1fr) 90px 2.5rem; align-items: center; gap: 0.6rem; font-size: 0.85rem; }
    .entidades .nombre { display: flex; gap: 0.5rem; align-items: center; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .entidades strong { text-align: right; }
    .pos { flex: none; width: 22px; height: 22px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--fondo-gris); font-size: 0.72rem; font-weight: 700; color: var(--color-primario); }
    .barra { height: 8px; border-radius: 99px; background: var(--color-superficie-alt); overflow: hidden; }
    .barra span { display: block; height: 100%; border-radius: 99px; background: var(--color-verde); }
    .nota { display: flex; gap: 0.4rem; align-items: center; margin-top: 1rem; }
    .compacto .encabezado { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
    .compacto h2 { margin: 0; font-size: 1.1rem; }
    .cifras { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.75rem; margin: 0.9rem 0 0.4rem; }
    .cifras p { margin: 0; }
    .cifras .valor { font-size: 1.6rem; font-weight: 800; color: var(--color-primario); }
    .cifras .valor.verde-txt { color: var(--color-verde); }
    .cifras .rotulo { font-size: 0.82rem; color: var(--color-texto-suave); }
    @container (max-width: 480px) { .cifras { grid-template-columns: 1fr; } }
  `,
})
export class ProgramaRealComponent {
  readonly modo = input<'completo' | 'compacto'>('completo');
  private readonly api = inject(ApiService);
  readonly p = signal<ProgramaReal | null>(null);

  constructor() {
    this.api.programa().subscribe({ next: (p) => this.p.set(p), error: () => this.p.set(null) });
  }

  readonly todas = signal(false);
  /** Miles con punto, como en el tablero (5.773). */
  n(v: number) { return v.toLocaleString('es-CO'); }

  readonly meses = computed(() => {
    const totales = new Map<string, { total: number; dias: number }>();
    for (const [fecha, n] of this.p()?.registrosPorDia ?? []) {
      const t = totales.get(fecha.slice(0, 7)) ?? { total: 0, dias: 0 };
      totales.set(fecha.slice(0, 7), { total: t.total + n, dias: t.dias + 1 });
    }
    return [...totales.entries()].map(([clave, t]) => {
      const i = Number(clave.slice(5, 7)) - 1;
      return { clave, ...t, etiqueta: MESES[i], nombre: `${NOMBRES_MES[i]} ${clave.slice(0, 4)}` };
    });
  });
  readonly maxMes = computed(() => Math.max(1, ...this.meses().map((m) => m.total)));
  readonly totalRegistros = computed(() => this.meses().reduce((a, m) => a + m.total, 0));
  readonly resumenMeses = computed(() => 'Registros de asistencia por mes: ' + this.meses().map((m) => `${m.etiqueta} ${this.n(m.total)}`).join(', '));

  private readonly ordenadas = computed(() => [...(this.p()?.listosPorEntidad ?? [])].sort((a, b) => b[1] - a[1]));
  readonly maxEntidad = computed(() => this.ordenadas()[0]?.[1] ?? 1);
  readonly entidadesVisibles = computed(() => (this.todas() ? this.ordenadas() : this.ordenadas().slice(0, 10)));
}
