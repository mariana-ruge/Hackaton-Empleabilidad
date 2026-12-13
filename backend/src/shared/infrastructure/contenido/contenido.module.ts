import { Global, Inject, Injectable, Logger, Module, OnApplicationBootstrap } from '@nestjs/common';
import { Pool } from 'pg';
import { config } from '../config';
import { PG_POOL } from '../database/database.module';
import { Contenido } from './contenido';

export const CONTENIDO = Symbol('CONTENIDO');

/**
 * Al arrancar, copia a la base de datos los casos y el wiki de content/ (estado "aprobado").
 * Lo que las entidades crean desde la API queda en "borrador" y no se toca aquí.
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
      for (const ficha of casos) {
        await this.pool.query(
          `INSERT INTO caso (id, ficha, prueba, estado) VALUES ($1, $2, $3, 'aprobado')
           ON CONFLICT (id) DO UPDATE SET ficha = EXCLUDED.ficha, prueba = EXCLUDED.prueba,
             estado = 'aprobado', actualizado_el = now()`,
          [ficha.id, ficha, this.contenido.transcripcion(ficha.id)],
        );
      }
      const wiki = this.contenido.wiki();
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
      const items = await this.contenido.sincronizarConBase(this.pool);
      this.log.log(
        `Sincronizados ${casos.length} casos, ${wiki.length} entradas del wiki y ${items} ítems de contenido (retos, cápsulas, cursos, diagnóstico, recordación, plantillas de voz, directorio) desde ${this.contenido.dir}; la app los lee de la base.`,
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
