import { Body, Controller, Get, Inject, Optional, Param, Post } from '@nestjs/common';
import { Pool } from 'pg';
import { Usuario } from '../../../shared/domain/tipos';
import { UsuarioActual } from '../../../shared/infrastructure/auth/auth';
import { PG_POOL } from '../../../shared/infrastructure/database/database.module';
import { VozRepositorio } from '../../../simulador-voz/voz.repositorio';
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
    @Inject(VozRepositorio) private readonly repo: VozRepositorio,
    @Inject(PG_POOL) private readonly pool: Pool,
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
  async salud() {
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
      casosAprobados: (await this.repo.casos()).filter((c) => c.estado === 'aprobado').length,
      wikiAprobados: (await this.pool.query(`SELECT count(*)::int AS n FROM wiki_doc WHERE estado = 'aprobado'`)).rows[0].n,
      cuidadoresRegistrados: await this.repo.totalServidores(),
    };
  }

  @Get('yo')
  async yo(@UsuarioActual() u: Usuario) {
    const perfil = await this.repo.perfil(u.id);
    return {
      ...perfil,
      nivelTrayectoria: this.repo.nivelTrayectoria(perfil),
      usuariosDemoDisponibles: (
        await this.pool.query(`SELECT usuario_demo FROM cuidador WHERE usuario_demo IS NOT NULL ORDER BY id`)
      ).rows.map((r) => r.usuario_demo as string),
    };
  }

  @Post('practicas')
  iniciar(@UsuarioActual() u: Usuario, @Body() body?: { casoId?: string }) {
    return this.iniciarUC.ejecutar(u.id, body?.casoId);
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
