import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService, mensajeError } from '../../core/auth';
import { CuidaStore } from '../../core/cuida.store';
import { Capsula, COLOR_DIMENSION, DIMENSIONES, NOMBRE_DIMENSION, Pendientes, RetoHoy } from '../../core/models';
import { ProgramaRealComponent } from '../../shared/ui/programa-real.component';
import { IconoComponent } from '../../shared/ui/icono.component';

/** 1. Inicio — Servidor Público (mockup). */
@Component({
  selector: 'pc-inicio',
  imports: [RouterLink, IconoComponent, ProgramaRealComponent],
  templateUrl: './inicio.component.html',
  styleUrl: './inicio.component.css',
})
export class InicioComponent {
  readonly auth = inject(AuthService);
  readonly store = inject(CuidaStore);
  private readonly api = inject(ApiService);

  readonly pendientes = signal<Pendientes | null>(null);
  readonly reto = signal<RetoHoy | null>(null);
  readonly capsulas = signal<Capsula[]>([]);
  readonly agenda = signal(false);
  readonly pulsoOk = signal(false);
  readonly error = signal('');
  readonly dimensiones = DIMENSIONES;
  readonly nombreDimension = NOMBRE_DIMENSION;
  readonly colorDimension = COLOR_DIMENSION;

  readonly etapaActual = computed(() => {
    const r = this.store.resumen();
    return r?.ruta.etapas.find((e) => e.estado === 'En curso') ?? null;
  });

  /** Cápsula sugerida: la primera sin completar de la dimensión más baja (o cualquiera pendiente). */
  readonly capsulaSugerida = computed(() => {
    const baja = this.store.resumen()?.capacidades.dimensionMasBaja;
    const pendientes = this.capsulas().filter((c) => !c.completada);
    return pendientes.find((c) => c.dimension === baja) ?? pendientes[0] ?? null;
  });

  readonly desarrolladas = computed(() => this.store.resumen()?.habilidades.filter((h) => h.desarrollada).length ?? 0);

  readonly anio = new Date().getFullYear();

  constructor() {
    effect(() => {
      const u = this.auth.usuario();
      if (u?.rol === 'cuidador' && u.consentimiento) {
        this.api.pendientes(u.id).subscribe({ next: (p) => this.pendientes.set(p), error: (e) => this.error.set(mensajeError(e)) });
        this.api.retoHoy().subscribe({ next: (r) => this.reto.set(r) });
        this.api.capsulas().subscribe({ next: (c) => this.capsulas.set(c) });
      }
    });
  }

  consentir() {
    this.api.consentir().subscribe({
      next: () => {
        const u = this.auth.usuario();
        if (u) this.auth.usuario.set({ ...u, consentimiento: true });
        this.store.cargar();
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  pulso(valor: number) {
    this.api.pulso(valor, 'antes').subscribe({ next: () => this.pulsoOk.set(true), error: (e) => this.error.set(mensajeError(e)) });
  }
}
