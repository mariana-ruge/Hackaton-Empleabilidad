import { Body, Controller, Get, Headers, Inject, Optional, Param, Post } from '@nestjs/common';
import { DatosSinteticosStore } from '../../../shared/infrastructure/datos-sinteticos.store';
import { CerrarPracticaUseCase } from '../../application/cerrar-practica.usecase';
import { EnviarMensajeUseCase } from '../../application/enviar-mensaje.usecase';
import { IniciarPracticaUseCase } from '../../application/iniciar-practica.usecase';
import { ProveedorIAPort, TOKENS } from '../../domain/ports';

import { MetricasVoz } from '../../../shared/domain/types';
import { ModeloHabilidadesAcompanamiento } from '../llm/habilidades-acompanamiento.mlp';
import { OrquestadorIASegura } from '../llm/orquestador-ia.adapter';

@Controller()
export class SimuladorVozController {
  constructor(
    @Inject(DatosSinteticosStore) private readonly store: DatosSinteticosStore,
    @Inject(IniciarPracticaUseCase) private readonly iniciarUC: IniciarPracticaUseCase,
    @Inject(EnviarMensajeUseCase) private readonly enviarMensajeUC: EnviarMensajeUseCase,
    @Inject(CerrarPracticaUseCase) private readonly cerrarUC: CerrarPracticaUseCase,
    @Inject(TOKENS.PROVEEDOR_IA) private readonly proveedorIA: ProveedorIAPort,
    @Optional() @Inject(TOKENS.MODELO_HABILIDADES) private readonly modeloHabilidades?: ModeloHabilidadesAcompanamiento,
  ) {}

  @Get()
  raiz() {
    return {
      servicio: 'API Práctica Confianza — Cuidadores de la Confianza 2.0',
      estado: 'ok',
      endpoints: [
        'GET /salud',
        'GET /yo',
        'POST /practicas',
        'POST /practicas/:id/mensajes',
        'POST /practicas/:id/cerrar',
        'GET /cuidadores/:id/trayectoria',
        'GET /cuidadores/:id/pendientes',
        'GET /wiki',
        'POST /wiki/preguntar',
        'GET /tablero',
      ],
    };
  }

  @Get('salud')
  salud() {
    const telemetriaIA =
      this.proveedorIA instanceof OrquestadorIASegura ? this.proveedorIA.obtenerTelemetria() : null;
    return {
      estado: 'ok',
      proveedorIA: this.proveedorIA.nombre,
      redAdaptativa: { arquitectura: 'MLP-Residual-5-capas (12->32->32->16->8->4)', cpuOnly: true },
      modeloTonoVoz: { arquitectura: 'MLP-Prosodia-4-capas (6->24->16->8->4)', audioCrudoGuardado: false },
      modeloHabilidadesAcompanamiento: this.modeloHabilidades
        ? {
            arquitectura: 'MLP-Supervisado-3-capas (12->20->7 Sigmoid)',
            muestrasEntrenadas: this.modeloHabilidades.muestrasEntrenadas,
            epocas: this.modeloHabilidades.epocas,
            lossFinal: this.modeloHabilidades.lossFinal,
          }
        : null,
      telemetriaIA,
      casosAprobados: this.store.casos.filter((c) => c.estado === 'aprobado').length,
      wikiAprobados: this.store.wikiDocs.filter((w) => w.estado === 'aprobado').length,
      cuidadoresRegistrados: this.store.cuidadores.length,
    };
  }

  @Get('yo')
  yo(@Headers('x-demo-user') demoUser?: string) {
    const user = this.store.resolverUsuario(demoUser);
    const entidad = this.store.entidades.find((e) => e.id === user.entidadId);
    return {
      ...user,
      entidadNombre: entidad?.nombre ?? '',
      nivelTrayectoria: this.store.obtenerNivelTrayectoria(user),
      usuariosDemoDisponibles: ['demo-servidor', 'demo-lider', 'demo-direccion'],
    };
  }

  @Post('practicas')
  iniciar(@Headers('x-demo-user') demoUser?: string, @Body() body?: { casoId?: string }) {
    return this.iniciarUC.ejecutar(demoUser || 'demo-servidor', body?.casoId);
  }

  @Post('practicas/:id/mensajes')
  enviarMensaje(
    @Param('id') sesionId: string,
    @Body() body: { mensaje: string; metricasVoz?: MetricasVoz },
  ) {
    return this.enviarMensajeUC.ejecutar(sesionId, body?.mensaje, body?.metricasVoz);
  }

  @Post('practicas/:id/cerrar')
  cerrar(@Param('id') sesionId: string) {
    return this.cerrarUC.ejecutar(sesionId);
  }
}
