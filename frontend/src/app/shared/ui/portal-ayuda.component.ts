import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';

interface MensajeCoach {
  rol: 'usuario' | 'agente';
  texto: string;
  fuentes?: Array<{ titulo: string; fuente: string }>;
}

@Component({
  selector: 'pc-portal-ayuda',
  standalone: true,
  imports: [CommonModule, FormsModule],
  styles: [
    `
      .fab-ayuda {
        position: fixed;
        right: 1rem;
        bottom: 4.5rem;
        z-index: 40;
        background: #0F3D5E;
        color: #FFFFFF;
        border: 2px solid #FFFFFF;
        border-radius: 999px;
        padding: 0.65rem 1.1rem;
        box-shadow: 0 8px 20px rgba(15, 61, 94, 0.3);
        font-size: 0.9rem;
        display: flex;
        align-items: center;
        gap: 0.4rem;
      }
      .portal-panel {
        position: fixed;
        right: 1rem;
        bottom: 8.2rem;
        width: min(370px, calc(100vw - 2rem));
        max-height: 70vh;
        background: #FFFFFF;
        border: 1px solid #CBD5E1;
        border-radius: 16px;
        box-shadow: 0 16px 36px rgba(15, 23, 42, 0.22);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        z-index: 50;
      }
      .portal-header {
        background: #0F3D5E;
        color: #FFFFFF;
        padding: 0.75rem 1rem;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .portal-body {
        padding: 0.75rem;
        overflow-y: auto;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .chip {
        background: #F1F5F9;
        color: #0F3D5E;
        border: 1px solid #CBD5E1;
        border-radius: 999px;
        padding: 0.35rem 0.65rem;
        font-size: 0.78rem;
        min-height: 32px;
        text-align: left;
      }
      .msg-agente {
        background: #EFF6FF;
        color: #0F172A;
        padding: 0.6rem 0.75rem;
        border-radius: 10px;
        font-size: 0.86rem;
        white-space: pre-line;
      }
      .msg-usuario {
        background: #0F3D5E;
        color: #FFFFFF;
        padding: 0.5rem 0.75rem;
        border-radius: 10px;
        font-size: 0.86rem;
        align-self: flex-end;
      }
      .portal-footer {
        border-top: 1px solid #E2E8F0;
        padding: 0.5rem;
        display: flex;
        gap: 0.4rem;
      }
    `,
  ],
  template: `
    <button
      type="button"
      class="fab-ayuda"
      (click)="abierto.set(!abierto())"
      [attr.aria-expanded]="abierto()"
    >
      <span>{{ abierto() ? '✕ Cerrar ayuda' : '💡 ¿Necesitas ayuda?' }}</span>
    </button>

    <aside *ngIf="abierto()" class="portal-panel" aria-label="Portal de ayuda del Agente Coach">
      <div class="portal-header">
        <div>
          <strong style="font-size:0.95rem;">¿Necesitas ayuda?</strong>
          <div style="font-size:0.72rem; opacity:0.85;">Agente Coach · Fuentes oficiales Manual V3</div>
        </div>
        <button
          type="button"
          (click)="abierto.set(false)"
          style="background:transparent; color:#fff; border:none; min-height:32px; font-size:1.1rem;"
          aria-label="Cerrar portal de ayuda"
        >
          ✕
        </button>
      </div>

      <div class="portal-body">
        <div style="display:flex; flex-wrap:wrap; gap:0.35rem; margin-bottom:0.25rem;">
          <button
            *ngFor="let p of preguntasRapidas"
            type="button"
            class="chip"
            (click)="consultar(p)"
          >
            {{ p }}
          </button>
        </div>

        <div
          *ngFor="let m of historial()"
          [class.msg-agente]="m.rol === 'agente'"
          [class.msg-usuario]="m.rol === 'usuario'"
        >
          <div>{{ m.texto }}</div>
          <div *ngIf="m.fuentes?.length" style="margin-top:0.4rem; font-size:0.75rem; color:#1E40AF;">
            <strong>Fuente:</strong>
            <span *ngFor="let f of m.fuentes; let last = last">{{ f.fuente }}{{ last ? '' : ' · ' }}</span>
          </div>
        </div>

        <div *ngIf="cargando()" style="font-size:0.8rem; color:var(--color-muted);">
          Consultando guías oficiales...
        </div>
      </div>

      <form (ngSubmit)="enviar()" class="portal-footer">
        <input
          [(ngModel)]="consulta"
          name="consulta"
          placeholder="Pregúntale un consejo al agente..."
          style="flex:1; padding:0.5rem 0.65rem; border-radius:8px; border:1px solid #CBD5E1; font-size:0.86rem;"
        />
        <button
          type="submit"
          class="btn-primary"
          style="width:auto; padding:0.5rem 0.85rem; min-height:38px;"
          [disabled]="cargando()"
        >
          Enviar
        </button>
      </form>
    </aside>
  `,
})
export class PortalAyudaComponent {
  abierto = signal<boolean>(false);
  cargando = signal<boolean>(false);
  consulta = '';

  readonly preguntasRapidas = [
    '¿Cómo atender a una persona con discapacidad física?',
    '¿Qué frases usar con una persona alterada?',
    '¿Cómo aplicar lenguaje claro sin diminutivos?',
    'Protocolo de atención a personas LGBTI',
  ];

  historial = signal<MensajeCoach[]>([
    {
      rol: 'agente',
      texto:
        'Hola, soy tu Agente Coach. Si tienes dudas durante una atención o quieres un consejo rápido basado en el Manual V3, elige un tema o pregúntame directamente.',
    },
  ]);

  constructor(private readonly api: ApiService) {}

  enviar(): void {
    if (!this.consulta.trim()) return;
    const texto = this.consulta.trim();
    this.consulta = '';
    this.consultar(texto);
  }

  consultar(pregunta: string): void {
    this.historial.update((h) => [...h, { rol: 'usuario', texto: pregunta }]);
    this.cargando.set(true);

    this.api.preguntarWiki(pregunta).subscribe({
      next: (res) => {
        this.cargando.set(false);
        this.historial.update((h) => [
          ...h,
          {
            rol: 'agente',
            texto: res.respuesta,
            fuentes: res.fuentes,
          },
        ]);
      },
      error: () => {
        this.cargando.set(false);
        this.historial.update((h) => [
          ...h,
          {
            rol: 'agente',
            texto:
              'Consejo rápido: escucha sin interrumpir, valida la emoción con calma ("Entiendo su molestia, estoy aquí para ayudarle") y entrega pasos concretos con seguridad.',
          },
        ]);
      },
    });
  }
}
