import { Controller, Get, Inject, Query } from '@nestjs/common';
import { Pool } from 'pg';
import { z } from 'zod';
import { Usuario } from '../../shared/domain/tipos';
import { Roles, UsuarioActual } from '../../shared/infrastructure/auth/auth';
import { Consultas } from '../../shared/infrastructure/database/database.module';
import { validar } from '../../shared/infrastructure/http/validar';
import { ObtenerTablero } from '../application/obtener-tablero';
import { FilaEjes, FilaIndicador, FilaRanking, TableroRepositorio } from '../domain/tablero';

/** Ejecuta las consultas de db/queries (la misma fuente que db/verify). */
export class PgTableroRepositorio implements TableroRepositorio {
  constructor(
    private readonly pool: Pool,
    private readonly consultas: Consultas,
  ) {}

  async entidades() {
    const { rows } = await this.pool.query('SELECT id, nombre FROM entidad ORDER BY id');
    return rows;
  }

  async indicador(nombre: string, desde: Date, hasta: Date, entidadId: number | null): Promise<FilaIndicador[]> {
    const { rows } = await this.pool.query(this.consultas.sql(nombre), [desde, hasta, entidadId]);
    return rows;
  }

  async ejes(desde: Date, hasta: Date, entidadId: number | null): Promise<FilaEjes[]> {
    const { rows } = await this.pool.query(this.consultas.sql('ejes_entidad'), [desde, hasta, entidadId]);
    return rows;
  }

  async ranking(desde: Date, hasta: Date): Promise<FilaRanking[]> {
    const { rows } = await this.pool.query(this.consultas.sql('ranking_entidades'), [desde, hasta]);
    return rows;
  }
}

const FiltroSchema = z.object({
  entidad: z.coerce.number().int().positive().optional(),
  periodo: z.string().regex(/^\d{4}-\d{2}$/).optional(),
});

@Controller('tablero')
@Roles('lider_entidad', 'direccion_calidad')
export class TableroController {
  constructor(@Inject(ObtenerTablero) private readonly tablero: ObtenerTablero) {}

  /** 4 indicadores oficiales, eje más débil, recomendación y ranking de entidades. */
  @Get()
  obtener(@UsuarioActual() u: Usuario, @Query() query: unknown) {
    return this.tablero.ejecutar(u, validar(FiltroSchema, query));
  }
}
