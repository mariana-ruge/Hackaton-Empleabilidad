import { BadRequestException, Body, Controller, Inject, NotFoundException, Post } from '@nestjs/common';
import { PulsoInputSchema, RecordacionInputSchema } from '../shared/domain/types';
import { DatosSinteticosStore } from '../shared/infrastructure/datos-sinteticos.store';

@Controller()
export class RecordacionController {
  constructor(@Inject(DatosSinteticosStore) private readonly store: DatosSinteticosStore) {}

  @Post('pulsos')
  registrarPulso(@Body() body: unknown) {
    const parsed = PulsoInputSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const registro = {
      id: `pul-${Date.now()}`,
      cuidadorId: parsed.data.cuidador_id,
      valor: parsed.data.valor,
      momento: parsed.data.momento,
      fecha: new Date().toISOString(),
    };
    this.store.pulsos.push(registro);
    this.store.eventos.push({
      id: `ev-pul-${Date.now()}`,
      cuidadorId: registro.cuidadorId,
      tipo: 'pulso',
      fecha: registro.fecha,
      titulo: `Autoevaluación de sesión (${registro.valor}/5)${parsed.data.fortalezas?.length ? ' · Fortalezas: ' + parsed.data.fortalezas.join(', ') : ''}`,
      datos: {
        valor: registro.valor,
        momento: registro.momento,
        fortalezas: parsed.data.fortalezas ?? [],
        debilidades: parsed.data.debilidades ?? [],
        comentario: parsed.data.comentario ?? '',
      },
    });
    return {
      ...registro,
      fortalezas: parsed.data.fortalezas ?? [],
      debilidades: parsed.data.debilidades ?? [],
    };
  }

  @Post('recordacion/responder')
  responderRecordacion(@Body() body: unknown) {
    const parsed = RecordacionInputSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());

    const rec = this.store.recordaciones.find(
      (r) => r.id === parsed.data.recordacion_id && r.cuidadorId === parsed.data.cuidador_id,
    );
    if (!rec) throw new NotFoundException('Chequeo de recordación no encontrado.');

    rec.respondidaEl = new Date().toISOString();
    rec.acerto = rec.opcionCorrecta === parsed.data.respuesta_seleccionada;

    this.store.eventos.push({
      id: `ev-rec-${Date.now()}`,
      cuidadorId: rec.cuidadorId,
      tipo: 'recordacion',
      fecha: rec.respondidaEl,
      titulo: rec.acerto
        ? 'Repaso a 90 días completado con acierto'
        : 'Repaso a 90 días completado (refuerzo sugerido)',
      datos: { acerto: rec.acerto },
    });

    return { id: rec.id, acerto: rec.acerto, opcionCorrecta: rec.opcionCorrecta };
  }
}
