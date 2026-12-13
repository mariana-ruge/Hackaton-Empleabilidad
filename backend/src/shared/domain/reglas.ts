import { Eje } from './tipos';

/** Forma de content/reglas-recomendacion.json */
export interface RecomendacionEje {
  sesion: string;
  curso: string;
  microtarea: string;
  wiki: string;
}

export interface NivelXp {
  nombre: string;
  desde: number;
}

export interface ConfigXp {
  porCompletar: number;
  porPuntoSobrePromedio: number;
  factorCasoRepetido: number;
  topeDiario: number;
  niveles: NivelXp[];
  metaMensualPracticasPorCuidador: number;
}

export interface ReglasRecomendacion {
  version: string;
  ventanaHistorialPracticas: number;
  excluirUltimosCasos: number;
  umbralKAnonimidad: number;
  diasRecordacion: number;
  recomendacionPorEje: Record<Eje, RecomendacionEje>;
  xp: ConfigXp;
}
