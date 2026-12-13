import { FichaCaso } from '../../../shared/domain/ficha-caso';

export type Autor = 'ciudadano' | 'servidor';

export interface Turno {
  autor: Autor;
  texto: string;
  /** Emoción del ciudadano tras su mensaje (0 = tranquilo, 10 = máxima frustración). */
  emocion?: number;
  en: number;
}

export type MotivoCierre = 'resuelto' | 'perdio_paciencia' | 'tiempo_agotado' | 'turnos_agotados' | 'cerrada_por_servidor';

/**
 * Conversación efímera de una práctica. Vive solo en memoria y se borra al cerrar
 * (Ley 1581: no se guarda la conversación, solo los puntajes).
 */
export class Conversacion {
  readonly turnos: Turno[] = [];
  emocion: number;
  terminada = false;
  motivo?: MotivoCierre;
  datosPersonalesFiltrados = 0;
  /** Estado que usa el simulador determinista (modo demo). */
  readonly hechosRevelados = new Set<number>();
  readonly pasosCubiertos = new Set<number>();

  constructor(
    readonly id: string,
    readonly cuidadorId: number,
    readonly ficha: FichaCaso,
    readonly inicio: number,
    readonly duracionMs: number,
  ) {
    this.emocion = ficha.emocion_inicial;
  }

  agregar(autor: Autor, texto: string, en: number, emocion?: number) {
    this.turnos.push({ autor, texto, en, emocion });
  }

  turnosServidor(): number {
    return this.turnos.filter((t) => t.autor === 'servidor').length;
  }

  textosServidor(): string[] {
    return this.turnos.filter((t) => t.autor === 'servidor').map((t) => t.texto);
  }

  ultimoServidor(): string {
    return [...this.turnos].reverse().find((t) => t.autor === 'servidor')?.texto ?? '';
  }

  /** Tiempo vencido, con 10 s de gracia por latencia de red. */
  vencida(ahora: number): boolean {
    return ahora - this.inicio > this.duracionMs + 10_000;
  }

  segundosRestantes(ahora: number): number {
    return Math.max(0, Math.ceil((this.inicio + this.duracionMs - ahora) / 1000));
  }

  terminar(motivo: MotivoCierre) {
    if (!this.terminada) {
      this.terminada = true;
      this.motivo = motivo;
    }
  }
}
