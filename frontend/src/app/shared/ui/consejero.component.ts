import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { Consejo } from '../../core/models';
import { IconoComponent } from './icono.component';

/** Botón flotante "¿Caso difícil?": el servidor describe un caso real y recibe consejo visual por los 4 ejes. */
@Component({
  selector: 'pc-consejero',
  imports: [FormsModule, IconoComponent],
  template: `
    <button class="flotante" (click)="abrir()" aria-haspopup="dialog">
      <pc-icono nombre="chat" [tam]="18" /> ¿Caso difícil? Pide consejo
    </button>

    <dialog #dialogo aria-labelledby="titulo-consejo" (close)="cargando.set(false)">
      <div class="franja-bogota" aria-hidden="true"></div>
      <div class="fila entre cabecera-dialogo">
        <div class="fila" style="gap: 0.55rem;">
          <span class="icono-titulo"><pc-icono nombre="destellos" [tam]="18" /></span>
          <h2 id="titulo-consejo">Consejo para un caso difícil</h2>
        </div>
        <button class="secundario cerrar" (click)="cerrar()" aria-label="Cerrar">
          <pc-icono nombre="cerrar" [tam]="16" />
        </button>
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
            <button type="submit" class="rojo" [disabled]="cargando() || caso.trim().length < 10">
              <pc-icono nombre="destellos" [tam]="16" /> {{ cargando() ? 'Pensando…' : 'Pedir consejo' }}
            </button>
          </div>
        </form>
      } @else {
        @let c = consejo()!;
        <p class="resumen">{{ c.resumen }}</p>

        <div class="ejes-grid">
          <article class="eje-card azul">
            <div class="eje-head">
              <span class="eje-ico"><pc-icono nombre="playCirculo" [tam]="17" /></span>
              <h3>Hacer</h3>
            </div>
            <p>{{ c.hacer }}</p>
          </article>

          <article class="eje-card amarillo">
            <div class="eje-head">
              <span class="eje-ico"><pc-icono nombre="usuarios" [tam]="17" /></span>
              <h3>Contener</h3>
            </div>
            <p>{{ c.contener }}</p>
          </article>

          <article class="eje-card verde">
            <div class="eje-head">
              <span class="eje-ico"><pc-icono nombre="checkCirculo" [tam]="17" /></span>
              <h3>Solucionar</h3>
            </div>
            <p>{{ c.solucionar }}</p>
          </article>

          <article class="eje-card rojo">
            <div class="eje-head">
              <span class="eje-ico"><pc-icono nombre="alerta" [tam]="17" /></span>
              <h3>Reaccionar</h3>
            </div>
            <p>{{ c.reaccionar }}</p>
          </article>
        </div>

        <div class="frase">
          <span class="frase-ico"><pc-icono nombre="chat" [tam]="18" /></span>
          <div>
            <span class="frase-label">Puedes decir</span>
            <p>“{{ c.frase_sugerida }}”</p>
          </div>
        </div>

        @if (c.evitar.length) {
          <div class="evitar-bloque">
            <p class="bloque-titulo"><pc-icono nombre="alerta" [tam]="15" /> Evita</p>
            <ul class="lista-evitar">
              @for (e of c.evitar; track e) {
                <li>{{ e }}</li>
              }
            </ul>
          </div>
        }

        @if (c.enlaces?.length) {
          <div class="enlaces-oficiales">
            <p class="bloque-titulo"><pc-icono nombre="institucion" [tam]="15" /> Enlaces oficiales recomendados</p>
            <div class="lista-enlaces">
              @for (en of c.enlaces; track en.url) {
                <a class="chip azul enlace-inst" [href]="en.url" target="_blank" rel="noopener noreferrer">
                  <pc-icono nombre="institucion" [tam]="14" /> {{ en.entidad }} <pc-icono nombre="derecha" [tam]="13" />
                </a>
              }
            </div>
          </div>
        }

        @if (c.fuentes.length) {
          <p class="mini suave fuente-linea">
            <pc-icono nombre="libro" [tam]="14" />
            <span>Fuente: @for (f of c.fuentes; track f.doc_id) { {{ f.titulo }} ({{ f.fuente }}) }</span>
          </p>
        }
        @if (c.datos_ocultados) { <p class="mini suave">Ocultamos datos personales de tu texto.</p> }
        <p class="mini suave">Es una guía, no reemplaza a tu líder. Si hay riesgo, pide apoyo de inmediato.</p>
        <div class="fila">
          <button class="rojo" (click)="otro()">Consultar otro caso</button>
          <button class="secundario" (click)="cerrar()">Cerrar</button>
        </div>
      }
    </dialog>
  `,
  styles: `
    .flotante {
      position: fixed; right: 1rem; bottom: 1rem; z-index: 10;
      border-radius: 999px; padding: 0.7rem 1.05rem;
      background: var(--color-rojo-vivo); border-color: var(--color-rojo-vivo); color: #fff;
      box-shadow: 0 4px 14px rgb(0 0 0 / 0.25); font-weight: 700;
      max-width: calc(100vw - 1.5rem);
    }
    @media (max-width: 1023px) {
      .flotante { bottom: calc(70px + env(safe-area-inset-bottom)); right: 0.75rem; padding: 0.55rem 0.85rem; font-size: 0.85rem; }
    }
    dialog {
      position: relative;
      width: min(720px, calc(100vw - 1.5rem)); max-height: 88vh;
      background: var(--color-superficie); color: var(--color-texto);
      border: 1px solid var(--color-borde); border-radius: var(--radio); padding: 1.35rem 1.35rem 1.15rem;
      overflow-y: auto;
    }
    dialog::backdrop { background: rgb(15 23 42 / 0.55); }
    .franja-bogota {
      position: sticky; top: -1.35rem; margin: -1.35rem -1.35rem 1rem; height: 5px;
      background: var(--bandera-bogota);
    }
    .cabecera-dialogo { margin-bottom: 0.75rem; }
    .icono-titulo {
      width: 34px; height: 34px; border-radius: 10px;
      background: var(--fondo-rojo); color: var(--color-rojo-vivo);
      display: grid; place-items: center;
    }
    h2 { margin: 0; font-size: 1.15rem; }
    .cerrar { min-height: 36px; width: 36px; padding: 0; }
    textarea { width: 100%; box-sizing: border-box; font: inherit; padding: 0.6rem; margin: 0.5rem 0; }
    .resumen {
      font-weight: 600; font-size: 0.94rem; color: var(--color-primario);
      background: var(--color-superficie-alt); border: 1px solid var(--color-borde);
      border-radius: 10px; padding: 0.65rem 0.85rem; margin: 0 0 0.85rem;
    }

    /* Tarjetas compactas de los 4 ejes */
    .ejes-grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem;
      margin-bottom: 0.85rem;
    }
    .eje-card {
      border-radius: 12px; padding: 0.75rem 0.85rem;
      background: var(--color-superficie-alt); border: 1px solid var(--color-borde);
      border-top: 3px solid var(--color-borde);
    }
    .eje-card.azul { border-top-color: var(--color-azul); }
    .eje-card.amarillo { border-top-color: var(--color-amarillo); }
    .eje-card.verde { border-top-color: var(--color-verde); }
    .eje-card.rojo { border-top-color: var(--color-rojo-vivo); }
    .eje-head { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.4rem; }
    .eje-head h3 { margin: 0; font-size: 0.92rem; color: var(--color-primario); }
    .eje-ico {
      width: 28px; height: 28px; border-radius: 8px;
      display: grid; place-items: center; flex-shrink: 0;
    }
    .eje-card.azul .eje-ico { background: var(--fondo-azul); color: var(--color-azul); }
    .eje-card.amarillo .eje-ico { background: var(--fondo-amarillo); color: var(--texto-amarillo); }
    .eje-card.verde .eje-ico { background: var(--fondo-verde); color: var(--color-verde); }
    .eje-card.rojo .eje-ico { background: var(--fondo-rojo); color: var(--color-rojo); }
    .eje-card p { margin: 0; font-size: 0.87rem; line-height: 1.45; color: var(--color-texto); }

    .frase {
      display: flex; align-items: flex-start; gap: 0.65rem;
      background: var(--fondo-amarillo); border: 1px solid var(--borde-amarillo);
      border-left: 4px solid var(--color-amarillo); border-radius: 10px;
      padding: 0.7rem 0.85rem; margin-bottom: 0.75rem;
    }
    .frase-ico { color: var(--texto-amarillo); margin-top: 0.1rem; }
    .frase-label { display: block; font-size: 0.74rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texto-amarillo); }
    .frase p { margin: 0.15rem 0 0; font-size: 0.9rem; font-weight: 500; }

    .evitar-bloque {
      padding: 0.65rem 0.85rem; border-radius: 10px; margin-bottom: 0.75rem;
      background: var(--fondo-rojo); border: 1px solid var(--borde-rojo);
    }
    .bloque-titulo { display: flex; align-items: center; gap: 0.4rem; font-weight: 700; font-size: 0.82rem; margin: 0 0 0.35rem; }
    .evitar-bloque .bloque-titulo { color: var(--color-rojo); }
    .lista-evitar { margin: 0; padding-left: 1.1rem; font-size: 0.86rem; }
    .lista-evitar li { margin-bottom: 0.2rem; }

    .enlaces-oficiales { margin-bottom: 0.75rem; padding: 0.7rem 0.85rem; border-radius: 10px; background: var(--color-superficie-alt); border: 1px solid var(--color-borde); }
    .enlaces-oficiales .bloque-titulo { color: var(--color-primario); }
    .lista-enlaces { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .enlace-inst { text-decoration: none; white-space: normal; }
    .enlace-inst:hover { text-decoration: underline; }
    .fuente-linea { display: flex; align-items: flex-start; gap: 0.35rem; }

    @media (max-width: 640px) {
      .ejes-grid { grid-template-columns: 1fr; }
    }
  `,
})
export class ConsejeroComponent {
  private readonly api = inject(ApiService);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  readonly consejo = signal<Consejo | null>(null);
  readonly cargando = signal(false);
  readonly error = signal('');
  caso = '';

  abrir() {
    this.error.set('');
    this.dialogo().nativeElement.showModal();
  }

  cerrar() {
    this.dialogo().nativeElement.close();
  }

  otro() {
    this.consejo.set(null);
    this.caso = '';
    this.error.set('');
  }

  pedir() {
    const texto = this.caso.trim();
    if (texto.length < 10 || this.cargando()) return;
    this.cargando.set(true);
    this.error.set('');
    this.api.consejo(texto).subscribe({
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
