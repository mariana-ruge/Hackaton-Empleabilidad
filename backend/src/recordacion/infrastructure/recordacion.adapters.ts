import { Body, Controller, Get, Inject, Post } from '@nestjs/common';
import { Pool } from 'pg';
import { z } from 'zod';
import { Usuario } from '../../shared/domain/tipos';
import { UsuarioActual } from '../../shared/infrastructure/auth/auth';
import { validar } from '../../shared/infrastructure/http/validar';
import { ObtenerRecordacionPendiente, ResponderRecordacion } from '../application/recordacion.usecases';
import { RecordacionRepositorio } from '../domain/recordacion';

export class PgRecordacionRepositorio implements RecordacionRepositorio {
  constructor(private readonly pool: Pool) {}

  async sesionCumplida(cuidadorId: number, dias: number) {
    const { rows } = await this.pool.query(
      `SELECT MIN(fecha) AS fecha FROM evento
       WHERE cuidador_id = $1 AND tipo = 'sesion_programa' AND fecha <= now() - make_interval(days => $2)`,
      [cuidadorId, dias],
    );
    return rows[0]?.fecha ?? null;
  }

  async respondidas(cuidadorId: number) {
    const { rows } = await this.pool.query('SELECT pregunta_id FROM recordacion_respuesta WHERE cuidador_id = $1', [cuidadorId]);
    return rows.map((r) => r.pregunta_id as string);
  }

  async guardar(cuidadorId: number, preguntaId: string, correcta: boolean, tema: string) {
    await this.pool.query(
      'INSERT INTO recordacion_respuesta (cuidador_id, pregunta_id, correcta) VALUES ($1, $2, $3)',
      [cuidadorId, preguntaId, correcta],
    );
    await this.pool.query(`INSERT INTO evento (cuidador_id, tipo, datos) VALUES ($1, 'recordacion', $2)`, [
      cuidadorId,
      { tema, correcta },
    ]);
  }
}

const RespuestaSchema = z.object({ pregunta_id: z.string().max(40), respuesta: z.string().max(400) });

@Controller('recordacion')
export class RecordacionController {
  constructor(
    @Inject(ObtenerRecordacionPendiente) private readonly pendiente: ObtenerRecordacionPendiente,
    @Inject(ResponderRecordacion) private readonly responder: ResponderRecordacion,
  ) {}

  @Get('pendiente')
  obtener(@UsuarioActual() u: Usuario) {
    return this.pendiente.ejecutar(u);
  }

  /** Respuesta de repaso a los 90 días (Indicador 3). */
  @Post('responder')
  responderPregunta(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    const { pregunta_id, respuesta } = validar(RespuestaSchema, body);
    return this.responder.ejecutar(u, pregunta_id, respuesta);
  }
}
