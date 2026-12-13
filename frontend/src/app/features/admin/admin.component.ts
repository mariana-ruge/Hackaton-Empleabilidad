import { Component, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService, mensajeError } from '../../core/auth';
import { CasoAdmin } from '../../core/models';

/** Administración: casos (prueba buena vs mala) y carga de CSV de asistencia/pruebas. */
@Component({
  selector: 'pc-admin',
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
          @for (e of r.errores; track $index) { <p class="error pequeno">Fila {{ e.fila }}: {{ e.mensaje }}</p> }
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
  readonly carga = signal<{ filas: number; insertadas: number; certificadosNuevos: number; errores: Array<{ fila: number; mensaje: string }> } | null>(null);
  readonly error = signal('');

  constructor() {
    this.api.casos().subscribe({ next: (c) => this.casos.set(c), error: (e) => this.error.set(mensajeError(e)) });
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
    this.api.importarCsv(tipo as 'asistencia' | 'pruebas', f).subscribe({ next: (r) => this.carga.set(r), error: (e) => this.error.set(mensajeError(e)) });
  }
}
