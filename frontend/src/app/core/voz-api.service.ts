import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from './auth';

/**
 * Cliente del simulador por voz (aporte de Mariana), montado en /api/voz.
 * El header x-demo-user lo pone authInterceptor, igual que en el resto de la app.
 */
@Injectable({ providedIn: 'root' })
export class VozApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly base = '/api/voz';

  /** Usuario demo activo; el simulador reinicia la práctica cuando cambia. */
  readonly usuarioActivo = computed(() => this.auth.cabecera() ?? 'demo-servidor');

  listarCasos(): Observable<any[]> {
    return this.http.get<any[]>(`${this.base}/casos`);
  }

  configurarCiudadano(payload: {
    poblacion: string;
    situacion: string;
    canal: 'presencial' | 'telefonico' | 'chat';
    emocionInicial: number;
    cicloVital: '18-28' | '29-59' | '60+';
  }): Observable<any> {
    return this.http.post(`${this.base}/casos/configurar`, payload);
  }

  reentrenarIA(payload: { texto: string; perfil: 'referente' | 'ansioso' | 'inseguro' }): Observable<any> {
    return this.http.post(`${this.base}/ia/reentrenar`, payload);
  }

  iniciarPractica(casoId?: string): Observable<any> {
    return this.http.post(`${this.base}/practicas`, casoId ? { casoId } : {});
  }

  enviarMensaje(sesionId: string, mensaje: string, metricasVoz?: any): Observable<any> {
    return this.http.post(`${this.base}/practicas/${sesionId}/mensajes`, metricasVoz ? { mensaje, metricasVoz } : { mensaje });
  }

  cerrarPractica(sesionId: string): Observable<any> {
    return this.http.post(`${this.base}/practicas/${sesionId}/cerrar`, {});
  }

  registrarRetroalimentacionSesion(payload: {
    cuidador_id: string;
    valor: number;
    momento: 'antes' | 'despues';
    fortalezas: string[];
    debilidades: string[];
    comentario?: string;
  }): Observable<any> {
    return this.http.post(`${this.base}/pulsos`, payload);
  }
}
