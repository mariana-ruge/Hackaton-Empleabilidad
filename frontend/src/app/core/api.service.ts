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

  iniciarPractica(casoId?: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/practicas`,
      casoId ? { casoId } : {},
      { headers: this.headers() },
    );
  }

  enviarMensaje(sesionId: string, mensaje: string): Observable<any> {
    return this.http.post(
      `${this.baseUrl}/practicas/${sesionId}/mensajes`,
      { mensaje },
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
