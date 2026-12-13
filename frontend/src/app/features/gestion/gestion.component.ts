import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService, mensajeError } from '../../core/auth';
import { NOMBRE_CANAL, ResumenEntidad, Tablero, ValorIndicador } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';
import { descargarReporte } from './reporte';

/** 8. Dashboard Admin. de Entidad (mockup). */
@Component({
  selector: 'pc-gestion',
  imports: [FormsModule, RouterLink, IconoComponent],
  template: `
    <section class="tarjeta cabecera-pagina">
      <div class="texto">
        <h1>Gestión de capacidades{{ r()?.entidad ? ' — ' + r()!.entidad!.nombre : '' }}</h1>
        <p>Monitorea el avance de tus equipos, identifica brechas y asigna retos focalizados.</p>
      </div>
      <div class="filtros">
        @if (esDireccion() && r(); as res) {
          <label class="solo-lector" for="f-entidad">Entidad</label>
          <select id="f-entidad" [ngModel]="entidad()" (ngModelChange)="entidad.set(+$event); cargar()">
            @for (e of res.entidades; track e.id) { <option [value]="e.id">{{ e.nombre }}</option> }
          </select>
        }
        <label class="solo-lector" for="f-canal">Canal de atención</label>
        <select id="f-canal" [ngModel]="canal()" (ngModelChange)="canal.set($event); cargar()">
          <option value="">Todos los canales</option>
          @for (c of r()?.canales ?? []; track c) { <option [value]="c">{{ nombreCanal(c) }}</option> }
        </select>
        <button class="secundario" (click)="descargar()" [disabled]="descargando()"><pc-icono nombre="descargar" [tam]="18" /> Reporte CSV</button>
      </div>
    </section>

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    @if (r(); as res) {
      @if (res.suprimido) {
        <p class="tarjeta suave">{{ res.nota }}</p>
      }
      <div class="kpis">
        <div class="kpi"><p class="rotulo">Total servidores</p><p class="valor">{{ res.kpis.totalServidores }}</p></div>
        <div class="kpi azul"><p class="rotulo">Participantes</p><p class="valor">{{ res.kpis.participantes }}</p></div>
        <div class="kpi verde"><p class="rotulo">Certificados</p><p class="valor">{{ res.kpis.certificados }}</p></div>
        <div class="kpi"><p class="rotulo">% Certificación</p><p class="valor">{{ res.kpis.porcentajeCertificacion }}%</p></div>
        <div class="kpi amarillo"><p class="rotulo">Participación mes</p><p class="valor">{{ res.kpis.participacionMes }}%</p></div>
        <div class="kpi critico"><p class="rotulo">Brechas críticas</p><p class="valor">{{ res.kpis.brechasCriticas }} {{ res.kpis.brechasCriticas === 1 ? 'área' : 'áreas' }}</p></div>
      </div>

      <div class="rejilla-2">
        <section class="tarjeta">
          <div class="tarjeta-titulo"><h2>Avance por canal de atención</h2><a class="pequeno negrita rojo-txt" routerLink="/gestion/servidores">Gestionar servidores →</a></div>
          @for (c of res.avancePorCanal; track c.canal) {
            <div class="canal">
              <div class="fila entre">
                <span>{{ nombreCanal(c.canal) }} <span class="mini suave">· {{ c.servidores }} servidores</span></span>
                @if (c.suprimido) {
                  <span class="mini suave">Menos de 5 personas</span>
                } @else {
                  <strong [class]="colorTexto(c.avance)">{{ c.avance }}%{{ (c.avance ?? 100) < 60 ? ' (Brecha)' : '' }}</strong>
                }
              </div>
              <div class="barra gruesa" [class]="'barra gruesa ' + colorBarra(c.avance)"><span [style.width.%]="c.avance ?? 0"></span></div>
            </div>
          } @empty {
            <p class="vacio">Sin datos para este filtro.</p>
          }
        </section>

        <section class="tarjeta">
          <div class="tarjeta-titulo"><div><h2>Brechas por dimensión</h2><p class="mini suave">Promedio institucional de la entidad</p></div></div>
          @for (b of res.brechasPorDimension; track b.dimension) {
            <div class="brecha" [class.prioridad]="b.prioridad">
              <span>{{ b.nombre }}{{ b.prioridad ? ' (Prioridad)' : '' }}</span>
              <strong [class]="b.prioridad ? 'rojo-txt' : colorTexto(b.valor)">{{ b.valor == null ? 'n<5' : b.valor + '%' }}</strong>
            </div>
          }
          <a class="boton completo" routerLink="/gestion/servidores">Consultar servidores y asignar retos <pc-icono nombre="derecha" [tam]="16" /></a>
        </section>
      </div>
    } @else if (!error()) {
      <p class="suave">Cargando el panel de la entidad…</p>
    }

    @if (indicadores(); as e) {
      <section class="tarjeta">
        <div class="tarjeta-titulo"><h2>Indicadores del programa</h2><span class="chip">Periodo {{ periodo() }}</span></div>
        <div class="rejilla-4">
          <div><p class="mini suave">Satisfacción ciudadana</p><p class="cifra">{{ ver(e.indicadores.satisfaccion) }}</p></div>
          <div><p class="mini suave">Cuidadores recurrentes</p><p class="cifra">{{ ver(e.indicadores.recurrentes) }}</p></div>
          <div><p class="mini suave">Recordación a 90 días</p><p class="cifra">{{ ver(e.indicadores.recordacion) }}</p></div>
          <div><p class="mini suave">Uso activo</p><p class="cifra">{{ ver(e.indicadores.usoActivo) }}</p></div>
        </div>
        @if (e.recomendacionSiguienteSesion; as s) {
          <p class="pequeno recomendacion"><pc-icono nombre="destellos" [tam]="16" /> <strong>Siguiente sesión recomendada:</strong> {{ s.sesion }} · curso “{{ s.curso }}”</p>
        }
        <p class="mini suave">Grupos de menos de 5 personas se muestran como n&lt;5 para proteger la privacidad.</p>
      </section>
    }
  `,
  styles: `
    .texto { flex: 1; min-width: 260px; }
    .filtros { display: flex; gap: 0.6rem; flex-wrap: wrap; align-items: center; }
    .filtros select { width: auto; border-radius: 999px; background: var(--color-fondo); }
    .kpis { display: grid; gap: 0.75rem; grid-template-columns: repeat(6, minmax(0, 1fr)); margin-bottom: var(--espacio); }
    @media (max-width: 1120px) { .kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 640px) { .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .kpis .kpi { background: var(--color-superficie); border-color: var(--color-borde); }
    .kpis .kpi .rotulo { color: var(--color-texto-suave); }
    .kpi.azul .valor { color: var(--color-azul); }
    .kpi.critico { background: var(--fondo-rojo); border-color: var(--borde-rojo); }
    .kpi.critico .rotulo, .kpi.critico .valor { color: var(--color-rojo); }
    .canal { margin-top: 1.1rem; }
    .canal .fila { margin-bottom: 0.45rem; }
    .brecha { display: flex; justify-content: space-between; align-items: center; padding: 0.95rem 1rem; margin-bottom: 0.7rem; border: 1px solid var(--color-borde); border-radius: 12px; background: var(--color-superficie-alt); }
    .brecha.prioridad { background: var(--fondo-rojo); border-color: var(--borde-rojo); color: var(--color-rojo); }
    .completo { width: 100%; margin-top: 0.5rem; }
    .rojo-txt { color: var(--color-rojo); }
    .verde-txt { color: var(--color-verde); }
    .azul-txt { color: var(--color-azul); }
    .amarillo-txt { color: var(--texto-amarillo); }
    .recomendacion { display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; margin-top: 1rem; }
  `,
})
export class GestionComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly r = signal<ResumenEntidad | null>(null);
  readonly tablero = signal<Tablero | null>(null);
  readonly entidad = signal<number | null>(null);
  readonly canal = signal('');
  readonly error = signal('');
  readonly descargando = signal(false);
  readonly esDireccion = computed(() => this.auth.usuario()?.rol === 'direccion_calidad');
  readonly periodo = computed(() => this.tablero()?.periodo ?? '');
  readonly indicadores = computed(() => {
    const t = this.tablero();
    const id = this.r()?.entidad?.id;
    return t?.entidades.find((e) => e.entidadId === id) ?? null;
  });

  constructor() {
    this.cargar();
  }

  cargar() {
    this.error.set('');
    this.api.gestionEntidad(this.entidad(), this.canal() || null).subscribe({
      next: (r) => {
        this.r.set(r);
        if (r.entidad) this.entidad.set(r.entidad.id);
        this.api.tablero(undefined, r.entidad?.id).subscribe({ next: (t) => this.tablero.set(t), error: () => this.tablero.set(null) });
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  descargar() {
    this.descargando.set(true);
    descargarReporte(this.api, () => this.descargando.set(false), (m) => this.error.set(m));
  }

  nombreCanal(c: string) {
    return NOMBRE_CANAL[c] ?? c;
  }
  colorBarra(v: number | null) {
    return v == null ? 'gris' : v >= 75 ? 'verde' : v >= 60 ? '' : 'rojo';
  }
  colorTexto(v: number | null) {
    return v == null ? '' : v >= 75 ? 'verde-txt' : v >= 60 ? 'azul-txt' : 'rojo-txt';
  }
  ver(v: ValorIndicador) {
    if (v.suprimido) return 'n<5';
    return v.valor == null ? '—' : `${v.valor} %`;
  }
}
