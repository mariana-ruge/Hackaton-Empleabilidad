import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import { Pool } from 'pg';
import { z } from 'zod';
import { FichaCasoSchema, TranscripcionPruebaSchema } from '../../shared/domain/ficha-caso';
import { Usuario } from '../../shared/domain/tipos';
import { Roles, UsuarioActual } from '../../shared/infrastructure/auth/auth';
import { validar } from '../../shared/infrastructure/http/validar';
import { GestionarCasos } from '../application/casos-admin.usecases';
import { CasoAdmin, CasosAdminRepositorio } from '../domain/prueba-caso';

export class PgCasosAdminRepositorio implements CasosAdminRepositorio {
  constructor(private readonly pool: Pool) {}

  async listar(): Promise<CasoAdmin[]> {
    const { rows } = await this.pool.query(
      `SELECT id, ficha->>'titulo' AS titulo, ficha->>'canal' AS canal, estado, entidad_id, prueba IS NOT NULL AS tiene_prueba
       FROM caso ORDER BY estado, id`,
    );
    return rows.map((r) => ({
      id: r.id,
      titulo: r.titulo,
      canal: r.canal,
      estado: r.estado,
      entidadId: r.entidad_id,
      tienePrueba: r.tiene_prueba,
    }));
  }

  async obtener(id: string) {
    const { rows } = await this.pool.query('SELECT ficha, prueba, estado FROM caso WHERE id = $1', [id]);
    return rows[0] ?? null;
  }

  async crearBorrador(id: string, ficha: unknown, prueba: unknown, entidadId: number) {
    await this.pool.query(
      `INSERT INTO caso (id, ficha, prueba, estado, entidad_id) VALUES ($1, $2, $3, 'borrador', $4)`,
      [id, ficha, prueba, entidadId],
    );
  }

  async aprobar(id: string) {
    await this.pool.query(`UPDATE caso SET estado = 'aprobado', actualizado_el = now() WHERE id = $1`, [id]);
  }
}

const NuevoCasoSchema = z.object({ ficha: FichaCasoSchema, prueba: TranscripcionPruebaSchema });

@Controller('casos')
@Roles('lider_entidad', 'direccion_calidad')
export class CasosAdminController {
  constructor(@Inject(GestionarCasos) private readonly casos: GestionarCasos) {}

  /** Casos en borrador y aprobados. */
  @Get()
  listar() {
    return this.casos.listar();
  }

  /** Crea un caso en borrador y corre la prueba buena vs mala. */
  @Post()
  crear(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    const { ficha, prueba } = validar(NuevoCasoSchema, body);
    return this.casos.crear(u, ficha, prueba);
  }

  @Post(':id/probar')
  @HttpCode(200)
  probar(@Param('id') id: string) {
    return this.casos.probar(id);
  }

  @Post(':id/aprobar')
  @HttpCode(200)
  @Roles('direccion_calidad')
  aprobar(@UsuarioActual() u: Usuario, @Param('id') id: string) {
    return this.casos.aprobar(u, id);
  }
}
