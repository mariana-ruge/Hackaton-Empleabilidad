import { Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MiPosicionComponent } from './mi-posicion.component';
import { CuidaStore, fechaCorta } from '../../core/cuida.store';
import { DIMENSIONES, NOMBRE_DIMENSION } from '../../core/models';

const COLOR: Record<string, string> = { tecnicas: '#004182', socioemocionales: '#d7281e', estrategicas: '#146c43' };

/** 7. Mi progreso analítico (mockup). */
@Component({
  selector: 'pc-progreso',
  imports: [RouterLink, MiPosicionComponent],
  template: `
    @if (store.resumen(); as r) {
      <section class="tarjeta cabecera-pagina">
        <div class="texto">
          <h1>Mi progreso analítico</h1>
          <p>Evolución de tus capacidades, horas dedicadas y resultados en simulaciones.</p>
        </div>
        <div class="fila mini-kpis">
          <div class="kpi"><p class="rotulo">Horas de aprendizaje</p><p class="valor">{{ r.progreso.horas }} h</p></div>
          <div class="kpi rojo"><p class="rotulo">Retos completados</p><p class="valor">{{ r.progreso.retosCompletados }}</p></div>
          <div class="kpi verde"><p class="rotulo">Promedio simulador</p><p class="valor">{{ r.progreso.promedioSimulador ?? '—' }}{{ r.progreso.promedioSimulador != null ? '%' : '' }}</p></div>
        </div>
      </section>
      <p class="mini suave nota">Las horas son estimadas: 5 min por simulación, 3 min por reto, la duración de cada cápsula y 90 min (1,5 h) por sesión del programa (3 sesiones = 4,5 h).</p>

      <pc-mi-posicion />

      <div class="rejilla-progreso">
        <section class="tarjeta">
          <div class="tarjeta-titulo">
            <h2>Evolución mensual de habilidades</h2>
            @if (cambio() != null) {
              <span class="chip" [class.verde]="cambio()! >= 0" [class.rojo]="cambio()! < 0">{{ cambio()! >= 0 ? '+' : '' }}{{ cambio() }} pts desde {{ primerMes() }}</span>
            }
          </div>
          @if (puntos().length) {
            <svg viewBox="0 0 440 170" class="linea" role="img" [attr.aria-label]="descripcion()">
              <line x1="20" x2="420" y1="40" y2="40" class="guia" />
              <line x1="20" x2="420" y1="85" y2="85" class="guia" />
              <line x1="20" x2="420" y1="130" y2="130" class="base" />
              <polyline [attr.points]="poligono()" fill="none" stroke="#004182" stroke-width="2.5" stroke-linejoin="round" />
              @for (p of puntos(); track p.etiqueta; let ultimo = $last; let i = $index) {
                <circle [attr.cx]="p.x" [attr.cy]="p.y" r="5" [attr.fill]="ultimo ? '#146c43' : i === puntos().length - 2 ? '#d7281e' : '#004182'" />
              }
              @for (m of r.evolucion; track m.mes; let i = $index) {
                <text [attr.x]="40 + i * 120" y="156" text-anchor="middle" class="mes" [class.actual]="i === r.evolucion.length - 1">
                  {{ m.etiqueta }} ({{ m.global != null ? m.global + '%' : 'sin datos' }})
                </text>
              }
            </svg>
          } @else {
            <p class="vacio">Practica en el Simulador IA para ver tu evolución mensual.</p>
          }
        </section>

        <section class="tarjeta">
          <div class="tarjeta-titulo"><h2>Diagnóstico inicial vs. actual</h2></div>
          @for (d of dimensiones; track d) {
            <div class="comparacion">
              <div class="fila entre"><span>{{ nombre[d] }}</span>
                <strong class="azul">{{ r.capacidades.inicial?.[d] ?? '—' }}% → {{ r.capacidades.actual?.[d] ?? '—' }}%</strong>
              </div>
              <div class="barra gris"><span [style.width.%]="r.capacidades.inicial?.[d] ?? 0"></span></div>
              <div class="barra"><span [style.width.%]="r.capacidades.actual?.[d] ?? 0" [style.background]="color[d]"></span></div>
            </div>
          }
          @if (!r.capacidades.inicial) { <p class="pequeno suave">Haz tu <a routerLink="/diagnostico">diagnóstico</a> para comparar.</p> }
        </section>
      </div>

      <section class="tarjeta tabla-tarjeta">
        <div class="tarjeta-titulo"><h2>Resultados recientes en Simulador IA</h2><a class="pequeno negrita rojo-txt" routerLink="/practicar">Nueva práctica →</a></div>
        <div class="tabla-scroll">
          <table>
            <thead><tr><th scope="col">Escenario</th><th scope="col">Fecha</th><th scope="col" class="der">Puntuación</th></tr></thead>
            <tbody>
              @for (p of r.progreso.recientes; track $index) {
                <tr>
                  <td>{{ p.titulo }}</td>
                  <td class="mono">{{ fecha(p.fecha) }}</td>
                  <td class="der negrita" [class.verde-txt]="p.puntuacion >= 75" [class.azul]="p.puntuacion >= 50 && p.puntuacion < 75" [class.rojo-txt]="p.puntuacion < 50">{{ p.puntuacion }} / 100</td>
                </tr>
              } @empty {
                <tr><td colspan="3" class="vacio">Aún no tienes simulaciones.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    } @else if (store.error()) {
      <p class="error" role="alert">{{ store.error() }}</p>
    } @else {
      <p class="suave">Cargando tu progreso…</p>
    }
  `,
  styles: `
    .texto { flex: 1; min-width: 240px; }
    .mini-kpis .kpi { padding: 0.85rem 1rem; min-width: 128px; box-shadow: none; }
    .mini-kpis .valor { font-size: 1.35rem; }
    .mini-kpis .rotulo { margin-bottom: 0.25rem; }
    .nota { margin: -0.5rem 0 var(--espacio); }
    pc-mi-posicion { margin-bottom: var(--espacio); }
    .rejilla-progreso { display: grid; gap: var(--espacio); grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); align-items: start; }
    .linea { width: 100%; display: block; }
    .guia { stroke: var(--color-guia-svg); stroke-dasharray: 4 4; }
    .base { stroke: #d4d9e0; }
    .mes { font-size: 10px; fill: var(--color-texto-suave); }
    .mes.actual { fill: var(--color-primario); font-weight: 700; }
    .comparacion { margin-bottom: 1.1rem; }
    .comparacion .fila { margin-bottom: 0.4rem; }
    .comparacion .barra { margin-bottom: 0.3rem; }
    .azul { color: var(--color-azul); }
    .verde-txt { color: var(--color-verde); }
    .rojo-txt { color: var(--color-rojo); }
    .der { text-align: right; }
    @media (max-width: 860px) { .rejilla-progreso { grid-template-columns: 1fr; } }
  `,
})
export class ProgresoComponent implements OnInit {
  readonly store = inject(CuidaStore);
  readonly dimensiones = DIMENSIONES;
  readonly nombre = NOMBRE_DIMENSION;
  readonly color = COLOR;
  readonly fecha = fechaCorta;

  /** Puntos de la línea: x fija por mes, y sobre 30-130 px (100 % arriba). */
  readonly puntos = computed(() =>
    (this.store.resumen()?.evolucion ?? [])
      .map((m, i) => ({ etiqueta: m.etiqueta, valor: m.global, x: 40 + i * 120, y: m.global != null ? 130 - m.global : 0 }))
      .filter((p) => p.valor != null),
  );
  readonly poligono = computed(() => this.puntos().map((p) => `${p.x},${p.y}`).join(' '));
  readonly cambio = computed(() => {
    const p = this.puntos();
    return p.length >= 2 ? p[p.length - 1].valor! - p[0].valor! : null;
  });
  readonly primerMes = computed(() => this.puntos()[0]?.etiqueta ?? '');
  readonly descripcion = computed(() => 'Evolución mensual: ' + this.puntos().map((p) => `${p.etiqueta} ${p.valor}%`).join(', '));

  ngOnInit() {
    this.store.cargar();
  }
}
