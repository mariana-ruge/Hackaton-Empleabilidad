import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { CuidaStore } from '../../core/cuida.store';
import { Capacidades, CORTO_DIMENSION, Dimension, DIMENSIONES, NOMBRE_DIMENSION, PreguntaDiagnostico, RANGOS_NIVEL } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

const FORTALEZA: Record<Dimension, string> = {
  tecnicas: 'Dominio de procedimientos, trámites y PQRS',
  socioemocionales: 'Trato respetuoso, empatía y disposición de escucha',
  estrategicas: 'Serenidad y priorización ante cambios',
};
const OPORTUNIDAD: Record<Dimension, string> = {
  tecnicas: 'Información de trámites completa, verificada y en lenguaje claro',
  socioemocionales: 'Desescalamiento en situaciones de conflicto',
  estrategicas: 'Priorización y reacción ante información nueva u horas pico',
};
const COLOR_BARRA: Record<Dimension, string> = { tecnicas: '#004182', socioemocionales: '#d7281e', estrategicas: '#146c43' };
const META = 70;

/** 3. Diagnóstico de capacidades (mockup). */
@Component({
  selector: 'pc-diagnostico',
  imports: [RouterLink, IconoComponent],
  templateUrl: './diagnostico.component.html',
  styleUrl: './diagnostico.component.css',
})
export class DiagnosticoComponent implements OnInit {
  readonly store = inject(CuidaStore);
  private readonly api = inject(ApiService);

  readonly preguntas = signal<PreguntaDiagnostico[]>([]);
  readonly enCurso = signal(false);
  readonly indice = signal(0);
  readonly respuestas = signal<Record<string, number>>({});
  readonly enviando = signal(false);
  readonly recienTerminado = signal(false);
  readonly error = signal('');

  readonly niveles = RANGOS_NIVEL;
  readonly dimensiones = DIMENSIONES;
  readonly corto = CORTO_DIMENSION;
  readonly nombreDimension = NOMBRE_DIMENSION;
  readonly colorBarra = COLOR_BARRA;
  readonly meta = META;

  readonly capacidades = computed<Capacidades | null>(() => this.store.resumen()?.capacidades.actual ?? null);
  readonly nivelActualIdx = computed(() => {
    const actual = this.store.resumen()?.capacidades?.nivel;
    return this.niveles.findIndex((n) => n.nivel === actual);
  });
  readonly pregunta = computed(() => this.preguntas()[this.indice()] ?? null);
  readonly fortalezas = computed(() => this.reporte((v) => v >= META, FORTALEZA, true));
  readonly oportunidades = computed(() => this.reporte((v) => v < META, OPORTUNIDAD, false));

  /** Barras del gráfico: alto en px sobre 160 de área útil. */
  readonly barras = computed(() =>
    DIMENSIONES.map((d, i) => {
      const v = this.capacidades()?.[d] ?? 0;
      const alto = (v / 100) * 160;
      return { d, v, x: 60 + i * 78, y: 180 - alto, alto, color: COLOR_BARRA[d] };
    }),
  );

  ngOnInit() {
    this.store.cargar();
    this.api.diagnostico().subscribe({ next: (p) => this.preguntas.set(p), error: (e) => this.error.set(mensajeError(e)) });
  }

  comenzar() {
    this.respuestas.set({});
    this.indice.set(0);
    this.recienTerminado.set(false);
    this.enCurso.set(true);
  }

  cerrarModal() {
    if (this.enviando()) return;
    this.enCurso.set(false);
  }

  elegir(opcion: number) {
    const p = this.pregunta();
    if (!p) return;
    this.respuestas.update((r) => ({ ...r, [p.id]: opcion }));
  }

  anterior() {
    this.indice.update((i) => Math.max(0, i - 1));
  }

  siguiente() {
    if (this.indice() < this.preguntas().length - 1) {
      this.indice.update((i) => i + 1);
      return;
    }
    this.enviando.set(true);
    this.api.responderDiagnostico(this.respuestas()).subscribe({
      next: () => {
        this.enviando.set(false);
        this.enCurso.set(false);
        this.recienTerminado.set(true);
        this.store.cargar();
      },
      error: (e) => {
        this.enviando.set(false);
        this.error.set(mensajeError(e));
      },
    });
  }

  private reporte(filtro: (v: number) => boolean, textos: Record<Dimension, string>, fortaleza: boolean) {
    const c = this.capacidades();
    if (!c) return [];
    const lista = DIMENSIONES.filter((d) => filtro(c[d])).map((d) => `${textos[d]} (${c[d]} %).`);
    if (lista.length) return lista;
    // Sin dimensiones en el rango: muestra la más alta como fortaleza o la más baja como oportunidad.
    const orden = [...DIMENSIONES].sort((a, b) => c[b] - c[a]);
    const d = fortaleza ? orden[0] : orden[orden.length - 1];
    return [`${textos[d]} (${c[d]} %).`];
  }
}
