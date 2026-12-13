import { FichaCaso } from '../../../shared/domain/ficha-caso';
import { Eje, Puntajes } from '../../../shared/domain/tipos';
import { Conversacion, Turno } from '../entities/conversacion';

// ---- IA ----

export interface RespuestaCiudadano {
  mensaje: string;
  emocion: number;
  hechosRevelados: string[];
  termino: boolean;
  motivo?: 'resuelto' | 'perdio_paciencia' | 'tiempo_agotado';
}

/** Ciudadano ficticio. Recibe la conversación cuyo último turno es del servidor. */
export interface CiudadanoIAPort {
  readonly nombre: string;
  responder(conv: Conversacion): Promise<RespuestaCiudadano>;
}

export interface EvidenciaEje {
  eje: Eje;
  cita: string;
  justificacion: string;
}

export interface FeedbackPractica {
  fortaleza: string;
  mejora: string;
  frase_alternativa: string;
  microtarea: string;
}

export interface EvaluacionIA {
  puntajes: Puntajes;
  evidencias: EvidenciaEje[];
  feedback: FeedbackPractica;
  proveedor: string;
}

export interface EvaluadorIAPort {
  readonly nombre: string;
  evaluar(ficha: FichaCaso, turnos: Turno[]): Promise<EvaluacionIA>;
}

// ---- Persistencia ----

export interface PracticaResumen {
  casoId: string;
  puntajes: Puntajes;
  xp: number;
  fecha: Date;
}

export interface NuevaPractica {
  cuidadorId: number;
  casoId: string;
  puntajes: Puntajes;
  xp: number;
  xpEjes: Puntajes;
  proveedor: string;
  rubricaVersion: string;
  /** Si el cuidador subió de nivel con esta práctica. */
  nuevoNivel?: string;
  xpTotal: number;
}

export interface PracticaRepositorio {
  /** Del más reciente al más antiguo. */
  historial(cuidadorId: number, n: number): Promise<PracticaResumen[]>;
  xpHoy(cuidadorId: number): Promise<number>;
  xpTotal(cuidadorId: number): Promise<number>;
  vecesCaso(cuidadorId: number, casoId: string): Promise<number>;
  guardar(p: NuevaPractica): Promise<void>;
}

export interface CasoRepositorio {
  aprobados(): Promise<FichaCaso[]>;
}

export interface ConversacionStore {
  guardar(c: Conversacion): void;
  obtener(id: string): Conversacion | undefined;
  borrar(id: string): void;
}

export interface FiltroPiiPort {
  filtrar(texto: string): { texto: string; hallazgos: string[] };
}

export const PRACTICA_TOKENS = {
  CIUDADANO: Symbol('CIUDADANO'),
  EVALUADOR: Symbol('EVALUADOR'),
  CASOS: Symbol('CASOS'),
  PRACTICAS: Symbol('PRACTICAS'),
  CONVERSACIONES: Symbol('CONVERSACIONES'),
  FILTRO_PII: Symbol('FILTRO_PII'),
  INICIAR: Symbol('INICIAR'),
  ENVIAR: Symbol('ENVIAR'),
  CERRAR: Symbol('CERRAR'),
} as const;
