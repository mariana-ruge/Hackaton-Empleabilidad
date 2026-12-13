import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { EJES, NOMBRE_EJE } from '../../core/models';
import { UltimoResultado } from '../practicar/practicar.component';

@Component({
  selector: 'pc-resultado',
  imports: [RouterLink],
  template: `
    @if (r(); as r) {
      <h1>Resultado: {{ r.titulo }}</h1>
      <section class="tarjeta">
        <p class="cifra">+{{ r.xp.ganada }} XP</p>
        <p class="animo">{{ animo() }}</p>
        <p>Nivel <strong>{{ r.nivel }}</strong> · {{ r.xpTotal }} XP
          @if (r.siguienteNivel) { · te faltan {{ r.siguienteNivel.faltan }} para {{ r.siguienteNivel.nombre }} }
        </p>
        @if (r.subioDeNivel) { <p class="exito">¡Subiste de nivel!</p> }
        @if (r.xp.repetido) { <p class="pequeno suave">Caso repetido: XP reducida.</p> }
        @if (r.xp.topeAlcanzado) { <p class="pequeno suave">Llegaste al tope diario de XP.</p> }
      </section>

      <section class="tarjeta">
        <h2>Tus 4 ejes</h2>
        <table>
          <tbody>
            @for (e of ejes; track e) {
              <tr><th scope="row">{{ nombreEje[e] }}</th><td>{{ r.puntajes[e] }} / 4</td><td><progress [value]="r.puntajes[e]" max="4"></progress></td></tr>
            }
          </tbody>
        </table>
        <p class="pequeno suave">Ánimo del ciudadano: {{ r.emocionInicial }} → {{ r.emocionFinal }} (0 = tranquilo, 10 = furioso).</p>
      </section>

      <section class="tarjeta">
        <h2>Retroalimentación</h2>
        <p><strong>Lo hiciste bien:</strong> {{ r.feedback.fortaleza }}</p>
        <p><strong>Para mejorar:</strong> {{ r.feedback.mejora }}</p>
        <p><strong>Podrías decir:</strong> “{{ r.feedback.frase_alternativa }}”</p>
        <p><strong>Microtarea:</strong> {{ r.feedback.microtarea }}</p>
        <p class="pequeno suave">Fuente: {{ r.feedback.fuente }}</p>
        @if (r.lenguajeClaro.razones_tope.length) {
          <p class="pequeno">Lenguaje claro: {{ r.lenguajeClaro.razones_tope.join(' ') }}</p>
        }
      </section>

      <section class="tarjeta">
        <h2>¿Cómo te sientes ahora?</h2>
        <div class="fila" role="group" aria-label="Pulso de 1 a 5">
          @for (v of [1, 2, 3, 4, 5]; track v) {
            <button class="secundario" (click)="pulso(v)">{{ v }}</button>
          }
        </div>
        @if (pulsoOk()) { <p class="exito">¡Gracias!</p> }
      </section>

      <div class="fila">
        <a class="boton" routerLink="/practicar">Otro caso</a>
        <a class="boton secundario" routerLink="/progreso">Ver mi progreso</a>
      </div>
      <p class="pequeno suave">La conversación ya se borró. Solo guardamos tus puntajes.</p>
    } @else {
      <p>No hay un resultado reciente. <a routerLink="/practicar">Practica un caso</a>.</p>
    }
  `,
  styles: `
    progress { width: 100%; }
    .animo { font-size: 1.1rem; font-weight: 600; color: var(--color-primario, #0f3d5e); }
  `,
})
export class ResultadoComponent {
  private readonly api = inject(ApiService);
  readonly r = inject(UltimoResultado).valor;
  readonly ejes = EJES;
  readonly nombreEje = NOMBRE_EJE;
  readonly pulsoOk = signal(false);

  /** Mensaje de ánimo según el puntaje total (0–16). Siempre positivo: el objetivo es que vuelva a practicar. */
  readonly animo = computed(() => {
    const r = this.r();
    if (!r) return '';
    const total = EJES.reduce((s, e) => s + (r.puntajes[e] ?? 0), 0);
    if (total >= 13) return '¡Excelente atención! Así se construye confianza con cada ciudadano. 🌟';
    if (total >= 9) return '¡Muy bien! Vas por buen camino; un ajuste más y lo dominas. 💪';
    if (total >= 5) return 'Buen avance. Cada práctica te hace más seguro frente a casos difíciles. 🙌';
    return 'Los casos difíciles son para practicarlos aquí, no en ventanilla. ¡Ya diste el primer paso, sigue así! 🌱';
  });

  pulso(v: number) {
    this.api.pulso(v, 'despues').subscribe(() => this.pulsoOk.set(true));
  }
}
