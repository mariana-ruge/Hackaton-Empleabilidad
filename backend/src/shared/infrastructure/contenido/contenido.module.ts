import { createHash } from 'crypto';
import { Global, Inject, Injectable, Logger, Module, OnApplicationBootstrap } from '@nestjs/common';
import { Pool } from 'pg';
import { config } from '../config';
import { PG_POOL } from '../database/database.module';
import { Contenido } from './contenido';

export const CONTENIDO = Symbol('CONTENIDO');

/**
 * Al arrancar, sincroniza con la base de datos los casos, el wiki y contenido_item solo si cambió
 * la huella de los archivos en content/. En cold starts posteriores de Vercel hace solo lecturas rápidas.
 */
@Injectable()
export class SincronizarContenido implements OnApplicationBootstrap {
  private readonly log = new Logger('Contenido');

  constructor(
    @Inject(CONTENIDO) private readonly contenido: Contenido,
    @Inject(PG_POOL) private readonly pool: Pool,
  ) {}

  async onApplicationBootstrap() {
    try {
      const casos = this.contenido.casos();
      const wiki = this.contenido.wiki();
      const huellaCasosWiki = createHash('sha256')
        .update(JSON.stringify(casos))
        .update(JSON.stringify(wiki))
        .digest('hex');

      let casosWikiAlDia = false;
      try {
        const meta = await this.pool.query<{ hash_archivo: string | null }>(
          `SELECT CASE WHEN to_regclass('public.contenido_item') IS NOT NULL
            THEN (SELECT hash_archivo FROM contenido_item WHERE tipo = '_meta' AND id = 'casos_wiki_v1')
            ELSE NULL END AS hash_archivo`,
        );
        casosWikiAlDia = meta.rows[0]?.hash_archivo === huellaCasosWiki;
      } catch {
        casosWikiAlDia = false;
      }

      if (!casosWikiAlDia) {
        for (const ficha of casos) {
          await this.pool.query(
            `INSERT INTO caso (id, ficha, prueba, estado) VALUES ($1, $2, $3, 'aprobado')
             ON CONFLICT (id) DO UPDATE SET ficha = EXCLUDED.ficha, prueba = EXCLUDED.prueba,
               estado = 'aprobado', actualizado_el = now()`,
            [ficha.id, ficha, this.contenido.transcripcion(ficha.id)],
          );
        }
        for (const d of wiki) {
          await this.pool.query(
            `INSERT INTO wiki_doc (id, titulo, contenido, fuente, etiquetas, estado, revisado_el)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT (id) DO UPDATE SET titulo = EXCLUDED.titulo, contenido = EXCLUDED.contenido,
               fuente = EXCLUDED.fuente, etiquetas = EXCLUDED.etiquetas, estado = EXCLUDED.estado,
               revisado_el = EXCLUDED.revisado_el`,
            [d.id, d.titulo, d.contenido, d.fuente, d.etiquetas, d.estado, d.revisado_el ?? null],
          );
        }
      }

      const sync = await this.contenido.sincronizarConBase(this.pool, huellaCasosWiki);

      if (!casosWikiAlDia) {
        await this.pool.query(
          `INSERT INTO contenido_item (tipo, id, orden, datos, hash_archivo)
           VALUES ('_meta', 'casos_wiki_v1', 0, '{}'::jsonb, $1)
           ON CONFLICT (tipo, id) DO UPDATE SET hash_archivo = EXCLUDED.hash_archivo, actualizado_el = now()`,
          [huellaCasosWiki],
        );
      }

      this.log.log(
        sync.omitioEscrituras && casosWikiAlDia
          ? `Contenido verificado en caché de base (${casos.length} casos, ${wiki.length} entradas wiki, ${sync.total} ítems) sin reescrituras.`
          : `Sincronizados ${casos.length} casos, ${wiki.length} entradas del wiki y ${sync.total} ítems de contenido desde ${this.contenido.dir}.`,
      );
    } catch (err) {
      this.log.error(`No se pudo sincronizar el contenido: ${(err as Error).message}`);
    }
  }
}

@Global()
@Module({
  providers: [{ provide: CONTENIDO, useFactory: () => new Contenido(config.contenidoDir) }, SincronizarContenido],
  exports: [CONTENIDO],
})
export class ContenidoModule {}
