import { Body, Controller, Get, Headers, Inject, Param, Post } from '@nestjs/common';
import { DatosSinteticosStore } from '../../../shared/infrastructure/datos-sinteticos.store';
import { CerrarPracticaUseCase } from '../../application/cerrar-practica.usecase';
import { EnviarMensajeUseCase } from '../../application/enviar-mensaje.usecase';
import { IniciarPracticaUseCase } from '../../application/iniciar-practica.usecase';
import { ProveedorIAPort, TOKENS } from '../../domain/ports';

@Controller()
export class PracticaController {
  constructor(
    private readonly store: DatosSinteticosStore,
    private readonly iniciarUC: IniciarPracticaUseCase,
    private readonly enviarMensajeUC: EnviarMensajeUseCase,
    private readonly cerrarUC: CerrarPracticaUseCase,
    @Inject(TOKENS.PROVEEDOR_IA) private readonly proveedorIA: ProveedorIAPort,
  ) {}

  @Get('salud')
  salud() {
    return {
      estado: 'ok',
      proveedorIA: this.proveedorIA.nombre,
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
  enviarMensaje(@Param('id') sesionId: string, @Body() body: { mensaje: string }) {
    return this.enviarMensajeUC.ejecutar(sesionId, body?.mensaje);
  }

  @Post('practicas/:id/cerrar')
  cerrar(@Param('id') sesionId: string) {
    return this.cerrarUC.ejecutar(sesionId);
  }
}
