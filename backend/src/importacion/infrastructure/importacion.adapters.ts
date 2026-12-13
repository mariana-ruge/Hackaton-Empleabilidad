import { Controller, Get, Inject, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Pool, PoolClient } from 'pg';
import { z } from 'zod';
import { DatosInvalidos } from '../../shared/domain/errores';
import { Usuario } from '../../shared/domain/tipos';
import { Roles, UsuarioActual } from '../../shared/infrastructure/auth/auth';
import { validar } from '../../shared/infrastructure/http/validar';
import { ImportarCsv } from '../application/importar-csv';
import { CargaRegistrada, FilaAsistencia, FilaPrueba, ImportacionRepositorio, MetaCarga } from '../domain/csv';

/**
 * Registro de cada archivo subido. Se crea al primer uso para que también exista en bases
 * creadas antes de esta tabla (Docker local, Neon); el mismo DDL está en db/init/01_esquema.sql.
 */
const DDL_CARGA = `
  CREATE TABLE IF NOT EXISTS carga (
    id            BIGSERIAL PRIMARY KEY,
    tipo          TEXT NOT NULL CHECK (tipo IN ('asistencia', 'pruebas')),
    archivo       TEXT NOT NULL,
    usuario_id    INT  REFERENCES cuidador(id),
    fecha         TIMESTAMPTZ NOT NULL DEFAULT now(),
    filas         INT  NOT NULL DEFAULT 0,
    insertadas    INT  NOT NULL DEFAULT 0,
    duplicadas    INT  NOT NULL DEFAULT 0,
    rechazadas    INT  NOT NULL DEFAULT 0,
    certificados  INT  NOT NULL DEFAULT 0,
    errores       JSONB NOT NULL DEFAULT '[]'::jsonb
  );
  CREATE INDEX IF NOT EXISTS idx_carga_fecha ON carga (fecha DESC);`;

const MAX_ERRORES_GUARDADOS = 100;

export class PgImportacionRepositorio implements ImportacionRepositorio {
  private esquema?: Promise<void>;

  constructor(private readonly pool: Pool) {}

  private asegurarEsquema() {
    this.esquema ??= this.pool.query(DDL_CARGA).then(
      () => undefined,
      (err) => {
        this.esquema = undefined; // se reintenta en la próxima carga
        throw err;
      },
    );
    return this.esquema;
  }

  async cuidadoresExistentes(ids: number[]) {
    const { rows } = await this.pool.query('SELECT id FROM cuidador WHERE id = ANY($1)', [ids]);
    return new Set(rows.map((r) => r.id as number));
  }

  async cursos() {
    const { rows } = await this.pool.query('SELECT id, nombre FROM curso');
    return new Map(rows.map((r) => [r.id as number, r.nombre as string]));
  }

  async guardar(filas: Array<FilaAsistencia | FilaPrueba>, cursos: Map<number, string>, meta: MetaCarga) {
    await this.asegurarEsquema();
    const tipoEvento = meta.tipo === 'asistencia' ? 'sesion_programa' : 'prueba';
    const c = await this.pool.connect();
    try {
      await c.query('BEGIN');
      // Dos cargas a la vez no deben colarse duplicados entre sí.
      await c.query(`SELECT pg_advisory_xact_lock(hashtext('importacion_csv'))`);
      const { rows } = await c.query(
        `INSERT INTO carga (tipo, archivo, usuario_id, filas, rechazadas, errores)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [
          meta.tipo,
          meta.archivo.slice(0, 200),
          meta.usuarioId || null,
          meta.filas,
          meta.errores.length,
          JSON.stringify(meta.errores.slice(0, MAX_ERRORES_GUARDADOS)),
        ],
      );
      const cargaId = Number(rows[0].id);

      let insertadas = 0;
      for (const f of filas) {
        const datos: Record<string, unknown> = { curso_id: f.curso_id, curso: cursos.get(f.curso_id), origen: 'csv', carga_id: cargaId };
        if ('puntaje' in f) datos['puntaje'] = f.puntaje;
        // Duplicado = mismo servidor, tipo, día y curso (ya en la base o antes en este archivo).
        const r = await c.query(
          `INSERT INTO evento (cuidador_id, tipo, fecha, datos)
           SELECT $1, $2::text, $3::date, $4::jsonb
           WHERE NOT EXISTS (
             SELECT 1 FROM evento
             WHERE cuidador_id = $1 AND tipo = $2::text
               AND fecha >= $3::date AND fecha < $3::date + 1
               AND datos->>'curso_id' = $5::text
           )`,
          [f.cuidador_id, tipoEvento, f.fecha, JSON.stringify(datos), String(f.curso_id)],
        );
        insertadas += r.rowCount ?? 0;
      }

      const certificados = meta.tipo === 'asistencia' && insertadas ? await this.certificar(c, filas) : 0;
      const duplicadas = filas.length - insertadas;
      await c.query('UPDATE carga SET insertadas = $2, duplicadas = $3, certificados = $4 WHERE id = $1', [
        cargaId,
        insertadas,
        duplicadas,
        certificados,
      ]);
      await c.query('COMMIT');
      return { cargaId, insertadas, duplicadas, certificados };
    } catch (err) {
      await c.query('ROLLBACK');
      throw err;
    } finally {
      c.release();
    }
  }

  /** Certifica a quien completa 3 sesiones en el año. */
  private async certificar(c: PoolClient, filas: Array<FilaAsistencia | FilaPrueba>) {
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
    return rows.length;
  }

  async cargasRecientes(limite: number): Promise<CargaRegistrada[]> {
    await this.asegurarEsquema();
    const { rows } = await this.pool.query(
      `SELECT k.id, k.tipo, k.archivo, COALESCE(u.alias, 'Desconocido') AS usuario, k.fecha,
              k.filas, k.insertadas, k.duplicadas, k.rechazadas, k.certificados
       FROM carga k LEFT JOIN cuidador u ON u.id = k.usuario_id
       ORDER BY k.fecha DESC, k.id DESC LIMIT $1`,
      [limite],
    );
    return rows.map((r) => ({ ...r, id: Number(r.id), fecha: new Date(r.fecha).toISOString() }));
  }
}

const TipoSchema = z.object({ tipo: z.enum(['asistencia', 'pruebas']) });

@Controller('import')
@Roles('direccion_calidad')
export class ImportacionController {
  constructor(
    @Inject(ImportarCsv) private readonly importar: ImportarCsv,
    @Inject(PgImportacionRepositorio) private readonly repo: PgImportacionRepositorio,
  ) {}

  /** multipart/form-data con el campo "archivo". ?tipo=asistencia|pruebas */
  @Post('csv')
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: 5 * 1024 * 1024 } }))
  cargar(@Query() query: unknown, @UsuarioActual() usuario: Usuario, @UploadedFile() archivo?: Express.Multer.File) {
    const { tipo } = validar(TipoSchema, query);
    if (!archivo) throw new DatosInvalidos('Adjunta el archivo CSV en el campo "archivo".');
    return this.importar.ejecutar(tipo, archivo.buffer.toString('utf8'), archivo.originalname || 'archivo.csv', usuario.id);
  }

  /** Historial de archivos subidos: quién, cuándo y cuántas filas entraron, se repitieron o fallaron. */
  @Get('cargas')
  cargas() {
    return this.repo.cargasRecientes(20);
  }
}
