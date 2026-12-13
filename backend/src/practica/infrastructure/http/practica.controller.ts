import { Body, Controller, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { z } from 'zod';
import { Usuario } from '../../../shared/domain/tipos';
import { Roles, UsuarioActual } from '../../../shared/infrastructure/auth/auth';
import { validar } from '../../../shared/infrastructure/http/validar';
import { CerrarPracticaUseCase, EnviarMensajeUseCase, IniciarPracticaUseCase } from '../../domain/ports/in';
import { PRACTICA_TOKENS } from '../../domain/ports/out';

const IniciarSchema = z.object({ casoId: z.string().max(80).optional() }).default({});
const MensajeSchema = z.object({ texto: z.string().min(1).max(600) });

@Controller('practicas')
@Roles('cuidador', 'lider_entidad', 'direccion_calidad')
export class PracticaController {
  constructor(
    @Inject(PRACTICA_TOKENS.INICIAR) private readonly iniciar: IniciarPracticaUseCase,
    @Inject(PRACTICA_TOKENS.ENVIAR) private readonly enviar: EnviarMensajeUseCase,
    @Inject(PRACTICA_TOKENS.CERRAR) private readonly cerrar: CerrarPracticaUseCase,
  ) {}

  /** Crea la sesión efímera con el caso recomendado y devuelve el primer mensaje del ciudadano. */
  @Post()
  crear(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    const { casoId } = validar(IniciarSchema, body ?? {});
    return this.iniciar.ejecutar(u, casoId);
  }

  /** Turno del servidor (pasa por el filtro de datos personales); responde el ciudadano. */
  @Post(':id/mensajes')
  @HttpCode(200)
  mensaje(@UsuarioActual() u: Usuario, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const { texto } = validar(MensajeSchema, body);
    return this.enviar.ejecutar(u, id, texto);
  }

  /** Evalúa, guarda los puntajes y borra la conversación. */
  @Post(':id/cerrar')
  @HttpCode(200)
  cerrarPractica(@UsuarioActual() u: Usuario, @Param('id', ParseUUIDPipe) id: string) {
    return this.cerrar.ejecutar(u, id);
  }
}
