import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService, mensajeError } from '../../core/auth';
import { fechaCorta } from '../../core/cuida.store';
import { CatalogoRetos, NOMBRE_DIMENSION, Seguimiento, ServidorGestion, WikiDoc } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

type CarpetaDrive = 'todos' | 'documentos' | 'casos' | 'capsulas';

interface ItemDrive {
  uid: string;
  id: string;
  categoria: 'documento' | 'caso' | 'capsula';
  titulo: string;
  subtitulo: string;
  estado?: string;
  icono: string;
  color: 'azul' | 'amarillo' | 'verde';
}

/** Seguimiento de retos + ventana tipo Google Drive para cargar documentos y asignar nuevos retos. */
@Component({
  selector: 'pc-seguimiento',
  imports: [RouterLink, FormsModule, IconoComponent],
  template: `
    <section class="tarjeta cabecera-pagina">
      <div>
        <h1>Asignación y seguimiento de retos</h1>
        <p>Revisa qué retos asignados ya se cumplieron, carga documentos de apoyo y asigna nuevas actividades.</p>
      </div>
      <div class="fila">
        <a class="boton secundario" routerLink="/gestion/servidores">
          <pc-icono nombre="usuarios" [tam]="17" /> Ver servidores
        </a>
        <button type="button" class="rojo" (click)="abrirDrive()">
          <pc-icono nombre="portapapeles" [tam]="18" /> Asignar nuevo reto
        </button>
      </div>
    </section>

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (mensajeOk()) {
      <p class="tarjeta exito aviso-ok" role="status">
        <pc-icono nombre="checkCirculo" [tam]="18" /> {{ mensajeOk() }}
      </p>
    }

    @if (s(); as s) {
      <div class="rejilla-3 resumen">
        <div class="kpi"><p class="rotulo">Retos asignados</p><p class="valor">{{ s.total }}</p></div>
        <div class="kpi verde"><p class="rotulo">Cumplidos</p><p class="valor">{{ s.cumplidas }}</p></div>
        <div class="kpi rojo"><p class="rotulo">Tasa de cumplimiento</p><p class="valor">{{ s.total ? ((s.cumplidas / s.total) * 100).toFixed(0) : 0 }}%</p></div>
      </div>

      <div class="pestanas" role="tablist" aria-label="Filtrar por estado">
        @for (f of filtros; track f.valor) {
          <button role="tab" [attr.aria-selected]="filtro() === f.valor" [class.activa]="filtro() === f.valor" (click)="filtro.set(f.valor)">{{ f.texto }}</button>
        }
      </div>

      <section class="tarjeta tabla-tarjeta">
        <div class="tabla-scroll">
          <table>
            <thead><tr><th scope="col">Servidor</th><th scope="col">Reto</th><th scope="col">Tipo</th><th scope="col">Asignado</th><th scope="col">Estado</th></tr></thead>
            <tbody>
              @for (a of filas(); track a.id) {
                <tr>
                  <td class="negrita">{{ a.alias }}</td>
                  <td>{{ a.titulo }}</td>
                  <td><span class="chip" [class.amarillo]="a.tipo === 'caso'" [class.azul]="a.tipo === 'capsula'">{{ a.tipo === 'caso' ? 'Simulador IA' : 'Cápsula' }}</span></td>
                  <td class="mono">{{ fecha(a.fecha) }}</td>
                  <td><span class="chip" [class.verde]="a.cumplida" [class.rojo]="!a.cumplida">{{ a.cumplida ? 'Cumplido' : 'Pendiente' }}</span></td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="vacio">No hay retos en este estado.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    } @else if (!error()) {
      <p class="suave">Cargando…</p>
    }

    <!-- Ventana modal estilo Google Drive consistente con SAVIA -->
    <dialog #dlgDrive class="drive-modal" aria-labelledby="titulo-drive">
      <div class="franja-bogota" aria-hidden="true"></div>

      <header class="drive-top">
        <div class="fila" style="gap: 0.65rem;">
          <span class="drive-logo"><pc-icono nombre="documento" [tam]="20" /></span>
          <div>
            <h2 id="titulo-drive">Unidad SAVIA · Documentos y asignación de retos</h2>
            <p class="mini suave">Carga protocolos o guías de servicio y asigna retos focalizados a tu equipo.</p>
          </div>
        </div>
        <div class="fila" style="gap: 0.5rem;">
          <div class="drive-buscar">
            <pc-icono nombre="buscar" [tam]="16" />
            <input
              type="search"
              [ngModel]="busquedaDrive()"
              (ngModelChange)="busquedaDrive.set($event)"
              placeholder="Buscar en la unidad…"
              aria-label="Buscar documentos o retos"
            />
          </div>
          <button
            type="button"
            class="secundario btn-vista"
            (click)="vistaLista.set(!vistaLista())"
            [attr.title]="vistaLista() ? 'Cambiar a cuadrícula' : 'Cambiar a lista'"
          >
            <pc-icono [nombre]="vistaLista() ? 'tablero' : 'menu'" [tam]="17" />
          </button>
          <button type="button" class="secundario cerrar-btn" (click)="cerrarDrive()" aria-label="Cerrar ventana">
            <pc-icono nombre="cerrar" [tam]="17" />
          </button>
        </div>
      </header>

      <div class="drive-cuerpo">
        <!-- Barra lateral tipo Google Drive -->
        <aside class="drive-lateral">
          <button type="button" class="rojo btn-nuevo" (click)="panelSubida.set(!panelSubida())">
            <pc-icono nombre="descargar" [tam]="17" /> {{ panelSubida() ? 'Cerrar carga' : '+ Nuevo documento' }}
          </button>

          <nav class="drive-carpetas" aria-label="Carpetas de recursos">
            <button type="button" [class.activa]="carpeta() === 'todos'" (click)="carpeta.set('todos')">
              <pc-icono nombre="tablero" [tam]="17" /> <span>Mi unidad</span> <span class="mono">{{ conteos().todos }}</span>
            </button>
            <button type="button" [class.activa]="carpeta() === 'documentos'" (click)="carpeta.set('documentos')">
              <pc-icono nombre="documento" [tam]="17" /> <span>Documentos</span> <span class="mono">{{ conteos().documentos }}</span>
            </button>
            <button type="button" [class.activa]="carpeta() === 'casos'" (click)="carpeta.set('casos')">
              <pc-icono nombre="chat" [tam]="17" /> <span>Simulador IA</span> <span class="mono">{{ conteos().casos }}</span>
            </button>
            <button type="button" [class.activa]="carpeta() === 'capsulas'" (click)="carpeta.set('capsulas')">
              <pc-icono nombre="libro" [tam]="17" /> <span>Cápsulas</span> <span class="mono">{{ conteos().capsulas }}</span>
            </button>
          </nav>

          <div class="drive-info-caja mini suave">
            <p class="negrita" style="margin: 0 0 0.25rem; color: var(--color-primario);">Integración RAG activa</p>
            Los documentos aprobados aquí alimentan de inmediato al Asistente y al Consejero IA.
          </div>
        </aside>

        <!-- Área principal de archivos y carga Drag & Drop -->
        <div
          class="drive-contenido"
          [class.arrastrando]="arrastrando()"
          (dragover)="alArrastrar($event, true)"
          (dragleave)="alArrastrar($event, false)"
          (drop)="alSoltarArchivo($event)"
        >
          @if (errorModal()) { <p class="error pequeno" role="alert">{{ errorModal() }}</p> }

          @if (panelSubida()) {
            <form class="zona-carga" (ngSubmit)="guardarDocumento()">
              <div class="dropzone" (click)="inputArchivo.click()">
                <input
                  #inputArchivo
                  type="file"
                  accept=".txt,.md,.csv,.json,.pdf"
                  hidden
                  (change)="alElegirArchivo($event)"
                />
                <span class="drop-ico"><pc-icono nombre="documento" [tam]="24" /></span>
                <div>
                  <p class="negrita" style="margin: 0;">
                    {{ nombreArchivo() || 'Arrastra un documento aquí o haz clic para seleccionarlo' }}
                  </p>
                  <p class="mini suave" style="margin: 0.15rem 0 0;">
                    Formatos soportados: .md, .txt, .json, .csv o referencia .pdf (máx. 8.000 caracteres)
                  </p>
                </div>
              </div>

              <div class="rejilla-2 campos-doc">
                <div>
                  <label for="doc-titulo">Título del documento o protocolo</label>
                  <input id="doc-titulo" name="titulo" [(ngModel)]="docTitulo" required maxlength="150" placeholder="Ej.: Guía de atención en ventanilla única" />
                </div>
                <div>
                  <label for="doc-fuente">Fuente institucional</label>
                  <input id="doc-fuente" name="fuente" [(ngModel)]="docFuente" required maxlength="200" placeholder="Ej.: Secretaría General · Manual V3" />
                </div>
              </div>

              <div>
                <label for="doc-etiquetas">Etiquetas clave (separadas por coma)</label>
                <input id="doc-etiquetas" name="etiquetas" [(ngModel)]="docEtiquetas" placeholder="Ej.: pqrsd, ventanilla, prioridad, adres" />
              </div>

              <div>
                <label for="doc-contenido">Contenido del documento (extraído automáticamente o editable)</label>
                <textarea
                  id="doc-contenido"
                  name="contenido"
                  rows="4"
                  [(ngModel)]="docContenido"
                  required
                  minlength="20"
                  maxlength="8000"
                  placeholder="Pega o revisa aquí los lineamientos clave del documento..."
                ></textarea>
              </div>

              <div class="fila entre">
                <span class="mini suave">
                  {{ auth.tieneRol('direccion_calidad') ? 'Se publicará aprobado de inmediato.' : 'Se guardará como borrador para revisión de Dirección.' }}
                </span>
                <div class="fila">
                  <button type="button" class="secundario" (click)="panelSubida.set(false)">Cancelar</button>
                  <button type="submit" class="rojo" [disabled]="subiendoDoc() || docTitulo.trim().length < 3 || docContenido.trim().length < 20">
                    <pc-icono nombre="check" [tam]="16" /> {{ subiendoDoc() ? 'Guardando…' : 'Guardar en la unidad' }}
                  </button>
                </div>
              </div>
            </form>
          }

          <div class="fila entre miga-barra">
            <span class="pequeno negrita">{{ etiquetaCarpeta() }} ({{ itemsFiltrados().length }})</span>
            @if (!panelSubida()) {
              <span class="mini suave">Tip: puedes arrastrar archivos .md o .txt directamente a esta ventana</span>
            }
          </div>

          @if (!vistaLista()) {
            <div class="drive-grid">
              @for (it of itemsFiltrados(); track it.uid) {
                <article
                  class="drive-card"
                  [class.seleccionada]="esSeleccionado(it)"
                  (click)="seleccionarItem(it)"
                  tabindex="0"
                  (keydown.enter)="seleccionarItem(it)"
                >
                  <div class="fila entre">
                    <span [class]="'drive-icono ' + it.color"><pc-icono [nombre]="it.icono" [tam]="19" /></span>
                    <div class="fila" style="gap: 0.35rem;">
                      @if (it.categoria === 'documento' && it.estado !== 'aprobado' && auth.tieneRol('direccion_calidad')) {
                        <button type="button" class="chip verde btn-aprobar" (click)="aprobarDoc(it.id, $event)">
                          <pc-icono nombre="check" [tam]="12" /> Aprobar
                        </button>
                      } @else if (it.estado) {
                        <span class="chip" [class.verde]="it.estado === 'aprobado'" [class.amarillo]="it.estado !== 'aprobado'">
                          {{ it.estado }}
                        </span>
                      }
                    </div>
                  </div>
                  <h3 class="drive-card-titulo">{{ it.titulo }}</h3>
                  <p class="mini suave drive-card-sub">{{ it.subtitulo }}</p>
                </article>
              } @empty {
                <p class="vacio" style="grid-column: 1 / -1;">No se encontraron elementos en esta carpeta.</p>
              }
            </div>
          } @else {
            <div class="tabla-scroll">
              <table class="drive-lista">
                <thead><tr><th>Nombre</th><th>Tipo</th><th>Detalle</th><th>Estado</th></tr></thead>
                <tbody>
                  @for (it of itemsFiltrados(); track it.uid) {
                    <tr [class.seleccionada]="esSeleccionado(it)" (click)="seleccionarItem(it)">
                      <td class="negrita">
                        <span class="fila" style="gap: 0.5rem;">
                          <span [class]="'drive-icono chico ' + it.color"><pc-icono [nombre]="it.icono" [tam]="15" /></span>
                          {{ it.titulo }}
                        </span>
                      </td>
                      <td>{{ it.categoria === 'documento' ? 'Documento' : it.categoria === 'caso' ? 'Simulador IA' : 'Cápsula' }}</td>
                      <td class="pequeno suave">{{ it.subtitulo }}</td>
                      <td>
                        @if (it.estado) {
                          <span class="chip" [class.verde]="it.estado === 'aprobado'" [class.amarillo]="it.estado !== 'aprobado'">{{ it.estado }}</span>
                        } @else {
                          <span class="chip azul">Asignable</span>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </div>
      </div>

      <!-- Barra inferior de asignación rápida -->
      <footer class="drive-pie">
        <div class="drive-pie-campos">
          <div class="campo-pie">
            <label for="sel-reto">Reto a asignar</label>
            <select id="sel-reto" [ngModel]="retoClave()" (ngModelChange)="alCambiarRetoSelect($event)">
              <option value="" disabled>Selecciona un caso o cápsula de la unidad…</option>
              <optgroup label="Simulador IA (Casos)">
                @for (c of catalogo()?.casos ?? []; track c.id) {
                  <option [value]="'caso:' + c.id">{{ c.titulo }} ({{ c.canal }})</option>
                }
              </optgroup>
              <optgroup label="Cápsulas de microaprendizaje">
                @for (c of catalogo()?.capsulas ?? []; track c.id) {
                  <option [value]="'capsula:' + c.id">{{ c.titulo }} · {{ nombreDimension[c.dimension] }}</option>
                }
              </optgroup>
            </select>
          </div>

          <div class="campo-pie">
            <label for="sel-grupo">Destinatarios ({{ destinatariosIds().length }} servidores)</label>
            <select id="sel-grupo" [ngModel]="grupoDestino()" (ngModelChange)="grupoDestino.set($event)">
              <option value="todos">Todos los servidores con consentimiento ({{ servidores().length }})</option>
              <option value="presencial">Solo canal presencial</option>
              <option value="telefonico">Solo canal telefónico</option>
              <option value="chat">Solo canal chat</option>
            </select>
          </div>
        </div>

        <div class="fila">
          <button type="button" class="secundario" (click)="cerrarDrive()">Cancelar</button>
          <button
            type="button"
            class="rojo"
            [disabled]="!retoClave() || !destinatariosIds().length || asignando()"
            (click)="confirmarAsignacion()"
          >
            <pc-icono nombre="check" [tam]="16" /> {{ asignando() ? 'Asignando…' : 'Asignar reto (' + destinatariosIds().length + ')' }}
          </button>
        </div>
      </footer>
    </dialog>
  `,
  styles: `
    .resumen { margin-bottom: var(--espacio); }
    .aviso-ok { display: flex; align-items: center; gap: 0.55rem; background: var(--fondo-verde); border-color: var(--borde-verde); }
    .pestanas { display: inline-flex; gap: 0.25rem; padding: 0.25rem; border: 1px solid var(--color-borde); border-radius: 14px; background: var(--color-superficie); margin-bottom: 0.85rem; }
    .pestanas button { background: transparent; color: var(--color-primario); border-radius: 10px; min-height: 38px; }
    .pestanas button.activa { background: var(--color-boton-primario); color: #fff; }

    /* Modal estilo Google Drive con tokens SAVIA */
    .drive-modal {
      position: relative;
      width: min(1040px, calc(100vw - 1.5rem));
      max-height: 90vh;
      padding: 0;
      border: 1px solid var(--color-borde);
      border-radius: var(--radio);
      background: var(--color-superficie);
      color: var(--color-texto);
      box-shadow: var(--sombra-panel);
      overflow: hidden;
    }
    .drive-modal[open] {
      display: flex;
      flex-direction: column;
    }
    .drive-modal::backdrop { background: rgb(15 23 42 / 0.58); backdrop-filter: blur(3px); }
    .franja-bogota { height: 5px; width: 100%; background: var(--bandera-bogota); flex-shrink: 0; }

    .drive-top {
      display: flex; align-items: center; justify-content: space-between; gap: 0.85rem; flex-wrap: wrap;
      padding: 0.9rem 1.25rem; border-bottom: 1px solid var(--color-borde); flex-shrink: 0;
    }
    .drive-top h2 { margin: 0; font-size: 1.08rem; }
    .drive-top p { margin: 0; }
    .drive-logo {
      width: 38px; height: 38px; border-radius: 10px;
      background: var(--fondo-amarillo); color: var(--texto-amarillo); border: 1px solid var(--borde-amarillo);
      display: grid; place-items: center; flex-shrink: 0;
    }
    .drive-buscar {
      position: relative; display: flex; align-items: center; min-width: 220px; color: var(--color-texto-suave);
    }
    .drive-buscar pc-icono { position: absolute; left: 0.75rem; pointer-events: none; }
    .drive-buscar input {
      border-radius: 999px; padding-left: 2.25rem; min-height: 36px; font-size: 0.88rem;
      background: var(--color-fondo);
    }
    .btn-vista, .cerrar-btn { min-height: 36px; width: 36px; padding: 0; }

    .drive-cuerpo {
      display: grid; grid-template-columns: 220px minmax(0, 1fr);
      flex: 1; min-height: 0; overflow: hidden;
    }
    .drive-lateral {
      padding: 1rem 0.85rem; border-right: 1px solid var(--color-borde);
      background: var(--color-superficie-alt);
      display: flex; flex-direction: column; gap: 0.85rem; overflow-y: auto;
    }
    .btn-nuevo { width: 100%; border-radius: 12px; box-shadow: var(--sombra); }
    .drive-carpetas { display: flex; flex-direction: column; gap: 0.2rem; }
    .drive-carpetas button {
      width: 100%; justify-content: flex-start; gap: 0.6rem; padding: 0 0.75rem; min-height: 38px;
      border-radius: 999px; background: transparent; color: var(--color-texto); font-weight: 500; font-size: 0.88rem;
    }
    .drive-carpetas button span:nth-child(2) { flex: 1; text-align: left; }
    .drive-carpetas button:hover { background: var(--fondo-gris); }
    .drive-carpetas button.activa {
      background: var(--fondo-azul); color: var(--color-azul); border-color: var(--borde-azul); font-weight: 700;
    }
    .drive-info-caja {
      margin-top: auto; padding: 0.7rem 0.8rem; border-radius: 10px;
      background: var(--color-superficie); border: 1px solid var(--color-borde);
    }

    .drive-contenido {
      padding: 1rem 1.25rem; overflow-y: auto; min-height: 320px;
      transition: background 0.15s;
    }
    .drive-contenido.arrastrando {
      background: var(--fondo-azul);
      outline: 2px dashed var(--color-azul);
      outline-offset: -8px;
    }

    .zona-carga {
      padding: 1rem; margin-bottom: 1rem; border-radius: 12px;
      background: var(--color-superficie-alt); border: 1px solid var(--color-borde);
      display: flex; flex-direction: column; gap: 0.75rem;
    }
    .dropzone {
      display: flex; align-items: center; gap: 0.85rem;
      padding: 0.95rem 1.1rem; border-radius: 10px; cursor: pointer;
      border: 2px dashed var(--borde-azul); background: var(--fondo-azul);
    }
    .drop-ico {
      width: 42px; height: 42px; border-radius: 10px;
      background: var(--color-superficie); color: var(--color-azul);
      display: grid; place-items: center; flex-shrink: 0;
    }
    .campos-doc { gap: 0.75rem; }

    .miga-barra { margin-bottom: 0.75rem; }
    .drive-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 0.75rem;
    }
    .drive-card {
      padding: 0.85rem 0.95rem; border-radius: 12px; cursor: pointer;
      background: var(--color-superficie); border: 1.5px solid var(--color-borde);
      display: flex; flex-direction: column; gap: 0.45rem;
      transition: border-color 0.15s, background 0.15s, transform 0.12s;
    }
    .drive-card:hover { background: var(--color-superficie-alt); border-color: var(--color-azul); transform: translateY(-1px); }
    .drive-card.seleccionada {
      background: var(--fondo-amarillo); border-color: var(--color-rojo-vivo);
      box-shadow: 0 0 0 2px rgb(215 40 30 / 0.18);
    }
    .drive-icono {
      width: 34px; height: 34px; border-radius: 9px;
      display: inline-grid; place-items: center; flex-shrink: 0;
    }
    .drive-icono.chico { width: 26px; height: 26px; border-radius: 7px; }
    .drive-icono.azul { background: var(--fondo-azul); color: var(--color-azul); }
    .drive-icono.amarillo { background: var(--fondo-amarillo); color: var(--texto-amarillo); }
    .drive-icono.verde { background: var(--fondo-verde); color: var(--color-verde); }
    .drive-card-titulo { margin: 0.15rem 0 0; font-size: 0.92rem; line-height: 1.3; color: var(--color-primario); }
    .drive-card-sub { margin: 0; }
    .btn-aprobar { min-height: 24px; padding: 0.1rem 0.55rem; cursor: pointer; }

    .drive-lista tr { cursor: pointer; }
    .drive-lista tr:hover td { background: var(--color-superficie-alt); }
    .drive-lista tr.seleccionada td { background: var(--fondo-amarillo); }

    .drive-pie {
      display: flex; align-items: flex-end; justify-content: space-between; gap: 1rem; flex-wrap: wrap;
      padding: 0.85rem 1.25rem; border-top: 1px solid var(--color-borde);
      background: var(--color-superficie-alt); flex-shrink: 0;
    }
    .drive-pie-campos { display: flex; gap: 0.75rem; flex: 1; flex-wrap: wrap; min-width: 240px; }
    .campo-pie { flex: 1; min-width: 200px; }
    .campo-pie label { font-size: 0.78rem; margin-bottom: 0.2rem; }
    .campo-pie select { min-height: 38px; font-size: 0.88rem; }

    @media (max-width: 780px) {
      .drive-cuerpo { grid-template-columns: 1fr; }
      .drive-lateral { border-right: 0; border-bottom: 1px solid var(--color-borde); padding: 0.75rem; }
      .drive-carpetas { flex-direction: row; overflow-x: auto; }
      .drive-carpetas button { width: auto; white-space: nowrap; }
      .drive-info-caja { display: none; }
    }
  `,
})
export class SeguimientoComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly dlgDrive = viewChild.required<ElementRef<HTMLDialogElement>>('dlgDrive');

  readonly s = signal<Seguimiento | null>(null);
  readonly error = signal('');
  readonly mensajeOk = signal('');
  readonly filtro = signal<'todos' | 'pendientes' | 'cumplidos'>('todos');
  readonly fecha = fechaCorta;
  readonly nombreDimension = NOMBRE_DIMENSION;

  // Estado de la unidad tipo Google Drive
  readonly docs = signal<WikiDoc[]>([]);
  readonly catalogo = signal<CatalogoRetos | null>(null);
  readonly servidores = signal<ServidorGestion[]>([]);
  readonly carpeta = signal<CarpetaDrive>('todos');
  readonly busquedaDrive = signal('');
  readonly vistaLista = signal(false);
  readonly panelSubida = signal(false);
  readonly arrastrando = signal(false);
  readonly subiendoDoc = signal(false);
  readonly asignando = signal(false);
  readonly errorModal = signal('');

  // Selección y formulario de carga
  readonly docSeleccionadoId = signal('');
  readonly retoClave = signal('');
  readonly grupoDestino = signal<'todos' | 'presencial' | 'telefonico' | 'chat'>('todos');
  readonly nombreArchivo = signal('');
  docTitulo = '';
  docFuente = 'Secretaría General · Alcaldía Mayor de Bogotá';
  docEtiquetas = '';
  docContenido = '';

  readonly filtros = [
    { valor: 'todos' as const, texto: 'Todos' },
    { valor: 'pendientes' as const, texto: 'Pendientes' },
    { valor: 'cumplidos' as const, texto: 'Cumplidos' },
  ];

  readonly filas = computed(() => {
    const l = this.s()?.asignaciones ?? [];
    const f = this.filtro();
    return f === 'todos' ? l : l.filter((a) => a.cumplida === (f === 'cumplidos'));
  });

  readonly todosItems = computed<ItemDrive[]>(() => {
    const d = this.docs().map<ItemDrive>((w) => ({
      uid: `doc:${w.id}`,
      id: w.id,
      categoria: 'documento',
      titulo: w.titulo,
      subtitulo: w.fuente,
      estado: w.estado,
      icono: 'documento',
      color: 'azul',
    }));
    const casos = (this.catalogo()?.casos ?? []).map<ItemDrive>((c) => ({
      uid: `caso:${c.id}`,
      id: c.id,
      categoria: 'caso',
      titulo: c.titulo,
      subtitulo: `Simulador IA · Canal ${c.canal}`,
      icono: 'chat',
      color: 'amarillo',
    }));
    const caps = (this.catalogo()?.capsulas ?? []).map<ItemDrive>((c) => ({
      uid: `capsula:${c.id}`,
      id: c.id,
      categoria: 'capsula',
      titulo: c.titulo,
      subtitulo: `${c.tipo} · ${NOMBRE_DIMENSION[c.dimension]}`,
      icono: 'libro',
      color: 'verde',
    }));
    return [...d, ...casos, ...caps];
  });

  readonly conteos = computed(() => {
    const l = this.todosItems();
    return {
      todos: l.length,
      documentos: l.filter((x) => x.categoria === 'documento').length,
      casos: l.filter((x) => x.categoria === 'caso').length,
      capsulas: l.filter((x) => x.categoria === 'capsula').length,
    };
  });

  readonly itemsFiltrados = computed(() => {
    const carp = this.carpeta();
    const q = this.busquedaDrive().trim().toLowerCase();
    return this.todosItems().filter((it) => {
      const okCarpeta =
        carp === 'todos' ||
        (carp === 'documentos' && it.categoria === 'documento') ||
        (carp === 'casos' && it.categoria === 'caso') ||
        (carp === 'capsulas' && it.categoria === 'capsula');
      if (!okCarpeta) return false;
      if (!q) return true;
      return (it.titulo + ' ' + it.subtitulo).toLowerCase().includes(q);
    });
  });

  readonly etiquetaCarpeta = computed(() => {
    const mapa: Record<CarpetaDrive, string> = {
      todos: 'Mi unidad · Todos los recursos',
      documentos: 'Documentos y protocolos oficiales',
      casos: 'Casos del Simulador IA',
      capsulas: 'Cápsulas de microaprendizaje',
    };
    return mapa[this.carpeta()];
  });

  readonly destinatariosIds = computed(() => {
    const g = this.grupoDestino();
    const lista = this.servidores();
    return (g === 'todos' ? lista : lista.filter((s) => s.canal === g)).map((s) => s.id);
  });

  constructor() {
    this.recargarSeguimiento();
  }

  private recargarSeguimiento() {
    this.api.seguimiento().subscribe({ next: (s) => this.s.set(s), error: (e) => this.error.set(mensajeError(e)) });
  }

  abrirDrive() {
    this.errorModal.set('');
    this.mensajeOk.set('');
    this.cargarRecursosDrive();
    this.dlgDrive().nativeElement.showModal();
  }

  cerrarDrive() {
    this.dlgDrive().nativeElement.close();
  }

  private cargarRecursosDrive() {
    this.api.wiki(true).subscribe({ next: (d) => this.docs.set(d), error: (e) => this.errorModal.set(mensajeError(e)) });
    if (!this.catalogo()) {
      this.api.catalogo().subscribe({ next: (c) => this.catalogo.set(c), error: (e) => this.errorModal.set(mensajeError(e)) });
    }
    if (!this.servidores().length) {
      this.api.servidores().subscribe({ next: (sv) => this.servidores.set(sv), error: (e) => this.errorModal.set(mensajeError(e)) });
    }
  }

  seleccionarItem(it: ItemDrive) {
    if (it.categoria === 'caso' || it.categoria === 'capsula') {
      this.retoClave.set(`${it.categoria}:${it.id}`);
      this.docSeleccionadoId.set('');
    } else {
      this.docSeleccionadoId.set(it.id);
    }
  }

  esSeleccionado(it: ItemDrive): boolean {
    if (it.categoria === 'documento') return this.docSeleccionadoId() === it.id;
    return this.retoClave() === `${it.categoria}:${it.id}`;
  }

  alCambiarRetoSelect(valor: string) {
    this.retoClave.set(valor);
  }

  alArrastrar(ev: DragEvent, activo: boolean) {
    ev.preventDefault();
    this.arrastrando.set(activo);
  }

  alSoltarArchivo(ev: DragEvent) {
    ev.preventDefault();
    this.arrastrando.set(false);
    const f = ev.dataTransfer?.files?.[0];
    if (f) this.procesarArchivo(f);
  }

  alElegirArchivo(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    if (f) this.procesarArchivo(f);
    input.value = '';
  }

  private procesarArchivo(f: File) {
    this.panelSubida.set(true);
    this.nombreArchivo.set(f.name);
    const base = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (!this.docTitulo) {
      this.docTitulo = base.charAt(0).toUpperCase() + base.slice(1);
    }
    if (f.name.toLowerCase().endsWith('.pdf')) {
      if (!this.docContenido) {
        this.docContenido = `Referencia documental cargada desde "${f.name}". Resumen operativo del protocolo: escribe aquí los pasos clave que el equipo y el asistente IA deben aplicar.`;
      }
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result ?? '').trim();
      this.docContenido = txt.slice(0, 7900);
    };
    reader.readAsText(f, 'utf-8');
  }

  guardarDocumento() {
    const titulo = this.docTitulo.trim();
    const contenido = this.docContenido.trim();
    const fuente = this.docFuente.trim() || 'Secretaría General · Alcaldía Mayor de Bogotá';
    if (titulo.length < 3 || contenido.length < 20 || this.subiendoDoc()) return;

    const slug = titulo
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 42);
    const id = `doc-${slug || 'protocolo'}-${Date.now().toString(36).slice(-4)}`;
    const etiquetas = this.docEtiquetas
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 12);

    this.subiendoDoc.set(true);
    this.errorModal.set('');
    this.api.crearWiki({ id, titulo, contenido, fuente, etiquetas }).subscribe({
      next: () => {
        const finalizar = () => {
          this.subiendoDoc.set(false);
          this.panelSubida.set(false);
          this.carpeta.set('documentos');
          this.docSeleccionadoId.set(id);
          this.nombreArchivo.set('');
          this.docTitulo = '';
          this.docEtiquetas = '';
          this.docContenido = '';
          this.api.wiki(true).subscribe((d) => this.docs.set(d));
        };
        if (this.auth.tieneRol('direccion_calidad')) {
          this.api.aprobarWiki(id).subscribe({ next: finalizar, error: finalizar });
        } else {
          finalizar();
        }
      },
      error: (e) => {
        this.subiendoDoc.set(false);
        this.errorModal.set(mensajeError(e));
      },
    });
  }

  aprobarDoc(id: string, ev: Event) {
    ev.stopPropagation();
    this.api.aprobarWiki(id).subscribe({
      next: () => this.api.wiki(true).subscribe((d) => this.docs.set(d)),
      error: (e) => this.errorModal.set(mensajeError(e)),
    });
  }

  confirmarAsignacion() {
    const clave = this.retoClave();
    const ids = this.destinatariosIds();
    if (!clave || !ids.length || this.asignando()) return;

    const idx = clave.indexOf(':');
    const tipo = clave.slice(0, idx) as 'caso' | 'capsula';
    const refId = clave.slice(idx + 1);

    this.asignando.set(true);
    this.errorModal.set('');
    this.api.asignar(ids, tipo, refId).subscribe({
      next: (r) => {
        this.asignando.set(false);
        this.mensajeOk.set(`Reto "${r.titulo}" asignado a ${r.asignadas} servidores (${r.omitidas} ya lo tenían pendiente).`);
        this.recargarSeguimiento();
        this.cerrarDrive();
      },
      error: (e) => {
        this.asignando.set(false);
        this.errorModal.set(mensajeError(e));
      },
    });
  }
}
