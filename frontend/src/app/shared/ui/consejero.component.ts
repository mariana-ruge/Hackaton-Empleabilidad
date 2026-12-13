import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { Consejo, RespuestaAsistente } from '../../core/models';

interface MensajeCoach {
  rol: 'agente' | 'usuario';
  texto: string;
  fuentes?: RespuestaAsistente['fuentes'];
  sinCobertura?: boolean;
}

/**
 * Botón flotante "¿Caso difícil?" con dos modos:
 * - Preguntar (Agente Coach, aporte de Mariana): preguntas sugeridas y chat libre sobre los protocolos aprobados.
 * - Describir mi caso: el servidor cuenta un caso real y recibe consejo por los 4 ejes.
 * No se guarda nada; los datos personales se ocultan en el servidor.
 */
@Component({
  selector: 'pc-consejero',
  imports: [FormsModule],
  template: `
    <button class="flotante" (click)="abrir()" aria-haspopup="dialog">💬 ¿Caso difícil? Pide consejo</button>

    <dialog #dialogo aria-labelledby="titulo-consejo" (close)="cargando.set(false)">
      <div class="fila entre">
        <div>
          <h2 id="titulo-consejo">¿Necesitas ayuda?</h2>
          <p class="mini suave sin-margen">Agente Coach · Fuentes oficiales del Manual de Servicio V3</p>
        </div>
        <button class="secundario cerrar" (click)="cerrar()" aria-label="Cerrar">✕</button>
      </div>

      <div class="pestanas" role="tablist" aria-label="Tipo de ayuda">
        <button role="tab" [attr.aria-selected]="modo() === 'preguntar'" [class.activa]="modo() === 'preguntar'" (click)="modo.set('preguntar')">Preguntar</button>
        <button role="tab" [attr.aria-selected]="modo() === 'caso'" [class.activa]="modo() === 'caso'" (click)="modo.set('caso')">Describir mi caso</button>
      </div>

      @if (modo() === 'preguntar') {
        <div class="sugerencias" aria-label="Preguntas sugeridas">
          @for (p of preguntasRapidas; track p) {
            <button type="button" class="chip-pregunta" (click)="consultar(p)" [disabled]="cargando()">{{ p }}</button>
          }
        </div>

        <div class="chat" #chat aria-live="polite">
          @for (m of historial(); track $index) {
            <div class="msg" [class.agente]="m.rol === 'agente'" [class.usuario]="m.rol === 'usuario'">
              <div>{{ m.texto }}</div>
              @if (m.fuentes?.length) {
                <div class="fuente"><strong>Fuente:</strong> @for (f of m.fuentes; track f.doc_id; let ultimo = $last) {{{ f.fuente }}{{ ultimo ? '' : ' · ' }}}</div>
              }
              @if (m.sinCobertura) {
                <div class="fuente">No está en los protocolos aprobados. Prueba "Describir mi caso" o consulta a tu líder.</div>
              }
            </div>
          }
          @if (cargando()) { <p class="mini suave">Consultando guías oficiales…</p> }
        </div>

        <form class="pie-chat" (ngSubmit)="enviar()">
          <label class="solo-lector" for="consulta">Tu pregunta</label>
          <input id="consulta" name="consulta" [(ngModel)]="consulta" maxlength="500" placeholder="Pregúntale un consejo al agente…" autocomplete="off" />
          <button type="submit" [disabled]="cargando() || !consulta.trim()">Enviar</button>
        </form>
      } @else if (!consejo()) {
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
        @if (c.enlaces?.length) {
          <div class="enlaces-oficiales">
            <p class="negrita pequeno">Enlaces oficiales recomendados:</p>
            <div class="lista-enlaces">
              @for (en of c.enlaces; track en.url) {
                <a class="chip azul enlace-inst" [href]="en.url" target="_blank" rel="noopener noreferrer">
                  🔗 {{ en.entidad }} ↗
                </a>
              }
            </div>
          </div>
        }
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
      border-radius: 999px; padding: 0.7rem 1.05rem;
      background: var(--color-rojo-vivo); border-color: var(--color-rojo-vivo); color: #fff;
      box-shadow: 0 4px 14px rgb(0 0 0 / 0.25); font-weight: 700;
      max-width: calc(100vw - 1.5rem);
    }
    @media (max-width: 1023px) {
      .flotante { bottom: calc(70px + env(safe-area-inset-bottom)); right: 0.75rem; padding: 0.55rem 0.85rem; font-size: 0.85rem; }
    }
    dialog {
      width: min(640px, calc(100vw - 1.5rem)); max-height: 85vh;
      background: var(--color-superficie); color: var(--color-texto);
      border: 1px solid var(--color-borde); border-radius: var(--radio); padding: var(--espacio);
    }
    dialog::backdrop { background: rgb(15 23 42 / 0.45); }
    h2 { margin: 0; }
    .sin-margen { margin: 0.15rem 0 0; }
    .cerrar { min-height: 36px; padding: 0 0.75rem; }
    .pestanas { display: flex; gap: 0.25rem; padding: 0.25rem; margin: 0.9rem 0; border: 1px solid var(--color-borde); border-radius: 12px; background: var(--color-fondo); }
    .pestanas button { flex: 1; background: transparent; color: var(--color-primario); border: 0; border-radius: 9px; min-height: 38px; }
    .pestanas button.activa { background: var(--color-primario); color: #fff; }
    .sugerencias { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.75rem; }
    .chip-pregunta {
      background: #fff; color: var(--color-azul); border: 1px solid var(--color-borde); border-radius: 999px;
      min-height: 34px; padding: 0.3rem 0.75rem; font-size: 0.85rem; font-weight: 500; text-align: left;
    }
    .chip-pregunta:hover:not(:disabled) { border-color: var(--color-azul); background: var(--color-fondo); }
    .chat { display: flex; flex-direction: column; gap: 0.6rem; max-height: 42vh; overflow-y: auto; padding: 0.25rem 0.1rem; }
    .msg { max-width: 90%; padding: 0.6rem 0.8rem; border-radius: 12px; font-size: 0.93rem; line-height: 1.45; }
    .msg.agente { align-self: flex-start; background: var(--color-fondo); border: 1px solid var(--color-borde); }
    .msg.usuario { align-self: flex-end; background: var(--color-primario); color: #fff; }
    .fuente { margin-top: 0.4rem; font-size: 0.78rem; color: var(--color-azul); }
    .pie-chat { display: flex; gap: 0.5rem; margin-top: 0.75rem; }
    .pie-chat input { flex: 1; min-width: 0; font: inherit; padding: 0.55rem 0.7rem; border: 1px solid var(--color-borde); border-radius: 10px; }
    textarea { width: 100%; box-sizing: border-box; font: inherit; padding: 0.5rem; margin: 0.5rem 0; }
    .resumen { font-weight: 600; color: var(--color-primario); }
    dt { font-weight: 700; margin-top: 0.6rem; }
    dd { margin: 0.15rem 0 0; }
    .frase { background: var(--color-fondo); border-left: 4px solid var(--color-acento); padding: 0.6rem; }
    .enlaces-oficiales { margin: 0.75rem 0; padding: 0.7rem 0.85rem; border-radius: 10px; background: var(--color-superficie-alt); border: 1px solid var(--color-borde); }
    .enlaces-oficiales p { margin: 0 0 0.45rem; }
    .lista-enlaces { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .enlace-inst { text-decoration: none; white-space: normal; }
    .enlace-inst:hover { text-decoration: underline; }
  `,
})
export class ConsejeroComponent {
  private readonly api = inject(ApiService);
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  private readonly chat = viewChild<ElementRef<HTMLElement>>('chat');

  readonly modo = signal<'preguntar' | 'caso'>('preguntar');
  readonly preguntasRapidas = [
    '¿Cómo atender a una persona con discapacidad física?',
    '¿Qué frases usar con una persona alterada?',
    '¿Cómo aplicar lenguaje claro sin diminutivos?',
    'Protocolo de atención a personas LGBTI',
    '¿Qué hago si al ciudadano le faltan documentos?',
    '¿Cómo atender a una persona habitante de calle?',
  ];
  readonly historial = signal<MensajeCoach[]>([
    {
      rol: 'agente',
      texto: 'Hola, soy tu Agente Coach. Si tienes dudas durante una atención o quieres un consejo rápido basado en el Manual V3, elige un tema o pregúntame directamente.',
    },
  ]);
  consulta = '';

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

  enviar() {
    const texto = this.consulta.trim();
    if (!texto) return;
    this.consulta = '';
    this.consultar(texto);
  }

  consultar(pregunta: string) {
    this.historial.update((h) => [...h, { rol: 'usuario', texto: pregunta }]);
    this.cargando.set(true);
    this.bajarChat();
    this.api.preguntar(pregunta).subscribe({
      next: (r) => {
        this.historial.update((h) => [...h, { rol: 'agente', texto: r.respuesta, fuentes: r.fuentes, sinCobertura: r.sin_cobertura }]);
        this.cargando.set(false);
        this.bajarChat();
      },
      error: (e) => {
        this.historial.update((h) => [...h, { rol: 'agente', texto: `No pude consultar las guías (${mensajeError(e)}). Mientras tanto: escucha sin interrumpir, valida la emoción con calma y entrega pasos concretos.` }]);
        this.cargando.set(false);
        this.bajarChat();
      },
    });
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

  private bajarChat() {
    setTimeout(() => {
      const el = this.chat()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
}
