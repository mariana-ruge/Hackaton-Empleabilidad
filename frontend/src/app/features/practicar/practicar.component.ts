import { Component, computed, inject, Injectable, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { CuidaStore } from '../../core/cuida.store';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { CasoPublico, ResultadoPractica } from '../../core/models';
import { AvatarCiudadanoComponent } from '../../shared/ui/avatar-ciudadano.component';
import { CronometroComponent, MedidorAnimoComponent } from '../../shared/ui/ui.components';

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
  imports: [FormsModule, AvatarCiudadanoComponent, CronometroComponent, MedidorAnimoComponent],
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

      <section class="tarjeta sala-chat" aria-live="polite" aria-label="Conversación con la ciudadanía">
        <div class="personaje-cabecera">
          <pc-avatar-ciudadano rol="ciudadano" [genero]="personaje().genero" [emocion]="emocion()" [tamano]="56" [alt]="'Personaje ' + personaje().nombre" />
          <div class="personaje-info">
            <div class="fila" style="gap: 0.5rem;">
              <strong class="personaje-nombre">{{ personaje().nombre }}</strong>
              <span class="chip">{{ personaje().rol }}</span>
            </div>
            <p class="mini suave personaje-estado">
              <span class="punto-linea" aria-hidden="true"></span>
              {{ esperando() ? 'Escribiendo respuesta…' : 'En línea · Canal ' + c.canal }}
            </p>
          </div>
        </div>

        <div class="chat">
          @for (t of turnos(); track $index) {
            <div class="chat-fila" [class.propia]="t.propio">
              <pc-avatar-ciudadano
                [rol]="t.propio ? 'servidor' : 'ciudadano'"
                [genero]="t.propio ? 'm' : personaje().genero"
                [emocion]="emocion()"
                [tamano]="36"
              />
              <div class="burbuja-msg" [class.propia]="t.propio">
                <span class="autor">{{ t.propio ? 'Tú (Servidor)' : personaje().nombre }}</span>
                <p>{{ t.texto }}</p>
              </div>
            </div>
          }
          @if (esperando()) {
            <div class="chat-fila">
              <pc-avatar-ciudadano rol="ciudadano" [genero]="personaje().genero" [emocion]="emocion()" [tamano]="36" />
              <div class="burbuja-msg escribiendo">{{ personaje().nombre }} está escribiendo…</div>
            </div>
          }
        </div>
      </section>

      @if (aviso()) { <p class="pequeno suave" role="status">{{ aviso() }}</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

      <form class="tarjeta caja-respuesta" (ngSubmit)="enviar()">
        <label for="msg">Tu respuesta</label>
        <textarea
          id="msg"
          name="msg"
          rows="3"
          maxlength="800"
          [(ngModel)]="texto"
          (keydown.enter)="alPresionarEnter($event)"
          [disabled]="terminada() || esperando()"
          placeholder="Escribe como si atendieras de verdad (Enter para enviar, Shift+Enter nueva línea)"
        ></textarea>
        <div class="fila acciones-respuesta">
          <button type="submit" class="rojo" [disabled]="!texto.trim() || terminada() || esperando()">Enviar respuesta</button>
          <button type="button" class="secundario" (click)="cerrar()" [disabled]="cerrando()">Terminar y ver resultado</button>
        </div>
        <p class="pequeno suave" style="margin: 0.5rem 0 0;">Turnos restantes: {{ turnosRestantes() }}. No escribas datos personales reales.</p>
      </form>
    } @else {
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> } @else { <p>Preparando el caso…</p> }
    }
  `,
  styles: `
    .simulador { flex-direction: column; flex-wrap: nowrap; align-items: stretch; }
    .simulador h1 { margin: 0.65rem 0 0.25rem; }
    .ancho { width: 100%; }

    .sala-chat { padding: 1.15rem 1.25rem; }
    .personaje-cabecera {
      display: flex; align-items: center; gap: 0.9rem;
      padding-bottom: 0.9rem; margin-bottom: 1rem;
      border-bottom: 1px solid var(--color-borde);
    }
    .personaje-info { display: flex; flex-direction: column; gap: 0.2rem; }
    .personaje-nombre { font-size: 1.05rem; color: var(--color-primario); }
    .personaje-estado { margin: 0; display: flex; align-items: center; gap: 0.4rem; }
    .punto-linea { width: 8px; height: 8px; border-radius: 50%; background: var(--color-verde); display: inline-block; }

    .chat { display: flex; flex-direction: column; gap: 0.8rem; }
    .chat-fila { display: flex; align-items: flex-end; gap: 0.6rem; }
    .chat-fila.propia { flex-direction: row-reverse; }

    .burbuja-msg {
      max-width: min(82%, 620px);
      padding: 0.7rem 0.95rem;
      border-radius: 14px;
      border-bottom-left-radius: 4px;
      background: var(--color-superficie-alt);
      border: 1px solid var(--color-borde);
      color: var(--color-texto);
    }
    .burbuja-msg p { margin: 0.2rem 0 0; }
    .burbuja-msg .autor { font-size: 0.72rem; font-weight: 700; color: var(--color-texto-suave); display: block; }
    .burbuja-msg.propia {
      background: var(--color-boton-primario);
      border-color: var(--color-boton-primario);
      color: #fff;
      border-bottom-left-radius: 14px;
      border-bottom-right-radius: 4px;
    }
    .burbuja-msg.propia .autor { color: rgb(255 255 255 / 0.8); }
    .burbuja-msg.escribiendo { font-style: italic; color: var(--color-texto-suave); font-size: 0.88rem; }

    .acciones-respuesta { margin-top: 0.65rem; }
    .caja-respuesta { margin-bottom: 1.5rem; }
  `,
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

  readonly personaje = computed<{ nombre: string; rol: string; genero: 'f' | 'm' }>(() => {
    const p = (this.caso()?.perfil ?? '').toLowerCase();
    if (p.includes('emprendedora')) return { nombre: 'Laura Gómez', rol: 'Emprendedora', genero: 'f' };
    if (p.includes('emprendedor')) return { nombre: 'Carlos Ramírez', rol: 'Emprendedor', genero: 'm' };
    if (p.includes('adulta mayor') || p.includes('abuela') || p.includes('pensionada')) return { nombre: 'Doña Carmen', rol: 'Adulta mayor', genero: 'f' };
    if (p.includes('adulto mayor') || p.includes('pensionado')) return { nombre: 'Don Hernando', rol: 'Adulto mayor', genero: 'm' };
    if (p.includes('madre') || p.includes('gestante') || p.includes('embaraz')) return { nombre: 'Sofía Morales', rol: 'Ciudadana', genero: 'f' };
    if (p.includes('joven') || p.includes('estudiante') || p.includes('adolescente')) return { nombre: 'Mateo Rojas', rol: 'Ciudadano', genero: 'm' };
    if (p.includes('mujer') || p.includes('señora') || p.includes('usuaria') || p.includes('ciudadana')) return { nombre: 'Marta Rodríguez', rol: 'Ciudadana', genero: 'f' };
    return { nombre: 'Camilo Torres', rol: 'Ciudadano', genero: 'm' };
  });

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

  alPresionarEnter(event: Event) {
    const ke = event as KeyboardEvent;
    if (ke.shiftKey) return;
    ke.preventDefault();
    if (!this.terminada() && !this.esperando() && this.texto.trim()) {
      this.enviar();
    }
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
