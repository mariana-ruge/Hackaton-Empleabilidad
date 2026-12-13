import { Puntajes } from '../../shared/domain/tipos';

/** Diferencia mínima (de 16 puntos posibles) entre la respuesta buena y la mala para aprobar un caso. */
export const DIFERENCIA_MINIMA = 6;

export interface ResultadoTranscripcion {
  puntajes: Puntajes;
  total: number;
  emocionFinal: number;
}

export interface ResultadoPrueba {
  buena: ResultadoTranscripcion;
  mala: ResultadoTranscripcion;
  diferencia: number;
  aprueba: boolean;
  motivo: string;
}

/** Sección 9: todo caso nuevo debe pasar la prueba "respuesta buena vs mala". */
export function juzgarPrueba(buena: ResultadoTranscripcion, mala: ResultadoTranscripcion): ResultadoPrueba {
  const diferencia = buena.total - mala.total;
  const aprueba = diferencia >= DIFERENCIA_MINIMA && buena.emocionFinal < mala.emocionFinal;
  return {
    buena,
    mala,
    diferencia,
    aprueba,
    motivo: aprueba
      ? `La respuesta buena supera a la mala por ${diferencia} puntos.`
      : `La ficha no distingue bien una buena atención de una mala (diferencia ${diferencia}; mínimo ${DIFERENCIA_MINIMA}). Revisa la solución correcta y las pistas.`,
  };
}

export interface CasoAdmin {
  id: string;
  titulo: string;
  canal: string;
  estado: 'borrador' | 'aprobado';
  entidadId: number | null;
  tienePrueba: boolean;
}

export interface CasosAdminRepositorio {
  listar(): Promise<CasoAdmin[]>;
  obtener(id: string): Promise<{ ficha: unknown; prueba: unknown; estado: string } | null>;
  crearBorrador(id: string, ficha: unknown, prueba: unknown, entidadId: number): Promise<void>;
  aprobar(id: string): Promise<void>;
}

export const CASOS_ADMIN_REPO = Symbol('CASOS_ADMIN_REPO');
