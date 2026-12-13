import { Component, computed, effect, ElementRef, inject, OnInit, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService, mensajeError } from '../../core/auth';
import { CuidaStore } from '../../core/cuida.store';
import { Capsula, NOMBRE_DIMENSION, Pendientes, ResultadoReto, RetoHoy } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

const COLOR_TIPO: Record<string, string> = { 'Cápsula': 'azul', 'Pregunta rápida': 'rojo', 'Lectura corta': 'amarillo', 'Caso práctico': 'verde' };

/** 5. Retos diarios y Simulador IA (mockup). */
@Component({
  selector: 'pc-retos',
  imports: [RouterLink, IconoComponent],
  templateUrl: './retos.component.html',
  styleUrl: './retos.component.css',
})
export class RetosComponent implements OnInit {
  readonly store = inject(CuidaStore);
  private readonly api = inject(ApiService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly visor = viewChild<ElementRef<HTMLDialogElement>>('visor');

  readonly pestana = signal<'reto' | 'simulador'>('reto');
  readonly reto = signal<RetoHoy | null>(null);
  readonly elegida = signal<number | null>(null);
  readonly resultado = signal<ResultadoReto | null>(null);
  readonly capsulas = signal<Capsula[]>([]);
  readonly abierta = signal<Capsula | null>(null);
  readonly pendientes = signal<Pendientes | null>(null);
  readonly error = signal('');
  readonly nombreDimension = NOMBRE_DIMENSION;

  readonly respuesta = computed(() => this.resultado() ?? this.reto()?.respondido ?? null);
  readonly opcionMarcada = computed(() => this.elegida() ?? this.reto()?.respondido?.opcion ?? null);

  constructor() {
    const auth = inject(AuthService);
    effect(() => {
      const id = auth.usuario()?.id;
      if (id) untracked(() => this.api.pendientes(id).subscribe({ next: (p) => this.pendientes.set(p) }));
    });
  }

  ngOnInit() {
    this.api.retoHoy().subscribe({ next: (r) => this.reto.set(r), error: (e) => this.error.set(mensajeError(e)) });
    this.api.capsulas().subscribe({
      next: (c) => {
        this.capsulas.set(c);
        const pedida = this.ruta.snapshot.queryParamMap.get('capsula');
        const cap = pedida ? c.find((x) => x.id === pedida) : null;
        if (cap) setTimeout(() => this.abrir(cap));
      },
    });
    if (this.ruta.snapshot.queryParamMap.get('vista') === 'simulador') this.pestana.set('simulador');
  }

  responder(opcion: number) {
    const r = this.reto();
    if (!r || this.respuesta()) return;
    this.elegida.set(opcion);
    this.api.responderReto(r.id, opcion).subscribe({
      next: (res) => {
        this.resultado.set(res);
        this.store.cargar();
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  claseOpcion(i: number) {
    const res = this.respuesta();
    if (!res) return this.opcionMarcada() === i ? 'opcion elegida' : 'opcion';
    if (i === res.correctaIndice) return 'opcion correcta';
    return this.opcionMarcada() === i ? 'opcion incorrecta' : 'opcion';
  }

  colorTipo(t: string) {
    return COLOR_TIPO[t] ?? 'azul';
  }

  abrir(c: Capsula) {
    this.abierta.set(c);
    this.visor()?.nativeElement.showModal();
  }

  cerrar() {
    this.visor()?.nativeElement.close();
    this.abierta.set(null);
    if (this.ruta.snapshot.queryParamMap.has('capsula')) this.router.navigate([], { queryParams: {} });
  }

  completar(c: Capsula) {
    this.api.completarCapsula(c.id).subscribe({
      next: () => {
        this.capsulas.update((lista) => lista.map((x) => (x.id === c.id ? { ...x, completada: true } : x)));
        this.abierta.set({ ...c, completada: true });
        this.store.cargar();
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
