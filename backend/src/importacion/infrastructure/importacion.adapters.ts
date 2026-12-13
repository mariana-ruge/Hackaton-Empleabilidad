import { Controller, Inject, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Pool } from 'pg';
import { z } from 'zod';
import { DatosInvalidos } from '../../shared/domain/errores';
import { Roles } from '../../shared/infrastructure/auth/auth';
import { validar } from '../../shared/infrastructure/http/validar';
import { ImportarCsv } from '../application/importar-csv';
import { FilaAsistencia, FilaPrueba, ImportacionRepositorio } from '../domain/csv';

export class PgImportacionRepositorio implements ImportacionRepositorio {
  constructor(private readonly pool: Pool) {}

  async cuidadoresExistentes(ids: number[]) {
    const { rows } = await this.pool.query('SELECT id FROM cuidador WHERE id = ANY($1)', [ids]);
    return new Set(rows.map((r) => r.id as number));
  }

  async cursos() {
    const { rows } = await this.pool.query('SELECT id, nombre FROM curso');
    return new Map(rows.map((r) => [r.id as number, r.nombre as string]));
  }

  /** Inserta las sesiones y certifica a quien completa 3 en el año. Todo en una transacción. */
  async insertarAsistencia(filas: FilaAsistencia[], cursos: Map<number, string>) {
    const c = await this.pool.connect();
    try {
      await c.query('BEGIN');
      for (const f of filas) {
        await c.query(`INSERT INTO evento (cuidador_id, tipo, fecha, datos) VALUES ($1, 'sesion_programa', $2, $3)`, [
          f.cuidador_id,
          f.fecha,
          { curso_id: f.curso_id, curso: cursos.get(f.curso_id), origen: 'csv' },
        ]);
      }
      const { rows } = await c.query(
        `WITH completos AS (
           SELECT cuidador_id, EXTRACT(YEAR FROM fecha)::int AS anio, MAX(fecha) AS fecha
           FROM evento WHERE tipo = 'sesion_programa' AND cuidador_id = ANY($1)
           GROUP BY cuidador_id, EXTRACT(YEAR FROM fecha) HAVING COUNT(*) >= 3
         )
         INSERT INTO certificacion (cuidador_id, anio, fecha)
         SELECT cuidador_id, anio, fecha FROM completos
         ON CONFLICT (cuidador_id, anio) DO NOTHING
         RETURNING cuidador_id, fecha`,
        [[...new Set(filas.map((f) => f.cuidador_id))]],
      );
      for (const r of rows) {
        await c.query(`INSERT INTO evento (cuidador_id, tipo, fecha, datos) VALUES ($1, 'certificacion', $2, $3)`, [
          r.cuidador_id,
          r.fecha,
          { descripcion: 'Certificado como Cuidador de la Confianza' },
        ]);
      }
      await c.query('COMMIT');
      return { certificados: rows.length };
    } catch (err) {
      await c.query('ROLLBACK');
      throw err;
    } finally {
      c.release();
    }
  }

  async insertarPruebas(filas: FilaPrueba[], cursos: Map<number, string>) {
    const c = await this.pool.connect();
    try {
      await c.query('BEGIN');
      for (const f of filas) {
        await c.query(`INSERT INTO evento (cuidador_id, tipo, fecha, datos) VALUES ($1, 'prueba', $2, $3)`, [
          f.cuidador_id,
          f.fecha,
          { curso_id: f.curso_id, curso: cursos.get(f.curso_id), puntaje: f.puntaje, origen: 'csv' },
        ]);
      }
      await c.query('COMMIT');
    } catch (err) {
      await c.query('ROLLBACK');
      throw err;
    } finally {
      c.release();
    }
  }
}

const TipoSchema = z.object({ tipo: z.enum(['asistencia', 'pruebas']) });

@Controller('import')
@Roles('direccion_calidad')
export class ImportacionController {
  constructor(@Inject(ImportarCsv) private readonly importar: ImportarCsv) {}

  /** multipart/form-data con el campo "archivo". ?tipo=asistencia|pruebas */
  @Post('csv')
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: 5 * 1024 * 1024 } }))
  cargar(@Query() query: unknown, @UploadedFile() archivo?: Express.Multer.File) {
    const { tipo } = validar(TipoSchema, query);
    if (!archivo) throw new DatosInvalidos('Adjunta el archivo CSV en el campo "archivo".');
    return this.importar.ejecutar(tipo, archivo.buffer.toString('utf8'));
  }
}
