import { DatePipe } from '@angular/common';
import { Component, effect, inject, signal, untracked } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService, mensajeError } from '../../core/auth';
import { CargaRegistrada, CasoAdmin, ResultadoCarga } from '../../core/models';

/** Administración: casos (prueba buena vs mala) y carga de CSV de asistencia/pruebas. */
@Component({
  selector: 'pc-admin',
  imports: [DatePipe],
  template: `
    <h1>Administrar</h1>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

    <section class="tarjeta tabla-tarjeta">
      <div class="tarjeta-titulo"><h2>Casos</h2></div>
      <div class="tabla-scroll">
        <table>
          <thead><tr><th>Caso</th><th>Canal</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            @for (c of casos(); track c.id) {
              <tr>
                <td>{{ c.titulo }}</td><td>{{ c.canal }}</td><td>{{ c.estado }}</td>
                <td><button class="secundario" (click)="probar(c.id)" [disabled]="!c.tienePrueba">Probar</button></td>
              </tr>
              @if (pruebas()[c.id]; as p) {
                <tr><td colspan="4" [class]="p.aprueba ? 'exito' : 'error'">Buena {{ p.buena.total }} vs mala {{ p.mala.total }} — {{ p.motivo }}</td></tr>
              }
            }
          </tbody>
        </table>
      </div>
    </section>

    @if (auth.tieneRol('direccion_calidad')) {
      <section class="tarjeta">
        <h2>Cargar CSV</h2>
        <p class="pequeno suave">Columnas: cuidador_id, fecha (AAAA-MM-DD), curso_id y, para pruebas, puntaje (0-100).</p>
        <div class="segmento" role="radiogroup" aria-label="Tipo de archivo">
          @for (t of tipos; track t.valor) {
            <button type="button" role="radio" [attr.aria-checked]="tipo() === t.valor" [class.activo]="tipo() === t.valor" (click)="tipo.set(t.valor)">
              {{ t.nombre }}
            </button>
          }
        </div>

        <input #archivo id="csv-archivo" type="file" accept=".csv,text/csv" class="oculto" (change)="elegir(archivo.files); archivo.value = ''" />
        @if (!archivoElegido()) {
          <label for="csv-archivo" class="zona" [class.arrastrando]="arrastrando()"
                 (dragover)="$event.preventDefault(); arrastrando.set(true)" (dragleave)="arrastrando.set(false)"
                 (drop)="$event.preventDefault(); arrastrando.set(false); elegir($event.dataTransfer?.files ?? null)">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            <strong>Arrastra tu archivo CSV aquí</strong>
            <span class="pequeno suave">o <span class="enlace">haz clic para buscarlo</span> · máximo un archivo .csv</span>
          </label>
        } @else {
          <div class="elegido">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/>
            </svg>
            <div class="elegido-info">
              <strong>{{ archivoElegido()!.name }}</strong>
              <span class="pequeno suave">{{ tamano(archivoElegido()!.size) }} · {{ tipo() === 'asistencia' ? 'Asistencia' : 'Pruebas' }}</span>
            </div>
            <label for="csv-archivo" class="secundario boton-chico">Cambiar</label>
            <button type="button" class="quitar" aria-label="Quitar archivo" (click)="archivoElegido.set(null)">✕</button>
          </div>
        }

        <div class="acciones">
          <button (click)="subir()" [disabled]="!archivoElegido() || subiendo()">{{ subiendo() ? 'Cargando…' : 'Cargar archivo' }}</button>
        </div>
        @if (carga(); as r) {
          <p class="exito">{{ r.insertadas }} de {{ r.filas }} filas cargadas. Nuevos certificados: {{ r.certificadosNuevos }}.</p>
          @if (r.duplicadas) {
            <p class="pequeno suave">{{ r.duplicadas }} {{ r.duplicadas === 1 ? 'fila ya existía' : 'filas ya existían' }} (mismo servidor, fecha y curso) y no se repitieron.</p>
          }
          @for (e of r.errores; track $index) { <p class="error pequeno">Fila {{ e.fila }}: {{ e.mensaje }}</p> }
        }
      </section>

      <section class="tarjeta tabla-tarjeta">
        <div class="tarjeta-titulo"><h2>Historial de cargas</h2></div>
        @if (cargas().length) {
          <div class="tabla-scroll">
            <table>
              <thead><tr><th>Fecha</th><th>Archivo</th><th>Tipo</th><th>Subido por</th><th>Filas</th><th>Cargadas</th><th>Repetidas</th><th>Con error</th><th>Certificados</th></tr></thead>
              <tbody>
                @for (k of cargas(); track k.id) {
                  <tr>
                    <td>{{ k.fecha | date: 'dd/MM/yyyy HH:mm' }}</td><td>{{ k.archivo }}</td><td>{{ k.tipo === 'asistencia' ? 'Asistencia' : 'Pruebas' }}</td>
                    <td>{{ k.usuario }}</td><td>{{ k.filas }}</td><td>{{ k.insertadas }}</td><td>{{ k.duplicadas }}</td><td>{{ k.rechazadas }}</td><td>{{ k.certificados }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="pequeno suave">Aún no se ha subido ningún archivo.</p>
        }
      </section>
    }
  `,
  styles: [`
    .oculto { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
    .segmento { display: inline-flex; gap: 4px; padding: 4px; margin: 4px 0 14px; border: 1px solid var(--color-borde); border-radius: 999px; background: var(--color-superficie-alt); }
    .segmento button { background: transparent; color: var(--color-texto-suave); border: 0; border-radius: 999px; padding: 6px 18px; min-height: 0; box-shadow: none; }
    .segmento button.activo { background: var(--color-primario); color: #fff; }
    .zona { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 28px 16px; text-align: center; cursor: pointer;
      border: 2px dashed var(--color-borde); border-radius: var(--radio); background: var(--color-superficie-alt); color: var(--color-texto); transition: border-color .15s, background .15s; }
    .zona svg { color: var(--color-primario); }
    .zona:hover, .zona.arrastrando { border-color: var(--color-primario); background: var(--fondo-azul); }
    .zona:focus-within { outline: 2px solid var(--color-primario); outline-offset: 2px; }
    .enlace { color: var(--color-primario); text-decoration: underline; }
    .elegido { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border: 1px solid var(--borde-verde); border-radius: var(--radio); background: var(--fondo-verde); }
    .elegido svg { color: var(--color-exito); flex: none; }
    .elegido-info { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .elegido-info strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .boton-chico { cursor: pointer; padding: 6px 14px; border-radius: 999px; border: 1px solid var(--color-borde); font-weight: 600; }
    .quitar { background: transparent; color: var(--color-texto-suave); border: 0; min-height: 0; padding: 6px 10px; box-shadow: none; }
    .quitar:hover { color: var(--color-peligro); }
    .acciones { display: flex; justify-content: flex-end; margin-top: 14px; }
  `],
})
export class AdminComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  readonly casos = signal<CasoAdmin[]>([]);
  readonly pruebas = signal<Record<string, { aprueba: boolean; motivo: string; buena: { total: number }; mala: { total: number } }>>({});
  readonly carga = signal<ResultadoCarga | null>(null);
  readonly cargas = signal<CargaRegistrada[]>([]);
  readonly error = signal('');
  readonly tipos = [
    { valor: 'asistencia', nombre: 'Asistencia' },
    { valor: 'pruebas', nombre: 'Pruebas' },
  ] as const;
  readonly tipo = signal<'asistencia' | 'pruebas'>('asistencia');
  readonly archivoElegido = signal<File | null>(null);
  readonly arrastrando = signal(false);
  readonly subiendo = signal(false);

  constructor() {
    this.api.casos().subscribe({ next: (c) => this.casos.set(c), error: (e) => this.error.set(mensajeError(e)) });
    // El usuario se carga después de iniciar la página: se espera a conocer su rol.
    effect(() => {
      if (this.auth.tieneRol('direccion_calidad')) untracked(() => this.verCargas());
    });
  }

  private verCargas() {
    this.api.cargas().subscribe({ next: (k) => this.cargas.set(k), error: (e) => this.error.set(mensajeError(e)) });
  }

  probar(id: string) {
    this.api.probarCaso(id).subscribe({
      next: (r) => this.pruebas.update((p) => ({ ...p, [id]: r })),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  elegir(archivos: FileList | null) {
    const f = archivos?.[0];
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) return this.error.set('El archivo debe ser .csv.');
    this.error.set('');
    this.carga.set(null);
    this.archivoElegido.set(f);
  }

  tamano(bytes: number) {
    return bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
  }

  subir() {
    const f = this.archivoElegido();
    if (!f) return this.error.set('Elige un archivo CSV.');
    this.error.set('');
    this.subiendo.set(true);
    this.api.importarCsv(this.tipo(), f).subscribe({
      next: (r) => {
        this.carga.set(r);
        this.archivoElegido.set(null);
        this.subiendo.set(false);
        this.verCargas();
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.subiendo.set(false);
      },
    });
  }
}
