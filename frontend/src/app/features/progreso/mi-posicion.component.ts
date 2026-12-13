import { Component, effect, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth';
import { Trayectoria } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

/**
 * Posición del servidor dentro de su entidad y de su entidad frente al Distrito (requisito 3 del reto).
 * Datos anónimos: el percentil solo se muestra con 5 o más personas y nunca se ven nombres.
 */
@Component({
  selector: 'pc-mi-posicion',
  imports: [IconoComponent],
  template: `
    <section class="tarjeta" aria-labelledby="mi-posicion-titulo">
      <div class="tarjeta-titulo">
        <h2 id="mi-posicion-titulo">Mi posición</h2>
        <span class="chip">Últimos 90 días · solo tú lo ves</span>
      </div>

      @if (t(); as t) {
        <div class="bloques">
          <div class="bloque">
            <p class="rotulo"><pc-icono nombre="usuario" [tam]="16" /> Dentro de mi entidad</p>
            @if (t.percentilEntidad != null) {
              <p class="valor">Superas al {{ t.percentilEntidad }} %</p>
              <p class="pequeno suave">de las personas de tu entidad en el puntaje promedio del simulador.</p>
              <div class="escala" role="img" [attr.aria-label]="'Tu posición: percentil ' + t.percentilEntidad + ' de 100'">
                <span class="marca" [style.left.%]="t.percentilEntidad"></span>
              </div>
              <div class="fila entre mini suave"><span>0</span><span>50</span><span>100</span></div>
              <p class="consejo">{{ consejoPercentil(t.percentilEntidad) }}</p>
            } @else {
              <p class="valor suave">Aún no disponible</p>
              <p class="pequeno suave">Se muestra cuando al menos 5 personas de tu entidad han practicado en el simulador, para proteger el anonimato.</p>
            }
          </div>

          <div class="bloque">
            <p class="rotulo"><pc-icono nombre="institucion" [tam]="16" /> Mi entidad frente al Distrito</p>
            @if (t.posicionEntidad.puesto != null) {
              <p class="valor">Puesto {{ t.posicionEntidad.puesto }} de {{ t.posicionEntidad.total }}</p>
              <p class="pequeno suave">entre las entidades con 5 o más personas practicando, por puntaje promedio.</p>
              <div class="puestos" role="img" [attr.aria-label]="'Puesto ' + t.posicionEntidad.puesto + ' de ' + t.posicionEntidad.total">
                @for (p of rango(t.posicionEntidad.total); track p) {
                  <span [class.mia]="p === t.posicionEntidad.puesto">{{ p }}</span>
                }
              </div>
            } @else {
              <p class="valor suave">Aún no disponible</p>
              <p class="pequeno suave">Tu entidad aparecerá en el ranking cuando al menos 5 personas practiquen en el periodo.</p>
            }
          </div>

          <div class="bloque">
            <p class="rotulo"><pc-icono nombre="usuarios" [tam]="16" /> Meta colectiva del mes</p>
            <p class="valor">{{ t.metaColectivaMes.practicas }} / {{ t.metaColectivaMes.meta }}</p>
            <p class="pequeno suave">prácticas de tu entidad este mes. Cada práctica tuya suma.</p>
            <div class="barra verde"><span [style.width.%]="t.metaColectivaMes.avance"></span></div>
            <p class="mini suave">{{ t.metaColectivaMes.avance }} % de la meta</p>
          </div>
        </div>
      } @else if (error()) {
        <p class="pequeno suave">No pudimos cargar tu posición en este momento.</p>
      } @else {
        <p class="pequeno suave">Cargando tu posición…</p>
      }
    </section>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    .tarjeta-titulo { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
    .tarjeta-titulo h2 { margin: 0; }
    .bloques { display: grid; gap: 1rem; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 1rem; }
    @container (max-width: 820px) { .bloques { grid-template-columns: 1fr; } }
    .bloque { padding: 1rem; border: 1px solid var(--color-borde); border-radius: 12px; background: var(--color-superficie-alt); display: flex; flex-direction: column; gap: 0.35rem; }
    .bloque p { margin: 0; }
    .rotulo { display: flex; align-items: center; gap: 0.4rem; font-size: 0.85rem; color: var(--color-texto-suave); }
    .valor { font-size: 1.35rem; font-weight: 800; color: var(--color-primario); }
    .valor.suave { color: var(--color-texto-suave); font-size: 1.1rem; }
    .escala { position: relative; height: 10px; border-radius: 99px; margin-top: 0.6rem; background: linear-gradient(90deg, var(--color-rojo), var(--color-amarillo), var(--color-verde)); opacity: 0.85; }
    .marca { position: absolute; top: 50%; width: 18px; height: 18px; border-radius: 50%; transform: translate(-50%, -50%); background: var(--color-superficie); border: 3px solid var(--color-primario); }
    .consejo { margin-top: 0.4rem !important; font-size: 0.85rem; }
    .puestos { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.5rem; }
    .puestos span { width: 30px; height: 30px; border-radius: 50%; display: inline-grid; place-items: center; font-size: 0.8rem; font-weight: 700; background: var(--fondo-gris); color: var(--color-texto-suave); }
    .puestos span.mia { background: var(--color-primario); color: #fff; }
    .barra { margin-top: 0.5rem; }
  `,
})
export class MiPosicionComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  readonly t = signal<Trayectoria | null>(null);
  readonly error = signal(false);

  constructor() {
    effect(() => {
      const u = this.auth.usuario();
      if (!u) return;
      this.api.trayectoria(u.id).subscribe({ next: (t) => this.t.set(t), error: () => this.error.set(true) });
    });
  }

  rango(n: number) {
    return Array.from({ length: n }, (_, i) => i + 1);
  }

  consejoPercentil(p: number) {
    if (p >= 75) return '¡Vas muy bien! Comparte lo que te funciona con tu equipo.';
    if (p >= 40) return 'Estás en el grupo medio. Un par de prácticas por semana te harán subir.';
    return 'Tienes mucho espacio para crecer: empieza por el reto del día y una práctica en el simulador.';
  }
}
