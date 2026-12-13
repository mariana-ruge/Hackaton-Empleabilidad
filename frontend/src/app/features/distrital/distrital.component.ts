import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { ResumenDistrital, Tablero, ValorIndicador } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';
import { descargarReporte } from '../gestion/reporte';
import { ProgramaRealComponent } from '../../shared/ui/programa-real.component';

/** 10. Centro de inteligencia del aprendizaje distrital (mockup). Solo Dirección de Calidad. */
@Component({
  selector: 'pc-distrital',
  imports: [DecimalPipe, IconoComponent, ProgramaRealComponent],
  template: `
    <section class="tarjeta cabecera-pagina">
      <div>
        <p class="sobretitulo">Tablero estratégico distrital</p>
        <h1>Centro de inteligencia del aprendizaje distrital</h1>
      </div>
      <button (click)="descargar()" [disabled]="descargando()"><pc-icono nombre="descargar" [tam]="18" /> {{ descargando() ? 'Preparando…' : 'Descargar reporte ejecutivo' }}</button>
    </section>

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    <pc-programa-real />

    @if (d(); as d) {
      <div class="seccion-demo">
        <h2>Seguimiento en SAVIA</h2>
        <span class="chip">Población sintética calibrada con el programa real</span>
      </div>
      <div class="rejilla-4 kpis">
        <div class="kpi"><p class="rotulo">Entidades participantes</p><p class="valor">{{ d.kpis.entidadesParticipantes }}</p></div>
        <div class="kpi"><p class="rotulo">Servidores vinculados</p><p class="valor">{{ d.kpis.servidoresVinculados | number }}</p></div>
        <div class="kpi verde"><p class="rotulo">Servidores certificados</p><p class="valor">{{ d.kpis.servidoresCertificados | number }}</p></div>
        <div class="kpi"><p class="rotulo">% de certificación</p><p class="valor">{{ d.kpis.porcentajeCertificacion | number: '1.1-1' }}%</p></div>
        <div class="kpi amarillo"><p class="rotulo">Recurrencia mensual</p><p class="valor">{{ ponderado('recurrentes') }}</p></div>
        <div class="kpi"><p class="rotulo">Recordación a 3 meses</p><p class="valor">{{ ponderado('recordacion') }}</p></div>
        <div class="kpi verde"><p class="rotulo">Satisfacción servidores</p><p class="valor">{{ d.kpis.satisfaccion == null ? 'n<5' : (d.kpis.satisfaccion | number: '1.1-1') + ' / 5.0' }}</p></div>
        <div class="kpi rojo"><p class="rotulo">Evolución de capacidades</p><p class="valor">{{ d.kpis.evolucionCapacidades == null ? '—' : (d.kpis.evolucionCapacidades >= 0 ? '+' : '') + (d.kpis.evolucionCapacidades | number: '1.1-1') + '%' }}</p></div>
      </div>

      <div class="rejilla-dist">
        <section class="tarjeta tabla-tarjeta">
          <div class="tarjeta-titulo"><h2>Ranking de entidades por avance</h2><span class="chip">Meta {{ d.umbralCertificacion }}%</span></div>
          <div class="tabla-scroll">
            <table>
              <thead><tr><th scope="col">Entidad</th><th scope="col" class="der">Vinculados</th><th scope="col" class="der">Certificación</th><th scope="col" class="der">Estado</th></tr></thead>
              <tbody>
                @for (e of d.ranking; track e.entidadId) {
                  <tr>
                    <td class="negrita">{{ e.puesto }}. {{ e.nombre }}</td>
                    <td class="der">{{ e.vinculados | number }}</td>
                    <td class="der negrita" [class]="'der negrita ' + colorEstado(e.estado)">{{ e.porcentajeCertificacion | number: '1.1-1' }}%</td>
                    <td class="der"><span class="chip" [class.verde]="e.estado === 'Óptimo'" [class.azul]="e.estado === 'En meta'" [class.rojo]="e.estado === 'Acompañamiento'">{{ e.estado }}</span></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <div class="columna">
          <section class="tarjeta">
            <h2>Alertas de acompañamiento</h2>
            @for (a of d.alertas; track a.entidadId) {
              <div class="alerta">
                <pc-icono nombre="alerta" [tam]="20" />
                <div><p class="negrita">{{ a.nombre }} ({{ a.porcentajeCertificacion | number: '1.1-1' }}%)</p><p class="pequeno">{{ a.mensaje }}</p></div>
              </div>
            } @empty {
              <div class="sin-alertas"><pc-icono nombre="checkCirculo" [tam]="20" /><p class="pequeno">Todas las entidades están en la meta de certificación ({{ d.umbralCertificacion }}%). No hay alertas.</p></div>
            }
          </section>
          <section class="tarjeta">
            <h2>Brechas críticas distritales</h2>
            @for (b of d.brechasDistritales; track b.dimension) {
              <div class="brecha"><span>{{ b.nombre }}</span><strong [class.rojo-txt]="b.valor < 60" [class.amarillo-txt]="b.valor >= 60">{{ b.valor }}% promedio</strong></div>
            } @empty {
              <p class="pequeno suave">Sin brechas por debajo del 70 %.</p>
            }
          </section>
        </div>
      </div>

      @if (mesActual(); as m) {
        <section class="tarjeta tabla-tarjeta">
          <div class="tarjeta-titulo cert">
            <div><h2>Ranking de certificados por mes</h2><p class="mini suave">Certificaciones emitidas mensualmente por entidad distrital</p></div>
            <div class="pestanas" role="tablist" aria-label="Mes">
              @for (x of d.certificadosPorMes; track x.mes; let i = $index) {
                <button role="tab" [attr.aria-selected]="mes() === i" [class.activa]="mes() === i" (click)="mes.set(i)">{{ x.etiqueta }}</button>
              }
            </div>
          </div>
          <div class="tabla-scroll">
            <table>
              <thead><tr><th scope="col">Pos.</th><th scope="col">Entidad</th><th scope="col">Volumen mensual</th><th scope="col" class="der">Certificados</th><th scope="col" class="der">Var. mensual</th></tr></thead>
              <tbody>
                @for (e of m.entidades; track e.entidadId; let i = $index) {
                  <tr>
                    <td><span class="pos" [class.oro]="i === 0">{{ i + 1 }}</span></td>
                    <td class="negrita">{{ e.nombre }}</td>
                    <td class="volumen"><div class="barra" [class.rojo]="e.variacion != null && e.variacion < 0"><span [style.width.%]="m.maximo ? (e.certificados / m.maximo) * 100 : 0"></span></div></td>
                    <td class="der negrita">{{ e.certificados }}</td>
                    <td class="der">
                      @if (e.variacion == null) { <span class="chip">—</span> }
                      @else { <span class="chip" [class.verde]="e.variacion > 0" [class.rojo]="e.variacion < 0">{{ e.variacion > 0 ? '+' : '' }}{{ e.variacion }}%</span> }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
      <p class="mini suave">{{ d.nota }}</p>
    } @else if (!error()) {
      <p class="suave">Cargando el centro distrital…</p>
    }
  `,
  styles: `
    .sobretitulo { color: var(--color-rojo) !important; font-weight: 700; font-size: 0.78rem !important; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 0.4rem !important; }
    .cabecera-pagina h1 { margin: 0; }
    pc-programa-real { margin-bottom: var(--espacio); }
    .seccion-demo { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin: 0 0 0.75rem; }
    .seccion-demo h2 { margin: 0; }
    .kpis { display: grid; gap: 0.75rem; grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom: var(--espacio); }
    @media (max-width: 960px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .kpis .kpi { background: var(--color-superficie); border-color: var(--color-borde); }
    .kpis .kpi .rotulo { color: var(--color-texto-suave); }
    .rejilla-dist { display: grid; gap: var(--espacio); grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); align-items: start; margin-bottom: var(--espacio); }
    .rejilla-dist .tabla-tarjeta, .rejilla-dist .tarjeta { margin: 0; }
    .columna { display: flex; flex-direction: column; gap: var(--espacio); }
    .der { text-align: right; }
    .verde-txt { color: var(--color-verde); }
    .azul-txt { color: var(--color-azul); }
    .rojo-txt { color: var(--color-rojo); }
    .amarillo-txt { color: var(--texto-amarillo); }
    .alerta { display: flex; gap: 0.75rem; padding: 1rem; border-radius: 12px; background: var(--fondo-rojo); border: 1px solid var(--borde-rojo); color: var(--color-rojo); margin-bottom: 0.6rem; }
    .alerta p { margin: 0; }
    .alerta .pequeno { color: var(--color-texto); }
    .sin-alertas { display: flex; gap: 0.75rem; padding: 1rem; border-radius: 12px; background: var(--fondo-verde); border: 1px solid var(--borde-verde); color: var(--color-verde); }
    .sin-alertas p { margin: 0; color: var(--color-texto); }
    .brecha { display: flex; justify-content: space-between; gap: 1rem; padding: 0.85rem 1rem; border: 1px solid var(--color-borde); border-radius: 12px; background: var(--color-superficie-alt); margin-bottom: 0.6rem; }
    .cert { flex-wrap: wrap; gap: 1rem; }
    .cert h2 { margin: 0; }
    .pestanas { display: inline-flex; gap: 0.25rem; padding: 0.25rem; border: 1px solid var(--color-borde); border-radius: 14px; background: var(--color-fondo); }
    .pestanas button { background: transparent; color: var(--color-texto-suave); border-radius: 10px; min-height: 36px; font-size: 0.85rem; }
    .pestanas button.activa { background: var(--color-primario); color: #fff; }
    .pos { width: 26px; height: 26px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--fondo-gris); font-size: 0.8rem; font-weight: 700; color: var(--color-primario); }
    .pos.oro { background: var(--fondo-amarillo); border: 1px solid var(--color-amarillo); color: var(--texto-amarillo); }
    .volumen { min-width: 140px; }
    @media (max-width: 900px) { .rejilla-dist { grid-template-columns: 1fr; } }
  `,
})
export class DistritalComponent {
  private readonly api = inject(ApiService);
  readonly d = signal<ResumenDistrital | null>(null);
  readonly tablero = signal<Tablero | null>(null);
  readonly mes = signal(0);
  readonly error = signal('');
  readonly descargando = signal(false);
  readonly mesActual = computed(() => this.d()?.certificadosPorMes[this.mes()] ?? null);

  constructor() {
    this.api.distrital().subscribe({ next: (d) => this.d.set(d), error: (e) => this.error.set(mensajeError(e)) });
    this.api.tablero().subscribe({ next: (t) => this.tablero.set(t), error: () => this.tablero.set(null) });
  }

  /** Promedio de un indicador del tablero entre entidades, ponderado por servidores vinculados (solo grupos no suprimidos). */
  ponderado(clave: 'recurrentes' | 'recordacion'): string {
    const t = this.tablero();
    const ranking = this.d()?.ranking ?? [];
    if (!t) return '—';
    let suma = 0;
    let peso = 0;
    for (const e of t.entidades) {
      const v: ValorIndicador = e.indicadores[clave];
      if (v.suprimido || v.valor == null) continue;
      const w = ranking.find((r) => r.entidadId === e.entidadId)?.vinculados ?? 1;
      suma += v.valor * w;
      peso += w;
    }
    return peso ? `${Math.round(suma / peso)}%` : 'n<5';
  }

  colorEstado(e: string) {
    return e === 'Óptimo' ? 'verde-txt' : e === 'En meta' ? 'azul-txt' : 'rojo-txt';
  }

  descargar() {
    this.descargando.set(true);
    descargarReporte(this.api, () => this.descargando.set(false), (m) => this.error.set(m));
  }
}
