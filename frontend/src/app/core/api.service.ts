import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  Capsula,
  CatalogoRetos,
  PreguntaDiagnostico,
  ResultadoReto,
  ResumenCuida,
  ResumenDistrital,
  ResumenEntidad,
  RetoHoy,
  Seguimiento,
  ServidorGestion,
  CasoAdmin,
  Consejo,
  Pendientes,
  PracticaIniciada,
  RespuestaAsistente,
  ResultadoPractica,
  Tablero,
  Trayectoria,
  TurnoRespondido,
  UsuarioDemo,
  WikiDoc,
  Yo,
  CursoDetalle,
  CursoResumen,
  ResultadoCurso,
  CargaRegistrada,
  ProgramaReal,
  ResultadoCarga,
  MallaCurricularVista,
  ModuloMallaDetalle,
  ResultadoModuloMalla,
  EstadoDominioModulo,
} from './models';

/** Cliente del API. El proxy (proxy.conf.json / nginx) envía /api al backend. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api';

  usuariosDemo() { return this.http.get<UsuarioDemo[]>(`${this.base}/usuarios-demo`); }
  yo() { return this.http.get<Yo>(`${this.base}/yo`); }
  consentir() { return this.http.post<{ consentimiento: boolean }>(`${this.base}/yo/consentimiento`, {}); }

  iniciarPractica(casoId?: string) { return this.http.post<PracticaIniciada>(`${this.base}/practicas`, casoId ? { casoId } : {}); }
  enviarMensaje(id: string, texto: string) { return this.http.post<TurnoRespondido>(`${this.base}/practicas/${id}/mensajes`, { texto }); }
  cerrarPractica(id: string) { return this.http.post<ResultadoPractica>(`${this.base}/practicas/${id}/cerrar`, {}); }
  pulso(valor: number, momento: 'antes' | 'despues') { return this.http.post(`${this.base}/pulsos`, { valor, momento }); }

  trayectoria(id: number) { return this.http.get<Trayectoria>(`${this.base}/cuidadores/${id}/trayectoria`); }
  pendientes(id: number) { return this.http.get<Pendientes>(`${this.base}/cuidadores/${id}/pendientes`); }
  responderRecordacion(pregunta_id: string, respuesta: string) {
    return this.http.post<{ correcta: boolean; opcionCorrecta: string; fuente: string }>(`${this.base}/recordacion/responder`, { pregunta_id, respuesta });
  }

  wiki(incluirBorradores = false) {
    return this.http.get<WikiDoc[]>(`${this.base}/wiki`, incluirBorradores ? { params: { todos: '1' } } : {});
  }
  crearWiki(doc: { id: string; titulo: string; contenido: string; fuente: string; etiquetas: string[] }) {
    return this.http.post<{ id: string; estado: string }>(`${this.base}/wiki`, doc);
  }
  aprobarWiki(id: string) {
    return this.http.post<{ id: string; estado: string }>(`${this.base}/wiki/${id}/aprobar`, {});
  }
  preguntar(pregunta: string) { return this.http.post<RespuestaAsistente>(`${this.base}/wiki/preguntar`, { pregunta }); }
  consejo(caso: string) { return this.http.post<Consejo>(`${this.base}/wiki/consejo`, { caso }); }

  tablero(periodo?: string, entidad?: number) {
    const params: Record<string, string> = {};
    if (periodo) params['periodo'] = periodo;
    if (entidad) params['entidad'] = String(entidad);
    return this.http.get<Tablero>(`${this.base}/tablero`, { params });
  }

  casos() { return this.http.get<CasoAdmin[]>(`${this.base}/casos`); }
  probarCaso(id: string) { return this.http.post<{ aprueba: boolean; motivo: string; buena: { total: number }; mala: { total: number } }>(`${this.base}/casos/${id}/probar`, {}); }
  importarCsv(tipo: 'asistencia' | 'pruebas', archivo: File) {
    const datos = new FormData();
    datos.append('archivo', archivo);
    return this.http.post<ResultadoCarga>(`${this.base}/import/csv`, datos, { params: { tipo } });
  }
  programa() { return this.http.get<ProgramaReal>(`${this.base}/cuida/programa`); }
  cargas() { return this.http.get<CargaRegistrada[]>(`${this.base}/import/cargas`); }

  // ---------- CUIDA · servidor ----------
  resumen() { return this.http.get<ResumenCuida>(`${this.base}/cuida/resumen`); }
  resumenServidor(id: number) { return this.http.get<ResumenCuida>(`${this.base}/cuida/servidores/${id}/resumen`); }
  diagnostico() { return this.http.get<PreguntaDiagnostico[]>(`${this.base}/cuida/diagnostico`); }
  responderDiagnostico(respuestas: Record<string, number>) {
    return this.http.post<{ capacidades: Record<string, number>; global: number; nivel: string }>(`${this.base}/cuida/diagnostico`, { respuestas });
  }
  retoHoy() { return this.http.get<RetoHoy>(`${this.base}/cuida/retos/hoy`); }
  responderReto(retoId: string, opcion: number) { return this.http.post<ResultadoReto>(`${this.base}/cuida/retos/responder`, { retoId, opcion }); }
  capsulas() { return this.http.get<Capsula[]>(`${this.base}/cuida/capsulas`); }
  completarCapsula(id: string) { return this.http.post<{ id: string; completada: boolean }>(`${this.base}/cuida/capsulas/${id}/completar`, {}); }

  cursos() { return this.http.get<CursoResumen[]>(`${this.base}/cuida/cursos`); }
  curso(id: string) { return this.http.get<CursoDetalle>(`${this.base}/cuida/cursos/${id}`); }
  responderCurso(id: string, respuestas: Array<number | null>) {
    return this.http.post<ResultadoCurso>(`${this.base}/cuida/cursos/${id}/responder`, { respuestas });
  }

  // ---------- Etapa 2 · Ruta por modalidad y Malla Curricular ----------
  malla() { return this.http.get<MallaCurricularVista>(`${this.base}/cuida/malla`); }
  moduloMalla(id: string) { return this.http.get<ModuloMallaDetalle>(`${this.base}/cuida/malla/modulos/${id}`); }
  inscribirSesionMalla(id: string, cancelar = false) {
    return this.http.post<{ sesionId: string; titulo: string; horario: string; espacio: string; inscrito: boolean }>(
      `${this.base}/cuida/malla/sesiones/${id}/inscribir`,
      { cancelar },
    );
  }
  completarMicroleccionMalla(moduloId: string, unidadId: string) {
    return this.http.post<{
      moduloId: string;
      microleccionId: string;
      completada: boolean;
      avance: number;
      estadoDominio: EstadoDominioModulo;
      microleccionesCompletadas: number;
      totalMicrolecciones: number;
    }>(`${this.base}/cuida/malla/modulos/${moduloId}/microlecciones/${unidadId}`, {});
  }
  evaluarModuloMalla(id: string, respuestas: Array<number | null>) {
    return this.http.post<ResultadoModuloMalla>(`${this.base}/cuida/malla/modulos/${id}/evaluar`, { respuestas });
  }

  // ---------- CUIDA · gestión ----------
  gestionEntidad(entidad?: number | null, canal?: string | null) {
    const params: Record<string, string> = {};
    if (entidad) params['entidad'] = String(entidad);
    if (canal) params['canal'] = canal;
    return this.http.get<ResumenEntidad>(`${this.base}/gestion/entidad`, { params });
  }
  servidores(entidad?: number | null) {
    return this.http.get<ServidorGestion[]>(`${this.base}/gestion/servidores`, { params: entidad ? { entidad: String(entidad) } : {} });
  }
  catalogo() { return this.http.get<CatalogoRetos>(`${this.base}/gestion/catalogo`); }
  asignar(cuidadorIds: number[], tipo: 'caso' | 'capsula', refId: string) {
    return this.http.post<{ asignadas: number; omitidas: number; titulo: string }>(`${this.base}/gestion/asignaciones`, { cuidadorIds, tipo, refId });
  }
  seguimiento(entidad?: number | null) {
    return this.http.get<Seguimiento>(`${this.base}/gestion/asignaciones`, { params: entidad ? { entidad: String(entidad) } : {} });
  }
  distrital() { return this.http.get<ResumenDistrital>(`${this.base}/gestion/distrital`); }
  reporteExcel() { return this.http.get(`${this.base}/gestion/reporte.xlsx`, { responseType: 'blob' }); }
}
