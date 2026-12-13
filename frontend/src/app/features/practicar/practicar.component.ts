import { Component, inject, Injectable, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CuidaStore } from '../../core/cuida.store';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { CasoPublico, ResultadoPractica } from '../../core/models';
import { BurbujaComponent, CronometroComponent, MedidorAnimoComponent } from '../../shared/ui/ui.components';

/** Guarda el último resultado para mostrarlo en /resultado (no se persiste en el navegador). */
@Injectable({ providedIn: 'root' })
export class UltimoResultado {
  readonly valor = signal<ResultadoPractica | null>(null);
}

interface Turno {
  propio: boolean;
  texto: string;
}

@Component({
  selector: 'pc-practicar',
  imports: [FormsModule, BurbujaComponent, CronometroComponent, MedidorAnimoComponent],
  template: `
    @if (caso(); as c) {
      <section class="tarjeta cabecera-pagina simulador">
        <div class="fila entre ancho">
          <span class="fila"><span class="chip amarillo">Simulador IA</span><span class="chip">{{ c.canal }}</span></span>
          <pc-cronometro [segundos]="segundos()" />
        </div>
        <h1>{{ c.titulo }}</h1>
        <p class="suave pequeno">{{ c.perfil }}</p>
        @if (razon()) { <p class="pequeno">{{ razon() }}</p> }
        <pc-medidor-animo [emocion]="emocion()" />
      </section>

      <section class="chat" aria-live="polite" aria-label="Conversación">
        @for (t of turnos(); track $index) {
          <pc-burbuja [propia]="t.propio">{{ t.texto }}</pc-burbuja>
        }
        @if (esperando()) { <p class="suave pequeno">El ciudadano está escribiendo…</p> }
      </section>

      @if (aviso()) { <p class="pequeno suave" role="status">{{ aviso() }}</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

      <form class="tarjeta" (ngSubmit)="enviar()">
        <label for="msg">Tu respuesta</label>
        <textarea id="msg" name="msg" rows="3" maxlength="800" [(ngModel)]="texto" [disabled]="terminada() || esperando()" placeholder="Escribe como si atendieras de verdad"></textarea>
        <div class="fila entre" style="margin-top: 0.5rem">
          <button type="button" class="secundario" (click)="cerrar()" [disabled]="cerrando()">Terminar y ver resultado</button>
          <button type="submit" [disabled]="!texto.trim() || terminada() || esperando()">Enviar</button>
        </div>
        <p class="pequeno suave">Turnos restantes: {{ turnosRestantes() }}. No escribas datos personales reales.</p>
      </form>
    } @else {
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> } @else { <p>Preparando el caso…</p> }
    }
  `,
  styles: `.chat { display: flex; flex-direction: column; margin-bottom: var(--espacio); } .simulador { flex-direction: column; flex-wrap: nowrap; align-items: stretch; } .simulador h1 { margin: 0.75rem 0 0.25rem; } .ancho { width: 100%; }`,
})
export class PracticarComponent implements OnDestroy {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly ultimo = inject(UltimoResultado);
  private readonly store = inject(CuidaStore);
  private readonly ruta = inject(ActivatedRoute);

  readonly caso = signal<CasoPublico | null>(null);
  readonly razon = signal('');
  readonly turnos = signal<Turno[]>([]);
  readonly emocion = signal(0);
  readonly segundos = signal(180);
  readonly turnosRestantes = signal(0);
  readonly esperando = signal(false);
  readonly terminada = signal(false);
  readonly cerrando = signal(false);
  readonly aviso = signal('');
  readonly error = signal('');
  texto = '';

  private id = '';
  private reloj?: ReturnType<typeof setInterval>;

  constructor() {
    const casoId = this.ruta.snapshot.queryParamMap.get('caso') ?? undefined;
    this.api.iniciarPractica(casoId).subscribe({
      next: (p) => {
        this.id = p.practicaId;
        this.caso.set(p.caso);
        this.razon.set(p.razon);
        this.emocion.set(p.emocion);
        this.segundos.set(p.duracionSeg);
        this.turnosRestantes.set(p.maxTurnos);
        this.turnos.set([{ propio: false, texto: p.mensaje }]);
        this.reloj = setInterval(() => {
          this.segundos.update((s) => s - 1);
          if (this.segundos() <= 0) this.cerrar();
        }, 1000);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  enviar() {
    const texto = this.texto.trim();
    if (!texto) return;
    this.texto = '';
    this.turnos.update((t) => [...t, { propio: true, texto }]);
    this.esperando.set(true);
    this.api.enviarMensaje(this.id, texto).subscribe({
      next: (r) => {
        this.esperando.set(false);
        if (r.mensaje) this.turnos.update((t) => [...t, { propio: false, texto: r.mensaje! }]);
        this.emocion.set(r.emocion);
        this.segundos.set(r.segundosRestantes);
        this.turnosRestantes.set(r.turnosRestantes);
        this.aviso.set(r.datosPersonalesFiltrados.length ? `Ocultamos datos personales de tu mensaje (${r.datosPersonalesFiltrados.join(', ')}).` : '');
        if (r.termino) {
          this.terminada.set(true);
          setTimeout(() => this.cerrar(), 1200);
        }
      },
      error: (e) => {
        this.esperando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  cerrar() {
    if (this.cerrando() || !this.id) return;
    this.cerrando.set(true);
    clearInterval(this.reloj);
    this.api.cerrarPractica(this.id).subscribe({
      next: (r) => {
        this.ultimo.valor.set(r);
        this.store.cargar();
        this.router.navigate(['/resultado']);
      },
      error: (e) => {
        this.cerrando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  ngOnDestroy() {
    clearInterval(this.reloj);
  }
}
