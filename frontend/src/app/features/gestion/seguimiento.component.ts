import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { fechaCorta } from '../../core/cuida.store';
import { Seguimiento } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

/** Seguimiento de los retos asignados: cumplido cuando el servidor practica el caso o completa la cápsula después de la asignación. */
@Component({
  selector: 'pc-seguimiento',
  imports: [RouterLink, IconoComponent],
  template: `
    <section class="tarjeta cabecera-pagina">
      <div>
        <h1>Asignación y seguimiento de retos</h1>
        <p>Revisa qué retos asignados ya se cumplieron y cuáles siguen pendientes.</p>
      </div>
      <a class="boton rojo" routerLink="/gestion/servidores"><pc-icono nombre="portapapeles" [tam]="18" /> Asignar nuevo reto</a>
    </section>

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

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
  `,
  styles: `
    .resumen { margin-bottom: var(--espacio); }
    .pestanas { display: inline-flex; gap: 0.25rem; padding: 0.25rem; border: 1px solid var(--color-borde); border-radius: 14px; background: var(--color-superficie); margin-bottom: 0.85rem; }
    .pestanas button { background: transparent; color: var(--color-primario); border-radius: 10px; min-height: 38px; }
    .pestanas button.activa { background: var(--color-boton-primario); color: #fff; }
  `,
})
export class SeguimientoComponent {
  private readonly api = inject(ApiService);
  readonly s = signal<Seguimiento | null>(null);
  readonly error = signal('');
  readonly filtro = signal<'todos' | 'pendientes' | 'cumplidos'>('todos');
  readonly fecha = fechaCorta;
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

  constructor() {
    this.api.seguimiento().subscribe({ next: (s) => this.s.set(s), error: (e) => this.error.set(mensajeError(e)) });
  }
}
