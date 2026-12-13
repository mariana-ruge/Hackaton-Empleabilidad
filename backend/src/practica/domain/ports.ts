import {
  EvaluacionHibrida,
  FichaCaso,
  MetricasLenguajeClaro,
  RespuestaAsistente,
  RespuestaCiudadano,
  Turno,
  WikiDoc,
} from '../../shared/domain/types';

export interface SesionActiva {
  id: string;
  cuidadorId: string;
  casoId: string;
  turnos: Turno[];
  emocionActual: number;
  iniciadaEl: string;
  expiraEl: number;
}

export interface ProveedorIAPort {
  readonly nombre: string;
  ciudadano(ficha: FichaCaso, turnos: Turno[], emocionActual: number): Promise<RespuestaCiudadano>;
  evaluar(
    ficha: FichaCaso,
    turnos: Turno[],
    rubricaTexto: string,
    metricasCodigo: MetricasLenguajeClaro,
  ): Promise<EvaluacionHibrida>;
  responder(pregunta: string, docsAprobados: WikiDoc[]): Promise<RespuestaAsistente>;
}

export interface PiiFilterPort {
  filtrar(texto: string): { textoLimpio: string; hallazgos: string[] };
}

export interface SesionRepositoryPort {
  guardar(sesion: SesionActiva): void;
  obtener(id: string): SesionActiva | undefined;
  eliminar(id: string): boolean;
  limpiarExpiradas(): void;
}

export const TOKENS = {
  PROVEEDOR_IA: Symbol('PROVEEDOR_IA'),
  PROVEEDOR_RESPALDO: Symbol('PROVEEDOR_RESPALDO'),
  RED_ADAPTATIVA: Symbol('RED_ADAPTATIVA'),
  EVALUADOR_VOZ: Symbol('EVALUADOR_VOZ'),
  MODELO_HABILIDADES: Symbol('MODELO_HABILIDADES'),
  PII_FILTER: Symbol('PII_FILTER'),
  SESION_REPO: Symbol('SESION_REPO'),
} as const;
