import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService, mensajeError } from '../../core/auth';
import { iniciales } from '../../core/cuida.store';
import { CatalogoRetos, COLOR_DIMENSION, DIMENSIONES, NOMBRE_CANAL, NOMBRE_DIMENSION, ResumenCuida, ResumenEntidad, ServidorGestion } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

/** 9. Servidores y asignación de retos (mockup). Solo seudónimos y puntajes; nunca conversaciones. */
@Component({
  selector: 'pc-servidores',
  imports: [FormsModule, IconoComponent],
  template: `
    <section class="tarjeta cabecera-pagina">
      <div class="texto">
        <h1>Servidores y asignación de retos</h1>
        <p>Consulta avances individuales, identifica brechas y asigna actividades de fortalecimiento.</p>
      </div>
      <div class="fila">
        @if (esDireccion() && entidades().length) {
          <label class="solo-lector" for="f-ent">Entidad</label>
          <select id="f-ent" class="filtro" [ngModel]="entidad()" (ngModelChange)="entidad.set(+$event); cargar()">
            @for (e of entidades(); track e.id) { <option [value]="e.id">{{ e.nombre }}</option> }
          </select>
        }
        <button class="rojo" (click)="abrirAsignar(seleccion())" [disabled]="!seleccion().length">
          <pc-icono nombre="portapapeles" [tam]="18" /> Asignar reto masivo{{ seleccion().length ? ' (' + seleccion().length + ')' : '' }}
        </button>
      </div>
    </section>

    @if (aviso()) { <p class="tarjeta exito" role="status"><pc-icono nombre="checkCirculo" [tam]="18" /> {{ aviso() }}</p> }
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    <div class="fila entre herramientas">
      <label class="buscar"><span class="solo-lector">Buscar servidor</span>
        <pc-icono nombre="buscar" [tam]="18" />
        <input type="search" [ngModel]="filtro()" (ngModelChange)="filtro.set($event)" placeholder="Buscar por seudónimo, cargo o canal" />
      </label>
      <span class="pequeno suave">{{ visibles().length }} de {{ lista().length }} servidores con consentimiento</span>
    </div>

    <section class="tarjeta tabla-tarjeta">
      <div class="tabla-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col" class="check"><input type="checkbox" aria-label="Seleccionar todos" [checked]="todos()" (change)="alternarTodos()" /></th>
              <th scope="col">Servidor público</th>
              <th scope="col">Canal</th>
              <th scope="col">Avance</th>
              <th scope="col">Brecha principal</th>
              <th scope="col" class="der">Acción</th>
            </tr>
          </thead>
          <tbody>
            @for (s of visibles(); track s.id) {
              <tr [class.marcada]="marcados().has(s.id)">
                <td class="check"><input type="checkbox" [attr.aria-label]="'Seleccionar ' + s.alias" [checked]="marcados().has(s.id)" (change)="alternar(s.id)" /></td>
                <td>
                  <span class="persona"><span class="avatar" aria-hidden="true">{{ ini(s.alias) }}</span>
                    <span><strong>{{ s.alias }}</strong><span class="mini suave bloque">{{ s.cargo }}{{ s.certificado ? ' · Certificado' : '' }}</span></span>
                  </span>
                </td>
                <td>{{ nombreCanal(s.canal) }}</td>
                <td><strong [class]="colorAvance(s.avance)">{{ s.avance == null ? '—' : s.avance + '%' }}</strong></td>
                <td>
                  @if (s.brechaPrincipal; as b) {
                    <span class="chip" [class.rojo]="b.valor < 60" [class.amarillo]="b.valor >= 60">{{ b.nombre }} · {{ b.valor }}%</span>
                  } @else if (s.capacidades) {
                    <span class="chip verde">Sin brechas críticas</span>
                  } @else {
                    <span class="chip">Sin diagnóstico</span>
                  }
                  @if (s.asignacionesPendientes) { <span class="mini suave bloque">{{ s.asignacionesPendientes }} reto(s) pendiente(s)</span> }
                </td>
                <td class="der acciones">
                  <button class="secundario chico" (click)="verResultados(s)">Ver resultados</button>
                  <button class="secundario chico" (click)="abrirAsignar([s.id])">Asignar reto</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="vacio">{{ cargando() ? 'Cargando…' : 'No hay servidores con consentimiento para mostrar.' }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
    <p class="mini suave">Solo aparecen servidores que aceptaron el tratamiento de datos. Ves puntajes y avance, nunca el contenido de sus prácticas.</p>

    <!-- Diálogo: asignar reto -->
    <dialog #dlgAsignar class="dialogo" aria-labelledby="t-asignar">
      <form (ngSubmit)="asignar()">
        <div class="fila entre"><h2 id="t-asignar">Asignar reto</h2><button type="button" class="secundario chico" (click)="cerrarAsignar()" aria-label="Cerrar"><pc-icono nombre="cerrar" [tam]="18" /></button></div>
        <p class="pequeno suave">Para {{ destinatarios().length }} {{ destinatarios().length === 1 ? 'servidor' : 'servidores' }}. Lo verán en su campana de avisos y en "Recomendado para ti".</p>
        <fieldset class="tipo">
          <legend class="solo-lector">Tipo de reto</legend>
          <label><input type="radio" name="tipo" value="caso" [ngModel]="tipo()" (ngModelChange)="tipo.set($event); refId.set('')" /> Caso en Simulador IA</label>
          <label><input type="radio" name="tipo" value="capsula" [ngModel]="tipo()" (ngModelChange)="tipo.set($event); refId.set('')" /> Cápsula de microaprendizaje</label>
        </fieldset>
        <label for="ref">Actividad</label>
        <select id="ref" name="ref" [ngModel]="refId()" (ngModelChange)="refId.set($event)" required>
          <option value="" disabled>Elige una actividad…</option>
          @if (tipo() === 'caso') {
            @for (c of catalogo()?.casos ?? []; track c.id) { <option [value]="c.id">{{ c.titulo }} ({{ nombreCanal(c.canal) }})</option> }
          } @else {
            @for (c of catalogo()?.capsulas ?? []; track c.id) { <option [value]="c.id">{{ c.titulo }} · {{ nombreDimension[c.dimension] }}</option> }
          }
        </select>
        @if (sugerencia(); as s) { <p class="mini suave">Sugerencia: la brecha más frecuente del grupo es <strong>{{ s }}</strong>.</p> }
        <div class="fila fin">
          <button type="button" class="secundario" (click)="cerrarAsignar()">Cancelar</button>
          <button type="submit" class="rojo" [disabled]="!refId() || asignando()">{{ asignando() ? 'Asignando…' : 'Asignar' }}</button>
        </div>
      </form>
    </dialog>

    <!-- Diálogo: ver resultados -->
    <dialog #dlgResultados class="dialogo ancho" aria-labelledby="t-res">
      <div class="fila entre"><h2 id="t-res">Resultados{{ detalle() ? ' · ' + detalle()!.perfil.alias : '' }}</h2><button class="secundario chico" (click)="cerrarResultados()" aria-label="Cerrar"><pc-icono nombre="cerrar" [tam]="18" /></button></div>
      @if (detalle(); as d) {
        <p class="pequeno suave">{{ d.perfil.cargo }} · {{ nombreCanal(d.perfil.canal) }}</p>
        <div class="rejilla-3 resumen">
          <div class="kpi"><p class="rotulo">Nivel</p><p class="valor">{{ d.capacidades.nivel ?? '—' }}</p></div>
          <div class="kpi rojo"><p class="rotulo">Ruta</p><p class="valor">{{ d.ruta.avance }}%</p></div>
          <div class="kpi verde"><p class="rotulo">Promedio simulador</p><p class="valor">{{ d.progreso.promedioSimulador ?? '—' }}{{ d.progreso.promedioSimulador != null ? '%' : '' }}</p></div>
        </div>
        @for (k of dimensiones; track k) {
          <div class="dim">
            <div class="fila entre"><span>{{ nombreDimension[k] }}</span><strong>{{ d.capacidades.inicial?.[k] ?? '—' }}% → {{ d.capacidades.actual?.[k] ?? '—' }}%</strong></div>
            <div [class]="'barra ' + colorDimension[k]"><span [style.width.%]="d.capacidades.actual?.[k] ?? 0"></span></div>
          </div>
        }
        <p class="pequeno"><strong>Etapa actual:</strong> {{ etapa(d) }} · <strong>Retos:</strong> {{ d.logros.retosCompletados }} · <strong>Insignias:</strong> {{ d.logros.obtenidas }}</p>
        <p class="mini suave">{{ d.capacidades.explicacion }}</p>
      } @else {
        <p class="suave">{{ errorDetalle() || 'Cargando…' }}</p>
      }
    </dialog>
  `,
  styles: `
    .texto { flex: 1; min-width: 260px; }
    .filtro { width: auto; border-radius: 999px; }
    .herramientas { margin-bottom: 0.85rem; }
    .buscar { position: relative; display: flex; align-items: center; flex: 1; max-width: 420px; color: var(--color-texto-suave); }
    .buscar pc-icono { position: absolute; left: 0.85rem; }
    .buscar input { padding-left: 2.5rem; border-radius: 999px; }
    .check { width: 44px; }
    .check input { width: 18px; height: 18px; accent-color: var(--color-rojo); }
    tr.marcada td { background: var(--fondo-rojo); }
    .persona { display: flex; align-items: center; gap: 0.65rem; }
    .persona strong { color: var(--color-primario); }
    .avatar { width: 34px; height: 34px; border-radius: 50%; background: var(--fondo-azul); color: var(--color-primario); display: grid; place-items: center; font-size: 0.78rem; font-weight: 700; flex-shrink: 0; }
    .bloque { display: block; }
    .der { text-align: right; }
    .acciones { white-space: nowrap; }
    .acciones button { margin-left: 0.35rem; }
    .chico { min-height: 36px; padding: 0 0.85rem; font-size: 0.85rem; }
    .verde-txt { color: var(--color-verde); }
    .azul-txt { color: var(--color-azul); }
    .rojo-txt { color: var(--color-rojo); }
    .dialogo { width: min(520px, calc(100vw - 2rem)); border: 1px solid var(--color-borde); border-radius: var(--radio); padding: 1.5rem; }
    .dialogo.ancho { width: min(640px, calc(100vw - 2rem)); }
    .dialogo::backdrop { background: rgb(15 23 42 / 0.45); }
    .dialogo h2 { margin: 0; }
    .tipo { border: 0; padding: 0; margin: 1rem 0; display: flex; flex-direction: column; gap: 0.5rem; }
    .tipo label { display: flex; align-items: center; gap: 0.5rem; font-weight: 500; }
    .fin { justify-content: flex-end; margin-top: 1.25rem; }
    .resumen { margin: 1rem 0; }
    .resumen .valor { font-size: 1.3rem; }
    .dim { margin-bottom: 0.8rem; }
    .dim .fila { margin-bottom: 0.3rem; font-size: 0.9rem; }
  `,
})
export class ServidoresComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly dlgAsignar = viewChild.required<ElementRef<HTMLDialogElement>>('dlgAsignar');
  private readonly dlgResultados = viewChild.required<ElementRef<HTMLDialogElement>>('dlgResultados');

  readonly lista = signal<ServidorGestion[]>([]);
  readonly entidades = signal<ResumenEntidad['entidades']>([]);
  readonly entidad = signal<number | null>(null);
  readonly filtro = signal('');
  readonly marcados = signal<Set<number>>(new Set());
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly aviso = signal('');

  readonly catalogo = signal<CatalogoRetos | null>(null);
  readonly destinatarios = signal<number[]>([]);
  readonly tipo = signal<'caso' | 'capsula'>('caso');
  readonly refId = signal('');
  readonly asignando = signal(false);

  readonly detalle = signal<ResumenCuida | null>(null);
  readonly errorDetalle = signal('');

  readonly dimensiones = DIMENSIONES;
  readonly nombreDimension = NOMBRE_DIMENSION;
  readonly colorDimension = COLOR_DIMENSION;
  readonly ini = iniciales;
  readonly esDireccion = computed(() => this.auth.usuario()?.rol === 'direccion_calidad');

  readonly visibles = computed(() => {
    const f = this.filtro().trim().toLowerCase();
    if (!f) return this.lista();
    return this.lista().filter((s) => `${s.alias} ${s.cargo} ${this.nombreCanal(s.canal)}`.toLowerCase().includes(f));
  });
  readonly seleccion = computed(() => [...this.marcados()]);
  readonly todos = computed(() => this.visibles().length > 0 && this.visibles().every((s) => this.marcados().has(s.id)));
  readonly sugerencia = computed(() => {
    const ids = new Set(this.destinatarios());
    const conteo = new Map<string, number>();
    for (const s of this.lista()) if (ids.has(s.id) && s.brechaPrincipal) conteo.set(s.brechaPrincipal.nombre, (conteo.get(s.brechaPrincipal.nombre) ?? 0) + 1);
    return [...conteo.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  });

  constructor() {
    if (this.esDireccion()) {
      this.api.gestionEntidad().subscribe({
        next: (r) => {
          this.entidades.set(r.entidades);
          this.entidad.set(r.entidad?.id ?? null);
          this.cargar();
        },
        error: (e) => this.error.set(mensajeError(e)),
      });
    } else {
      this.cargar();
    }
    this.api.catalogo().subscribe({ next: (c) => this.catalogo.set(c) });
  }

  cargar() {
    this.cargando.set(true);
    this.marcados.set(new Set());
    this.api.servidores(this.entidad()).subscribe({
      next: (l) => {
        this.lista.set(l);
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.cargando.set(false);
      },
    });
  }

  alternar(id: number) {
    this.marcados.update((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  alternarTodos() {
    const todos = this.todos();
    this.marcados.update((m) => {
      const n = new Set(m);
      for (const s of this.visibles()) {
        if (todos) n.delete(s.id);
        else n.add(s.id);
      }
      return n;
    });
  }

  abrirAsignar(ids: number[]) {
    if (!ids.length) return;
    this.destinatarios.set(ids);
    this.refId.set('');
    this.aviso.set('');
    this.dlgAsignar().nativeElement.showModal();
  }

  cerrarAsignar() {
    this.dlgAsignar().nativeElement.close();
  }

  asignar() {
    if (!this.refId()) return;
    this.asignando.set(true);
    this.api.asignar(this.destinatarios(), this.tipo(), this.refId()).subscribe({
      next: (r) => {
        this.asignando.set(false);
        this.cerrarAsignar();
        this.aviso.set(`Asignaste "${r.titulo}" a ${r.asignadas} ${r.asignadas === 1 ? 'servidor' : 'servidores'}.` + (r.omitidas ? ` ${r.omitidas} no se pudieron asignar (sin consentimiento o de otra entidad).` : ''));
        this.cargar();
      },
      error: (e) => {
        this.asignando.set(false);
        this.error.set(mensajeError(e));
        this.cerrarAsignar();
      },
    });
  }

  verResultados(s: ServidorGestion) {
    this.detalle.set(null);
    this.errorDetalle.set('');
    this.dlgResultados().nativeElement.showModal();
    this.api.resumenServidor(s.id).subscribe({ next: (d) => this.detalle.set(d), error: (e) => this.errorDetalle.set(mensajeError(e)) });
  }

  cerrarResultados() {
    this.dlgResultados().nativeElement.close();
  }

  etapa(d: ResumenCuida) {
    const e = d.ruta.etapas.find((x) => x.estado === 'En curso');
    return e ? `${e.numero}. ${e.nombre} (${e.avance}%)` : 'Ruta completada';
  }

  nombreCanal(c: string) {
    return NOMBRE_CANAL[c] ?? c;
  }

  colorAvance(v: number | null) {
    return v == null ? '' : v >= 75 ? 'verde-txt' : v >= 60 ? 'azul-txt' : 'rojo-txt';
  }
}

