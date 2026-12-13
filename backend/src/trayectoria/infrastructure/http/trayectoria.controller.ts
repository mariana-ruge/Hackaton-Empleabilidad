import { Body, Controller, Get, Inject, Param, ParseIntPipe, Post } from '@nestjs/common';
import { z } from 'zod';
import { Usuario } from '../../../shared/domain/tipos';
import { UsuarioActual } from '../../../shared/infrastructure/auth/auth';
import { validar } from '../../../shared/infrastructure/http/validar';
import { ObtenerPendientes, ObtenerTrayectoria, RegistrarPulso } from '../../application/trayectoria.usecases';

const PulsoSchema = z.object({ valor: z.number().int().min(1).max(5), momento: z.enum(['antes', 'despues']) });

@Controller()
export class TrayectoriaController {
  constructor(
    @Inject(ObtenerTrayectoria) private readonly trayectoria: ObtenerTrayectoria,
    @Inject(ObtenerPendientes) private readonly pendientes: ObtenerPendientes,
    @Inject(RegistrarPulso) private readonly pulso: RegistrarPulso,
  ) {}

  /** Línea de tiempo, brechas por eje, constancia semanal y percentil privado. */
  @Get('cuidadores/:id/trayectoria')
  obtener(@UsuarioActual() u: Usuario, @Param('id', ParseIntPipe) id: number) {
    return this.trayectoria.ejecutar(u, id);
  }

  /** Caso del día y pregunta de recordación pendiente. */
  @Get('cuidadores/:id/pendientes')
  obtenerPendientes(@UsuarioActual() u: Usuario, @Param('id', ParseIntPipe) id: number) {
    return this.pendientes.ejecutar(u, id);
  }

  /** Pulso de experiencia de la sesión (1-5, antes/después). Indicador 1. No es un test de salud mental. */
  @Post('pulsos')
  registrar(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    const { valor, momento } = validar(PulsoSchema, body);
    return this.pulso.ejecutar(u, valor, momento);
  }
}
