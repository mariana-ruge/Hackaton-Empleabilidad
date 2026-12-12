import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { MedidorAnimoComponent } from '../../shared/ui/medidor-animo.component';

@Component({
  selector: 'pc-practicar',
  standalone: true,
  imports: [CommonModule, FormsModule, MedidorAnimoComponent],
  template: `
    <section>
      <div class="card" *ngIf="sesion() as s">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>{{ s.caso.titulo }}</strong>
          <span aria-label="Tiempo restante" style="font-weight:700; color:var(--color-primary);">
            {{ formatoTiempo() }}
          </span>
        </div>
        <p style="font-size:0.85rem; color:var(--color-muted); margin:0.25rem 0;">{{ s.caso.perfil }}</p>
        <pc-medidor-animo [emocion]="emocion()"></pc-medidor-animo>
      </div>

      <div class="card" *ngIf="!evaluacion()">
        <div *ngFor="let m of mensajes()" style="margin-bottom:0.75rem;">
          <div
            [style.background]="m.rol === 'ciudadano' ? '#F1F5F9' : '#E0F2FE'"
            style="padding:0.75rem; border-radius:10px;"
          >
            <strong style="font-size:0.75rem;">{{ m.rol === 'ciudadano' ? 'Ciudadano' : 'Tú' }}</strong>
            <p style="margin:0.25rem 0 0;">{{ m.mensaje }}</p>
          </div>
        </div>

        <form (ngSubmit)="enviar()" style="display:flex; flex-direction:column; gap:0.5rem; margin-top:1rem;">
          <textarea
            [(ngModel)]="borrador"
            name="borrador"
            rows="3"
            placeholder="Responde con empatía y lenguaje claro..."
            style="width:100%; padding:0.75rem; border-radius:8px; border:1px solid #CBD5E1;"
          ></textarea>
          <div style="display:flex; gap:0.5rem;">
            <button type="submit" class="btn-primary" [disabled]="cargando()">Enviar respuesta</button>
            <button type="button" class="btn-secondary" (click)="cerrar()">Finalizar y evaluar</button>
          </div>
        </form>
      </div>

      <div class="card" *ngIf="evaluacion() as ev">
        <h3>Retroalimentación inmediata</h3>
        <p>
          <strong>Satisfacción simulada final:</strong> {{ ev.satisfaccion_simulada_final }}%
        </p>
        <p>
          <strong>Puntajes (0-4):</strong>
          Hacer {{ ev.puntajes.hacer }} · Contener {{ ev.puntajes.contener }} ·
          Solucionar {{ ev.puntajes.solucionar }} · Reaccionar {{ ev.puntajes.reaccionar }}
        </p>
        <p><strong>Fortaleza:</strong> {{ ev.feedback.fortaleza }}</p>
        <p><strong>Mejora:</strong> {{ ev.feedback.mejora }}</p>
        <p><strong>Frase alternativa:</strong> "{{ ev.feedback.frase_alternativa }}"</p>
        <p><strong>Microtarea:</strong> {{ ev.feedback.microtarea }} ({{ ev.feedback.fuente_texto }})</p>
        <p style="font-size:0.8rem; color:var(--color-success);">
          Privacidad (Ley 1581): La conversación fue eliminada; solo se guardaron tus puntajes.
        </p>
      </div>
    </section>
  `,
})
export class PracticarComponent implements OnInit, OnDestroy {
  sesion = signal<any>(null);
  mensajes = signal<Array<{ rol: string; mensaje: string }>>([]);
  emocion = signal<number>(6);
  evaluacion = signal<any>(null);
  cargando = signal<boolean>(false);
  segundosRestantes = signal<number>(180);
  borrador = '';
  private timer?: ReturnType<typeof setInterval>;

  constructor(private readonly api: ApiService) {}

  ngOnInit(): void {
    this.api.iniciarPractica().subscribe((res) => {
      this.sesion.set(res);
      this.emocion.set(res.primerMensaje.emocion ?? 6);
      this.mensajes.set([res.primerMensaje]);
      this.timer = setInterval(() => {
        if (this.segundosRestantes() > 0) {
          this.segundosRestantes.update((s) => s - 1);
        }
      }, 1000);
    });
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  formatoTiempo(): string {
    const m = Math.floor(this.segundosRestantes() / 60);
    const s = this.segundosRestantes() % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  enviar(): void {
    const s = this.sesion();
    if (!s || !this.borrador.trim()) return;
    const texto = this.borrador.trim();
    this.borrador = '';
    this.mensajes.update((list) => [...list, { rol: 'servidor', mensaje: texto }]);
    this.cargando.set(true);

    this.api.enviarMensaje(s.sesionId, texto).subscribe((res) => {
      this.cargando.set(false);
      this.emocion.set(res.ciudadano.emocion);
      this.mensajes.update((list) => [...list, { rol: 'ciudadano', mensaje: res.ciudadano.mensaje }]);
      if (res.ciudadano.termino) {
        this.cerrar();
      }
    });
  }

  cerrar(): void {
    const s = this.sesion();
    if (!s) return;
    if (this.timer) clearInterval(this.timer);
    this.api.cerrarPractica(s.sesionId).subscribe((res) => {
      this.evaluacion.set(res.evaluacion);
    });
  }
}
