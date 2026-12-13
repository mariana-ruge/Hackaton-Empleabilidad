import { Body, Controller, Get, Inject, Param, Post, Query } from '@nestjs/common';
import { Pool } from 'pg';
import { z } from 'zod';
import { Usuario } from '../../shared/domain/tipos';
import { Roles, UsuarioActual } from '../../shared/infrastructure/auth/auth';
import { validar } from '../../shared/infrastructure/http/validar';
import { ConsultarWiki, GestionarWiki, PedirConsejo, PreguntarAsistente } from '../application/wiki.usecases';
import { WikiDoc, WikiRepositorio } from '../domain/wiki';

const CAMPOS = 'id, titulo, contenido, fuente, etiquetas, estado, revisado_el::text AS revisado_el';

export class PgWikiRepositorio implements WikiRepositorio {
  constructor(private readonly pool: Pool) {}

  async listar(incluirBorradores: boolean): Promise<WikiDoc[]> {
    const { rows } = await this.pool.query(
      `SELECT ${CAMPOS} FROM wiki_doc ${incluirBorradores ? '' : "WHERE estado = 'aprobado'"} ORDER BY titulo`,
    );
    return rows;
  }

  async porId(id: string) {
    const { rows } = await this.pool.query(`SELECT ${CAMPOS} FROM wiki_doc WHERE id = $1`, [id]);
    return rows[0] ?? null;
  }

  async buscarAprobados(pregunta: string, n: number): Promise<WikiDoc[]> {
    // Texto completo en español (OR entre palabras) + coincidencia por etiquetas.
    const { rows } = await this.pool.query(
      `WITH q AS (
         SELECT to_tsquery('spanish', string_agg(lexeme, ' | ')) AS consulta
         FROM unnest(to_tsvector('spanish', $1))
       )
       SELECT ${CAMPOS},
              ts_rank(tsv, q.consulta) + COALESCE((
                SELECT COUNT(*) * 2.0 FROM unnest(etiquetas) e WHERE lower($1) LIKE '%' || lower(e) || '%'
              ), 0) AS rango
       FROM wiki_doc, q
       WHERE estado = 'aprobado'
         AND (tsv @@ q.consulta OR EXISTS (SELECT 1 FROM unnest(etiquetas) e WHERE lower($1) LIKE '%' || lower(e) || '%'))
       ORDER BY rango DESC
       LIMIT $2`,
      [pregunta, n],
    );
    return rows;
  }

  async crearBorrador(doc: Omit<WikiDoc, 'estado' | 'revisado_el'>, entidadId: number) {
    await this.pool.query(
      `INSERT INTO wiki_doc (id, titulo, contenido, fuente, etiquetas, estado, entidad_id)
       VALUES ($1, $2, $3, $4, $5, 'borrador', $6)`,
      [doc.id, doc.titulo, doc.contenido, doc.fuente, doc.etiquetas, entidadId],
    );
  }

  async aprobar(id: string) {
    const r = await this.pool.query(`UPDATE wiki_doc SET estado = 'aprobado', revisado_el = CURRENT_DATE WHERE id = $1`, [id]);
    return (r.rowCount ?? 0) > 0;
  }

  async registrarConsulta(cuidadorId: number, docs: string[], conCobertura: boolean) {
    await this.pool.query(`INSERT INTO evento (cuidador_id, tipo, datos) VALUES ($1, 'consulta', $2)`, [
      cuidadorId,
      { documentos: docs, con_cobertura: conCobertura },
    ]);
  }

  async registrarConsejo(cuidadorId: number, docs: string[]) {
    await this.pool.query(`INSERT INTO evento (cuidador_id, tipo, datos) VALUES ($1, 'consejo', $2)`, [
      cuidadorId,
      { documentos: docs },
    ]);
  }
}

const CasoSchema = z.object({ caso: z.string().trim().min(10, 'Cuenta un poco más del caso.').max(2000) });

const PreguntaSchema = z.object({ pregunta: z.string().min(3).max(500) });
const DocSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{3,60}$/),
  titulo: z.string().min(3).max(160),
  contenido: z.string().min(20).max(8000),
  fuente: z.string().min(3).max(300),
  etiquetas: z.array(z.string().max(40)).max(15).default([]),
});

@Controller('wiki')
export class WikiController {
  constructor(
    @Inject(ConsultarWiki) private readonly consultar: ConsultarWiki,
    @Inject(PreguntarAsistente) private readonly preguntar: PreguntarAsistente,
    @Inject(GestionarWiki) private readonly gestionar: GestionarWiki,
    @Inject(PedirConsejo) private readonly consejo: PedirConsejo,
  ) {}

  @Get()
  listar(@UsuarioActual() u: Usuario, @Query('todos') todos?: string) {
    return this.consultar.listar(u, todos === '1');
  }

  @Get(':id')
  ver(@UsuarioActual() u: Usuario, @Param('id') id: string) {
    return this.consultar.ver(u, id);
  }

  /** Asistente estricto: solo documentos aprobados, con citas. */
  @Post('preguntar')
  preguntarAsistente(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    return this.preguntar.ejecutar(u, validar(PreguntaSchema, body).pregunta);
  }

  /** Consejero de casos difíciles: consejo por los 4 ejes, con datos de trámite solo del wiki aprobado. */
  @Post('consejo')
  pedirConsejo(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    return this.consejo.ejecutar(u, validar(CasoSchema, body).caso);
  }

  @Post()
  @Roles('lider_entidad', 'direccion_calidad')
  crear(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    return this.gestionar.crear(u, validar(DocSchema, body));
  }

  @Post(':id/aprobar')
  @Roles('direccion_calidad')
  aprobar(@UsuarioActual() u: Usuario, @Param('id') id: string) {
    return this.gestionar.aprobar(u, id);
  }
}
