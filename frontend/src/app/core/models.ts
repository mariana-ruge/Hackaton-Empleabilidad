/** Tipos del contrato de API (docs/contrato-api.md). */
export type Eje = 'hacer' | 'contener' | 'solucionar' | 'reaccionar';
export type Puntajes = Record<Eje, number>;
export type Rol = 'cuidador' | 'lider_entidad' | 'direccion_calidad';

export const EJES: Eje[] = ['hacer', 'contener', 'solucionar', 'reaccionar'];
export const NOMBRE_EJE: Record<Eje, string> = {
  hacer: 'Hacer',
  contener: 'Contener',
  solucionar: 'Solucionar',
  reaccionar: 'Reaccionar',
};

export interface UsuarioDemo {
  id: number;
  alias: string;
  rol: Rol;
  cargo: string;
  entidad: string;
  header: string;
}

export interface Yo {
  id: number;
  alias: string;
  rol: Rol;
  entidadId: number;
  entidad: string;
  cargo: string;
  canal: string;
  consentimiento: boolean;
  xp: number;
}

export interface CasoPublico {
  id: string;
  titulo: string;
  canal: string;
  perfil: string;
  enfoque_diferencial: boolean;
  ejes: Eje[];
  fuente: string;
}

export interface PracticaIniciada {
  practicaId: string;
  caso: CasoPublico;
  razon: string;
  mensaje: string;
  emocion: number;
  duracionSeg: number;
  maxTurnos: number;
}

export interface TurnoRespondido {
  mensaje: string | null;
  emocion: number;
  termino: boolean;
  motivo: string | null;
  segundosRestantes: number;
  turnosRestantes: number;
  datosPersonalesFiltrados: string[];
}

export interface ResultadoPractica {
  casoId: string;
  titulo: string;
  motivoCierre: string;
  emocionInicial: number;
  emocionFinal: number;
  puntajes: Puntajes;
  evidencias: Array<{ eje: Eje; cita: string; justificacion: string }>;
  lenguajeClaro: {
    promedio_palabras_por_frase: number;
    alertas_jerga: string[];
    alertas_apelativos: string[];
    tiene_cierre_resumen: boolean;
    razones_tope: string[];
  };
  feedback: { fortaleza: string; mejora: string; frase_alternativa: string; microtarea: string; fuente: string; fuente_wiki_id: string };
  xp: { ganada: number; porEje: Puntajes; repetido: boolean; topeAlcanzado: boolean };
  xpTotal: number;
  nivel: string;
  subioDeNivel: boolean;
  siguienteNivel: { nombre: string; faltan: number } | null;
}

export interface Recomendacion {
  sesion: string;
  curso: string;
  microtarea: string;
  wiki: string;
}

export interface Trayectoria {
  nivel: string;
  xp: number;
  xpPorEje: Puntajes;
  siguienteNivel: { nombre: string; faltan: number } | null;
  rachaSemanal: number;
  brechas: { promedios: Puntajes | null; practicasConsideradas: number; ejeMasBajo: Eje | null };
  recomendacion: Recomendacion | null;
  certificacion: { sesionesAnio: number; meta: number; certificado: boolean };
  proximoPaso: string;
  percentilEntidad: number | null;
  posicionEntidad: { puesto: number | null; total: number };
  metaColectivaMes: { practicas: number; meta: number; avance: number };
  lineaDeTiempo: Array<{ tipo: string; fecha: string; datos: Record<string, any> }>;
}

export interface PreguntaRecordacion {
  id: string;
  tema: string;
  pregunta: string;
  opciones: string[];
}

export interface Pendientes {
  casoDelDia: { caso: CasoPublico; razon: string } | null;
  recordacion: PreguntaRecordacion | null;
}

export interface WikiDoc {
  id: string;
  titulo: string;
  contenido: string;
  fuente: string;
  etiquetas: string[];
  estado: string;
  revisado_el: string | null;
}

export interface RespuestaAsistente {
  respuesta: string;
  fuentes: Array<{ doc_id: string; titulo: string; fuente: string }>;
  sin_cobertura: boolean;
}

export interface Consejo {
  resumen: string;
  hacer: string;
  contener: string;
  solucionar: string;
  reaccionar: string;
  frase_sugerida: string;
  evitar: string[];
  enlaces?: Array<{ entidad: string; url: string }>;
  fuentes: Array<{ doc_id: string; titulo: string; fuente: string }>;
  datos_ocultados: boolean;
  proveedor: string;
}

export interface ValorIndicador {
  valor: number | null;
  n: number;
  suprimido: boolean;
}

export interface Tablero {
  periodo: string;
  periodosDisponibles: string[];
  nota: string;
  entidades: Array<{
    entidadId: number;
    nombre: string;
    indicadores: { satisfaccion: ValorIndicador; recurrentes: ValorIndicador; recordacion: ValorIndicador; usoActivo: ValorIndicador };
    ejes: { promedios: Puntajes | null; cuidadores: number; practicas: number };
    ejeMasDebil: Eje | null;
    recomendacionSiguienteSesion: Recomendacion | null;
    avanceCertificacion: ValorIndicador & { umbral: number; alcanzado: boolean };
  }>;
  ranking: Array<{ puesto: number; puntaje: number; cuidadores: number; nombre: string; esMiEntidad: boolean }>;
}

export interface CasoAdmin {
  id: string;
  titulo: string;
  canal: string;
  estado: string;
  tienePrueba: boolean;
}

// ---------- CUIDA ----------
export type Dimension = 'tecnicas' | 'socioemocionales' | 'estrategicas';
export const DIMENSIONES: Dimension[] = ['tecnicas', 'socioemocionales', 'estrategicas'];
export const NOMBRE_DIMENSION: Record<Dimension, string> = {
  tecnicas: 'Capacidades técnicas',
  socioemocionales: 'Capacidades socioemocionales',
  estrategicas: 'Capacidades estratégicas',
};
export const CORTO_DIMENSION: Record<Dimension, string> = { tecnicas: 'Técnicas', socioemocionales: 'Socioemoc.', estrategicas: 'Estratégicas' };
export const COLOR_DIMENSION: Record<Dimension, string> = { tecnicas: 'azul', socioemocionales: 'rojo', estrategicas: 'verde' };
export type Capacidades = Record<Dimension, number>;
export type NivelCapacidad = 'Inicial' | 'En desarrollo' | 'Competente' | 'Avanzado';
export const RANGOS_NIVEL: Array<{ nivel: NivelCapacidad; rango: string; color: string }> = [
  { nivel: 'Inicial', rango: '0 - 40%', color: '#6b7a8d' },
  { nivel: 'En desarrollo', rango: '41 - 69%', color: '#004182' },
  { nivel: 'Competente', rango: '70 - 85%', color: '#d7281e' },
  { nivel: 'Avanzado', rango: '86 - 100%', color: '#146c43' },
];

export interface Insignia {
  id: string;
  nombre: string;
  descripcion: string;
  nivel: string;
  avance: number;
  meta: number;
  unidad: string;
  obtenida: boolean;
  aspiracional?: boolean;
}

export interface EtapaRuta {
  numero: number;
  nombre: string;
  minutos: number | null;
  objetivo: string;
  actividades: string;
  avance: number;
  estado: 'Completada' | 'En curso' | 'Pendiente';
  accion: { texto: string; ruta: string };
}

export interface ResumenCuida {
  perfil: { id: number; alias: string; cargo: string; canal: string; entidad: string; antiguedad: { anios: number; meses: number } };
  capacidades: {
    inicial: Capacidades | null;
    actual: Capacidades | null;
    global: number | null;
    nivel: NivelCapacidad | null;
    dimensionMasBaja: Dimension | null;
    explicacion: string;
  };
  evolucion: Array<{ mes: string; etiqueta: string; global: number | null; practicas: number }>;
  ruta: { etapas: EtapaRuta[]; avance: number; recomendacion: string };
  habilidades: Array<{ nombre: string; porcentaje: number; desarrollada: boolean }>;
  logros: {
    insignias: Insignia[];
    obtenidas: number;
    rachaSemanas: number;
    rachaDiasSemana?: Array<{ dia: string; fecha: string; activo: boolean; esHoy: boolean }>;
    retosCompletados: number;
    certificaciones: number;
  };
  progreso: {
    horas: number;
    retosCompletados: number;
    promedioSimulador: number | null;
    practicasAnio: number;
    sesionesAnio: number;
    certificadoAnio: boolean;
    sesionesPrograma?: Array<{ numero: number; fecha: string | null; curso: string | null }>;
    recientes: Array<{ casoId: string; titulo: string; fecha: string; puntuacion: number }>;
  };
  certificaciones: Array<{ titulo: string; detalle: string; fecha: string | null; enlace?: Enlace }>;
  lineaDeTiempo: Array<{ tipo: string; fecha: string; titulo: string; detalle: string; enlace?: Enlace }>;
  asignaciones: Array<{ id: number; tipo: 'caso' | 'capsula'; refId: string; titulo: string; fecha: string }>;
  retoHoyRespondido: boolean;
}

export interface PreguntaDiagnostico {
  id: string;
  dimension: Dimension;
  caso: string;
  pregunta: string;
  opciones: string[];
}

export interface RetoHoy {
  id: string;
  categoria: string;
  nivel: string;
  minutos: number;
  pregunta: string;
  opciones: string[];
  respondido: ResultadoReto & { opcion: number | null } | null;
}

export interface ResultadoReto {
  correcta: boolean;
  correctaIndice: number;
  explicacion: string;
  fuente: string;
}

export interface Capsula {
  id: string;
  tipo: string;
  titulo: string;
  minutos: number;
  dimension: Dimension;
  puntos: string[];
  fuente: string;
  casoId?: string;
  completada: boolean;
}

export interface ResumenEntidad {
  entidad: { id: number; nombre: string } | null;
  entidades: Array<{ id: number; nombre: string }>;
  canal: string | null;
  canales: string[];
  kpis: { totalServidores: number; participantes: number; certificados: number; porcentajeCertificacion: number; participacionMes: number; brechasCriticas: number };
  avancePorCanal: Array<{ canal: string; servidores: number; avance: number | null; suprimido: boolean }>;
  brechasPorDimension: Array<{ dimension: Dimension; nombre: string; valor: number | null; prioridad: boolean }>;
  suprimido: boolean;
  nota: string;
}

export interface ServidorGestion {
  id: number;
  alias: string;
  cargo: string;
  canal: string;
  avance: number | null;
  nivel: NivelCapacidad | null;
  capacidades: Capacidades | null;
  brechaPrincipal: { dimension: Dimension; nombre: string; valor: number } | null;
  practicasMes: number;
  certificado: boolean;
  asignacionesPendientes: number;
}

export interface CatalogoRetos {
  casos: Array<{ id: string; titulo: string; canal: string }>;
  capsulas: Array<{ id: string; titulo: string; tipo: string; dimension: Dimension }>;
}

export interface Seguimiento {
  total: number;
  cumplidas: number;
  asignaciones: Array<{ id: number; cuidadorId: number; alias: string; tipo: 'caso' | 'capsula'; refId: string; titulo: string; fecha: string; cumplida: boolean }>;
}

export interface EntidadDistrital {
  puesto: number;
  entidadId: number;
  nombre: string;
  vinculados: number;
  participantes: number;
  certificados: number;
  porcentajeCertificacion: number;
  avance: number | null;
  dimensiones: Record<Dimension, number | null>;
  dimensionMasBaja: { dimension: Dimension; nombre: string; valor: number | null } | null;
  estado: 'Óptimo' | 'En meta' | 'Acompañamiento';
}

export interface ResumenDistrital {
  kpis: {
    entidadesParticipantes: number;
    servidoresVinculados: number;
    servidoresCertificados: number;
    porcentajeCertificacion: number;
    satisfaccion: number | null;
    evolucionCapacidades: number | null;
  };
  ranking: EntidadDistrital[];
  alertas: Array<{ entidadId: number; nombre: string; porcentajeCertificacion: number; mensaje: string }>;
  brechasDistritales: Array<{ dimension: Dimension; nombre: string; valor: number }>;
  certificadosPorMes: Array<{ mes: string; etiqueta: string; maximo: number; entidades: Array<{ entidadId: number; nombre: string; certificados: number; variacion: number | null }> }>;
  umbralCertificacion: number;
  nota: string;
}

export const NOMBRE_CANAL: Record<string, string> = { telefonico: 'Atención telefónica', presencial: 'Atención presencial', chat: 'Atención por chat' };

// ---------- Cursos de formación (insignias) ----------
export interface CursoResumen {
  id: string;
  nombre: string;
  grupo: string;
  color: string;
  minutos: number;
  descripcion: string;
  preguntas: number;
  aprobado: boolean;
  mejor: number | null;
  intentos: number;
  fechaInsignia: string | null;
}

export interface CursoDetalle {
  id: string;
  nombre: string;
  grupo: string;
  color: string;
  minutos: number;
  descripcion: string;
  leccion: string[];
  fuente: string;
  preguntas: Array<{ pregunta: string; opciones: string[] }>;
  aprobado: boolean;
  mejor: number | null;
  intentos: number;
}

export interface ResultadoCurso {
  aciertos: number;
  total: number;
  porcentaje: number;
  aprobado: boolean;
  insigniaNueva: boolean;
  nombre: string;
  detalle: Array<{ correcta: boolean; correctaIndice: number; elegida: number | null; explicacion: string }>;
}

/** Imagen de la insignia de un curso (public/insignias). */
export const imagenInsignia = (id: string) => `/insignias/${id}.png`;

/** A dónde lleva un elemento del perfil: ruta, parámetros y ancla opcional. */
export interface Enlace {
  ruta: string;
  query?: Record<string, string>;
  ancla?: string;
}

/** Actividad que suma a cada insignia: el criterio está en backend/src/cuida/domain/capacidades.ts. */
export const AVANZAR_INSIGNIA: Record<string, { texto: string; pista: string; ruta: string; query?: Record<string, string> }> = {
  corazon: { texto: 'Practicar empatía', pista: 'Cuenta cada simulación con 4/4 en Contener.', ruta: '/practicar', query: { caso: 'chat-contencion-cambio-02' } },
  faro: { texto: 'Practicar orientación', pista: 'Cuenta cada simulación con 3/4 o más en Solucionar.', ruta: '/practicar', query: { caso: 'tel-remision-entidad-02' } },
  guardian: { texto: 'Responder el reto del día', pista: 'Cuenta cada reto diario respondido bien.', ruta: '/retos' },
  voz: { texto: 'Practicar lenguaje claro', pista: 'Cuenta cada simulación con 3/4 o más en Hacer y en Solucionar.', ruta: '/practicar', query: { caso: 'chat-info-incompleta-01' } },
  mano: { texto: 'Practicar atención diferencial', pista: 'Cuenta cada simulación de un caso con enfoque diferencial.', ruta: '/practicar', query: { caso: 'pres-discapacidad-01' } },
  gran: { texto: 'Seguir mi ruta', pista: 'Sube tus 3 dimensiones a nivel Avanzado con el diagnóstico y la práctica.', ruta: '/ruta' },
};

/** Cifras del programa calculadas en la base (asistencia y certificaciones del año). */
export interface ProgramaReal {
  anio: number;
  servidoresEntrenados: number;
  sesiones: number;
  listosParaCertificarse: number;
  registrosPorDia: [string, number][];
  listosPorEntidad: [string, number][];
}

/** Resultado de subir un CSV de asistencia o pruebas. */
export interface ResultadoCarga {
  cargaId: number;
  tipo: 'asistencia' | 'pruebas';
  filas: number;
  insertadas: number;
  duplicadas: number;
  certificadosNuevos: number;
  errores: Array<{ fila: number; mensaje: string }>;
}

/** Una fila del historial de archivos subidos. */
export interface CargaRegistrada {
  id: number;
  tipo: 'asistencia' | 'pruebas';
  archivo: string;
  usuario: string;
  fecha: string;
  filas: number;
  insertadas: number;
  duplicadas: number;
  rechazadas: number;
  certificados: number;
}

// ---------- Etapa 2 · Ruta por modalidad y Malla Curricular ----------
export type EstadoDominioModulo = 'por_iniciar' | 'visto' | 'practicado' | 'demostrado';

export interface SesionSincronicaVista {
  id: string;
  dimension: Dimension;
  titulo: string;
  minutos: number;
  horario: string;
  espacio: string;
  modalidadDetalle: string;
  accionTexto: string;
  destacada: boolean;
  moduloRelacionadoId: string;
  objetivo: string;
  inscrito: boolean;
  fechaInscripcion: string | null;
}

export interface ModuloMallaResumen {
  id: string;
  numero: number;
  dimension: Dimension;
  titulo: string;
  tituloCorto: string;
  formato: string;
  minutos: number;
  insignia: string;
  proposito: string;
  microexperiencia: { titulo: string; descripcion: string; evidencia: string };
  evaluacionSugerida: string;
  gamificacion: string;
  duracionOrientativa: string;
  fuente: string;
  validacionRequerida: string;
  avance: number;
  estadoDominio: EstadoDominioModulo;
  microleccionesCompletadas: number;
  totalMicrolecciones: number;
  aprobado: boolean;
  mejorPuntaje: number | null;
  intentos: number;
  preguntasTotal: number;
}

export interface ColumnaDimensionMalla {
  id: Dimension;
  titulo: string;
  subtitulo: string;
  icono: string;
  color: 'azul' | 'rojo' | 'verde';
  enfoqueEvaluacion: string;
  porcentaje: number;
  sincronicas: SesionSincronicaVista[];
  asincronicas: ModuloMallaResumen[];
}

export interface MallaCurricularVista {
  titulo: string;
  proposito: string;
  notaAlcance: string;
  conteos: {
    todas: number;
    sincronicas: number;
    asincronicas: number;
    insigniasGanadas: number;
    sesionesInscritas: number;
  };
  columnas: ColumnaDimensionMalla[];
  sistemaGamificacion: Array<{ elemento: string; regla: string; aplicacion: string }>;
  referenciasOficiales: Array<{ nombre: string; uso: string; url: string }>;
}

export interface MicroleccionMallaVista {
  id: string;
  titulo: string;
  minutos: number;
  objetivo: string;
  contenido: string[];
  actividad: string;
  evidencia: string;
  completada: boolean;
}

export interface ModuloMallaDetalle extends ModuloMallaResumen {
  microlecciones: MicroleccionMallaVista[];
  preguntas: Array<{ pregunta: string; opciones: string[] }>;
  sesionesRelacionadas: Array<Omit<SesionSincronicaVista, 'fechaInscripcion'>>;
}

export interface ResultadoModuloMalla {
  moduloId: string;
  titulo: string;
  insignia: string;
  insigniaNueva: boolean;
  aciertos: number;
  total: number;
  porcentaje: number;
  aprobado: boolean;
  avance: number;
  estadoDominio: EstadoDominioModulo;
  detalle: Array<{ correcta: boolean; correctaIndice: number; elegida: number | null; explicacion: string }>;
}
