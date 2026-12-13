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
        <div class="fila">
          <label class="fila">Tipo
            <select #tipo style="width: auto"><option value="asistencia">Asistencia</option><option value="pruebas">Pruebas</option></select>
          </label>
          <input #archivo type="file" accept=".csv,text/csv" style="flex: 1 1 200px; min-width: 0; max-width: 100%;" />
          <button (click)="subir(tipo.value, archivo.files)">Cargar</button>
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
})
export class AdminComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  readonly casos = signal<CasoAdmin[]>([]);
  readonly pruebas = signal<Record<string, { aprueba: boolean; motivo: string; buena: { total: number }; mala: { total: number } }>>({});
  readonly carga = signal<ResultadoCarga | null>(null);
  readonly cargas = signal<CargaRegistrada[]>([]);
  readonly error = signal('');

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

  subir(tipo: string, archivos: FileList | null) {
    const f = archivos?.[0];
    if (!f) return this.error.set('Elige un archivo CSV.');
    this.error.set('');
    this.api.importarCsv(tipo as 'asistencia' | 'pruebas', f).subscribe({
      next: (r) => {
        this.carga.set(r);
        this.verCargas();
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
