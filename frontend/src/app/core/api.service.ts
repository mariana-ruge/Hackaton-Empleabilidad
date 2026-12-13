import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

export type DemoUserId = 'demo-servidor' | 'demo-lider' | 'demo-direccion';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = '/api';
  readonly usuarioActivo = signal<DemoUserId>('demo-servidor');

  constructor(private readonly http: HttpClient) {}

  private headers(): HttpHeaders {
    return new HttpHeaders({ 'x-demo-user': this.usuarioActivo() });
  }

  cambiarUsuarioDemo(id: DemoUserId): void {
    this.usuarioActivo.set(id);
  }

  obtenerPerfil(): Observable<any> {
    return this.http.get(`${this.baseUrl}/yo`, { headers: this.headers() });
  }

  obtenerPendientes(cuidadorId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/cuidadores/${cuidadorId}/pendientes`, {
      headers: this.headers(),
    });
  }

  obtenerTrayectoria(cuidadorId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/cuidadores/${cuidadorId}/trayectoria`, {
      headers: this.headers(),
    });
  }

  listarCasos(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/casos`, { headers: this.headers() });
  }

  configurarCiudadano(payload: {
    poblacion: string;
    situacion: string;
    canal: 'presencial' | 'telefonico' | 'chat';
    emocionInicial: number;
    cicloVital: '18-28' | '29-59' | '60+';
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}/casos/configurar`, payload, { headers: this.headers() });
  }

  reentrenarIA(payload: {
    texto: string;
    perfil: 'referente' | 'ansioso' | 'inseguro';
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}/ia/reentrenar`, payload, { headers: this.headers() });
  }

  iniciarPractica(casoId?: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/practicas`,
      casoId ? { casoId } : {},
      { headers: this.headers() },
    );
  }

  enviarMensaje(sesionId: string, mensaje: string, metricasVoz?: any): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/practicas/${sesionId}/mensajes`,
      metricasVoz ? { mensaje, metricasVoz } : { mensaje },
      { headers: this.headers() },
    );
  }

  cerrarPractica(sesionId: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/practicas/${sesionId}/cerrar`,
      {},
      { headers: this.headers() },
    );
  }

  responderRecordacion(cuidadorId: string, recordacionId: string, respuesta: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/recordacion/responder`,
      {
        cuidador_id: cuidadorId,
        recordacion_id: recordacionId,
        respuesta_seleccionada: respuesta,
      },
      { headers: this.headers() },
    );
  }

  registrarRetroalimentacionSesion(payload: {
    cuidador_id: string;
    valor: number;
    momento: 'antes' | 'despues';
    fortalezas: string[];
    debilidades: string[];
    comentario?: string;
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}/pulsos`, payload, { headers: this.headers() });
  }

  preguntarWiki(pregunta: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/wiki/preguntar`,
      { pregunta },
      { headers: this.headers() },
    );
  }

  listarWiki(): Observable<any> {
    return this.http.get(`${this.baseUrl}/wiki`, { headers: this.headers() });
  }

  obtenerTablero(): Observable<any> {
    return this.http.get(`${this.baseUrl}/tablero`, { headers: this.headers() });
  }
}
