import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { Consejo } from '../../core/models';

/** Botón flotante "¿Caso difícil?": el servidor describe un caso real y recibe consejo por los 4 ejes. */
@Component({
  selector: 'pc-consejero',
  imports: [FormsModule],
  template: `
    <button class="flotante" (click)="abrir()" aria-haspopup="dialog">💬 ¿Caso difícil? Pide consejo</button>

    <dialog #dialogo aria-labelledby="titulo-consejo" (close)="cargando.set(false)">
      <div class="fila entre">
        <h2 id="titulo-consejo">Consejo para un caso difícil</h2>
        <button class="secundario cerrar" (click)="cerrar()" aria-label="Cerrar">✕</button>
      </div>

      @if (!consejo()) {
        <p class="pequeno suave">
          Cuéntame qué pasó o qué te preocupa. No escribas nombres, cédulas ni teléfonos: si aparecen, los ocultamos.
          No guardamos tu texto.
        </p>
        <form (ngSubmit)="pedir()">
          <label class="solo-lector" for="caso">Describe el caso</label>
          <textarea id="caso" name="caso" rows="5" [(ngModel)]="caso" maxlength="2000"
            placeholder="Ej.: Un señor llegó gritando porque es la tercera vez que viene y le falta un documento..."></textarea>
          @if (error()) { <p class="error">{{ error() }}</p> }
          <div class="fila">
            <button type="submit" [disabled]="cargando() || caso.trim().length < 10">
              {{ cargando() ? 'Pensando…' : 'Pedir consejo' }}
            </button>
          </div>
        </form>
      } @else {
        @let c = consejo()!;
        <p class="resumen">{{ c.resumen }}</p>
        <dl>
          <dt>Hacer</dt><dd>{{ c.hacer }}</dd>
          <dt>Contener</dt><dd>{{ c.contener }}</dd>
          <dt>Solucionar</dt><dd>{{ c.solucionar }}</dd>
          <dt>Reaccionar</dt><dd>{{ c.reaccionar }}</dd>
        </dl>
        <p class="frase"><strong>Puedes decir:</strong> “{{ c.frase_sugerida }}”</p>
        <p><strong>Evita:</strong></p>
        <ul>@for (e of c.evitar; track e) { <li>{{ e }}</li> }</ul>
        @if (c.fuentes.length) {
          <p class="pequeno suave">Fuente: @for (f of c.fuentes; track f.doc_id) { {{ f.titulo }} ({{ f.fuente }}) }</p>
        }
        @if (c.datos_ocultados) { <p class="pequeno suave">Ocultamos datos personales de tu texto.</p> }
        <p class="pequeno suave">Es una guía, no reemplaza a tu líder. Si hay riesgo, pide apoyo de inmediato.</p>
        <div class="fila">
          <button (click)="otro()">Consultar otro caso</button>
          <button class="secundario" (click)="cerrar()">Cerrar</button>
        </div>
      }
    </dialog>
  `,
  styles: `
    .flotante {
      position: fixed; right: 1rem; bottom: 1rem; z-index: 10;
      border-radius: 999px; padding: 0.75rem 1.1rem;
      background: var(--color-rojo); border-color: var(--color-rojo); color: #fff;
      box-shadow: 0 4px 14px rgb(0 0 0 / 0.2); font-weight: 700;
    }
    @media (max-width: 1023px) {
      .flotante { bottom: calc(72px + env(safe-area-inset-bottom)); right: 0.75rem; padding: 0.6rem 0.9rem; font-size: 0.9rem; }
    }
    dialog {
      width: min(640px, calc(100vw - 2rem)); max-height: 85vh;
      border: 1px solid var(--color-borde); border-radius: var(--radio); padding: var(--espacio);
    }
    dialog::backdrop { background: rgb(15 23 42 / 0.45); }
    h2 { margin: 0; }
    .cerrar { min-height: 36px; padding: 0 0.75rem; }
    textarea { width: 100%; box-sizing: border-box; font: inherit; padding: 0.5rem; margin: 0.5rem 0; }
    .resumen { font-weight: 600; color: var(--color-primario); }
    dt { font-weight: 700; margin-top: 0.6rem; }
    dd { margin: 0.15rem 0 0; }
    .frase { background: var(--color-fondo); border-left: 4px solid var(--color-acento); padding: 0.6rem; }
  `,
})
export class ConsejeroComponent {
  private readonly api = inject(ApiService);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  caso = '';
  readonly consejo = signal<Consejo | null>(null);
  readonly cargando = signal(false);
  readonly error = signal('');

  abrir() {
    this.dialogo().nativeElement.showModal();
  }

  cerrar() {
    this.dialogo().nativeElement.close();
  }

  otro() {
    this.caso = '';
    this.consejo.set(null);
  }

  pedir() {
    this.cargando.set(true);
    this.error.set('');
    this.api.consejo(this.caso.trim()).subscribe({
      next: (c) => {
        this.consejo.set(c);
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.cargando.set(false);
      },
    });
  }
}
