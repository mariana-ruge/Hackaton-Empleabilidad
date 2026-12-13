import { BadRequestException, Body, Controller, Inject, Post } from '@nestjs/common';
import { Usuario } from '../shared/domain/tipos';
import { PulsoInputSchema } from '../shared/domain/types';
import { UsuarioActual } from '../shared/infrastructure/auth/auth';
import { VozRepositorio } from '../simulador-voz/voz.repositorio';

/** Pulso de la sesión del simulador por voz (/api/voz/pulsos). Se guarda en la tabla pulso. */
@Controller()
export class RecordacionController {
  constructor(@Inject(VozRepositorio) private readonly repo: VozRepositorio) {}

  @Post('pulsos')
  async registrarPulso(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    const parsed = PulsoInputSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const extras = {
      fortalezas: parsed.data.fortalezas ?? [],
      debilidades: parsed.data.debilidades ?? [],
      comentario: parsed.data.comentario ?? '',
    };
    // El servidor es el usuario autenticado, no el cuidador_id que mande el cliente.
    const guardado = await this.repo.guardarPulso(u.id, { valor: parsed.data.valor, momento: parsed.data.momento, ...extras });
    return { ...guardado, cuidadorId: String(u.id), valor: parsed.data.valor, momento: parsed.data.momento, ...extras };
  }
}
