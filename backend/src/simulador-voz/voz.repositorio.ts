import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import * as fs from 'fs';
import { Pool } from 'pg';
import { calcularXp, nivelPorXp } from '../practica/domain/services/xp';
import { promediosPorEje } from '../practica/domain/services/seleccion-caso';
import { PgPracticaRepositorio } from '../practica/infrastructure/persistence/pg.repositorios';
import { acotarPuntajes } from '../shared/domain/tipos';
import { Canal, EvaluacionHibrida, FichaCaso, NivelTrayectoria } from '../shared/domain/types';
import { Contenido } from '../shared/infrastructure/contenido/contenido';
import { CONTENIDO } from '../shared/infrastructure/contenido/contenido.module';
import { resolverRutaContent } from '../shared/infrastructure/contenido/ruta-content';
import { PG_POOL } from '../shared/infrastructure/database/database.module';

/**
 * Casos propios del simulador por voz (27 fichas con otro formato que las de la práctica por texto).
 * Se crean al primer uso para que existan también en bases creadas antes; el DDL está en 01_esquema.sql.
 */
const DDL = `
  CREATE TABLE IF NOT EXISTS caso_voz (
    id      TEXT PRIMARY KEY,
    ficha   JSONB NOT NULL,
    estado  TEXT NOT NULL DEFAULT 'aprobado' CHECK (estado IN ('borrador', 'aprobado')),
    orden   INT  NOT NULL DEFAULT 0,
    creado  TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  ALTER TABLE practica ADD COLUMN IF NOT EXISTS detalle JSONB NOT NULL DEFAULT '{}'::jsonb;`;

/** Servidor que practica, leído de la base (tabla cuidador y su actividad en el programa). */
export interface PerfilVoz {
  id: number;
  alias: string;
  rol: string;
  cargo: string;
  canal: Canal;
  entidadId: number;
  entidadNombre: string;
  consentimiento: boolean;
  sesionesPrograma: number;
  certificacionesPrevias: number;
  certificadoEsteAnio: boolean;
  nivelEmpleo: 'Asistencial/Auxiliar' | 'Técnico' | 'Profesional' | 'Asesor' | 'Directivo' | 'Contratista';
  trabajaEnServicio: boolean;
}

export interface PracticaVozPrevia {
  casoId: string;
  hacer: number;
  contener: number;
  solucionar: number;
  reaccionar: number;
  emocionFinal: number;
  topeLenguajeClaro: boolean;
}

function nivelEmpleo(cargo: string): PerfilVoz['nivelEmpleo'] {
  const c = cargo.toLowerCase();
  if (c.includes('auxiliar') || c.includes('asistencial')) return 'Asistencial/Auxiliar';
  if (c.includes('técnico') || c.includes('tecnico')) return 'Técnico';
  if (c.includes('asesor')) return 'Asesor';
  if (c.includes('director') || c.includes('jefe')) return 'Directivo';
  if (c.includes('contratista')) return 'Contratista';
  return 'Profesional';
}

/** Persistencia del simulador por voz en Postgres: casos, perfil del servidor, prácticas y pulsos. */
@Injectable()
export class VozRepositorio implements OnApplicationBootstrap {
  private readonly log = new Logger('SimuladorVoz');
  private readonly practicas: PgPracticaRepositorio;
  private listo?: Promise<void>;
  readonly rubricaTexto: string;

  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Inject(CONTENIDO) private readonly contenido: Contenido,
  ) {
    this.practicas = new PgPracticaRepositorio(pool);
    this.rubricaTexto = fs.readFileSync(resolverRutaContent('rubrica.md'), 'utf8');
  }

  async onApplicationBootstrap() {
    await this.asegurar().catch((err) => this.log.error(`No se pudieron preparar los casos de voz: ${(err as Error).message}`));
  }

  /** Crea la tabla y carga los casos de content/casos/casos.json sin bloquear con DDL en cada cold start. */
  private asegurar() {
    this.listo ??= (async () => {
      const casos: FichaCaso[] = JSON.parse(fs.readFileSync(resolverRutaContent('casos', 'casos.json'), 'utf8'));
      try {
        const estado = await this.pool.query<{ tabla: boolean; col: boolean }>(
          `SELECT
             to_regclass('public.caso_voz') IS NOT NULL AS tabla,
             EXISTS (
               SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'practica' AND column_name = 'detalle'
             ) AS col`,
        );
        if (estado.rows[0]?.tabla && estado.rows[0]?.col) {
          const conteo = await this.pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM caso_voz`);
          if ((conteo.rows[0]?.n ?? 0) >= casos.length) {
            return;
          }
        }
      } catch {
        // Si aún no existen las tablas, continúa con el DDL e inserción inicial.
      }

      await this.pool.query(DDL);
      for (const [i, ficha] of casos.entries()) {
        await this.pool.query(
          `INSERT INTO caso_voz (id, ficha, estado, orden) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING`,
          [ficha.id, ficha, ficha.estado, i],
        );
      }
      this.log.log(`${casos.length} casos de voz disponibles en la base.`);
    })().catch((err) => {
      this.listo = undefined; // se reintenta en el próximo uso
      throw err;
    });
    return this.listo;
  }

  /** Los casos creados a mano van primero; luego los del contenido, en su orden. */
  async casos(): Promise<FichaCaso[]> {
    await this.asegurar();
    const { rows } = await this.pool.query(
      `SELECT ficha FROM caso_voz ORDER BY (id LIKE 'custom-%') DESC, creado DESC, orden`,
    );
    return rows.map((r) => r.ficha as FichaCaso);
  }

  async caso(id: string): Promise<FichaCaso | null> {
    await this.asegurar();
    const { rows } = await this.pool.query('SELECT ficha FROM caso_voz WHERE id = $1', [id]);
    return (rows[0]?.ficha as FichaCaso) ?? null;
  }

  async agregarCaso(ficha: FichaCaso) {
    await this.asegurar();
    await this.pool.query(`INSERT INTO caso_voz (id, ficha, estado) VALUES ($1, $2, $3)`, [ficha.id, ficha, ficha.estado]);
    return ficha;
  }

  async perfil(cuidadorId: number): Promise<PerfilVoz> {
    const { rows } = await this.pool.query(
      `SELECT c.id, c.alias, c.rol, c.cargo, c.canal, c.entidad_id, e.nombre AS entidad, c.consentimiento,
              (SELECT count(*)::int FROM evento s WHERE s.cuidador_id = c.id AND s.tipo = 'sesion_programa'
                 AND extract(year FROM s.fecha) = extract(year FROM now())) AS sesiones,
              (SELECT count(*)::int FROM certificacion ce WHERE ce.cuidador_id = c.id
                 AND ce.anio < extract(year FROM now())) AS previas,
              EXISTS (SELECT 1 FROM certificacion ce WHERE ce.cuidador_id = c.id
                 AND ce.anio = extract(year FROM now())) AS este_anio
         FROM cuidador c JOIN entidad e ON e.id = c.entidad_id
        WHERE c.id = $1`,
      [cuidadorId],
    );
    const r = rows[0];
    if (!r) throw new Error(`Servidor ${cuidadorId} no encontrado.`);
    return {
      id: r.id,
      alias: r.alias,
      rol: r.rol,
      cargo: r.cargo,
      canal: r.canal,
      entidadId: r.entidad_id,
      entidadNombre: r.entidad,
      consentimiento: r.consentimiento,
      sesionesPrograma: r.sesiones,
      certificacionesPrevias: r.previas,
      certificadoEsteAnio: r.este_anio,
      nivelEmpleo: nivelEmpleo(r.cargo),
      trabajaEnServicio: true,
    };
  }

  nivelTrayectoria(p: PerfilVoz): NivelTrayectoria {
    if (p.certificacionesPrevias >= 1 && p.certificadoEsteAnio) return 'Mentor';
    if (p.certificadoEsteAnio || p.sesionesPrograma >= 3) return 'Certificado';
    return 'En formación';
  }

  /** Prácticas del servidor (texto y voz), de la más antigua a la más reciente. */
  async historial(cuidadorId: number, n = 20): Promise<PracticaVozPrevia[]> {
    const { rows } = await this.pool.query(
      `SELECT * FROM (
         SELECT caso_id, hacer, contener, solucionar, reaccionar, detalle, fecha
           FROM practica WHERE cuidador_id = $1 ORDER BY fecha DESC LIMIT $2
       ) u ORDER BY fecha`,
      [cuidadorId, n],
    );
    return rows.map((r) => ({
      casoId: r.caso_id,
      hacer: r.hacer,
      contener: r.contener,
      solucionar: r.solucionar,
      reaccionar: r.reaccionar,
      emocionFinal: Number(r.detalle?.emocion_final ?? 5),
      topeLenguajeClaro: Boolean(r.detalle?.tope_lenguaje_claro),
    }));
  }

  /**
   * Guarda el resultado igual que la práctica por texto (tabla practica + eventos, con XP y nivel),
   * así cuenta en Progreso, el ranking y los indicadores. La conversación no se guarda.
   */
  async guardarPractica(cuidadorId: number, caso: FichaCaso, emocionFinal: number, evaluacion: EvaluacionHibrida, proveedor: string) {
    const puntajes = acotarPuntajes(evaluacion.puntajes);
    const cfg = this.contenido.reglas;
    const [historial, vecesCaso, xpHoy, xpAntes] = await Promise.all([
      this.practicas.historial(cuidadorId, cfg.ventanaHistorialPracticas),
      this.practicas.vecesCaso(cuidadorId, caso.id),
      this.practicas.xpHoy(cuidadorId),
      this.practicas.xpTotal(cuidadorId),
    ]);
    const xp = calcularXp(
      { puntajes, promedioPrevio: promediosPorEje(historial, cfg.ventanaHistorialPracticas), repetido: vecesCaso > 0, xpHoy },
      cfg.xp,
    );
    const xpTotal = xpAntes + xp.total;
    const nivelAntes = nivelPorXp(xpAntes, cfg.xp.niveles);
    const nivel = nivelPorXp(xpTotal, cfg.xp.niveles);
    const detalle = {
      origen: 'voz',
      emocion_inicial: caso.emocion_inicial,
      emocion_final: emocionFinal,
      tope_lenguaje_claro: evaluacion.metricas_lenguaje_claro.tope_aplicado,
      satisfaccion_simulada: evaluacion.satisfaccion_simulada_final,
      prompt_version: evaluacion.prompt_version,
    };

    const c = await this.pool.connect();
    try {
      await c.query('BEGIN');
      const { rows } = await c.query(
        `INSERT INTO practica (cuidador_id, caso_id, hacer, contener, solucionar, reaccionar, xp, xp_ejes, proveedor_ia, rubrica_version, detalle)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
        [cuidadorId, caso.id, puntajes.hacer, puntajes.contener, puntajes.solucionar, puntajes.reaccionar,
          xp.total, xp.porEje, proveedor, evaluacion.rubrica_version, detalle],
      );
      await c.query(`INSERT INTO evento (cuidador_id, tipo, datos) VALUES ($1, 'practica', $2)`, [
        cuidadorId,
        { caso_id: caso.id, caso: caso.titulo, puntajes, xp: xp.total, origen: 'voz' },
      ]);
      if (nivel !== nivelAntes) {
        await c.query(`INSERT INTO evento (cuidador_id, tipo, datos) VALUES ($1, 'nivel', $2)`, [cuidadorId, { nivel, xp: xpTotal }]);
      }
      await c.query('COMMIT');
      return { id: rows[0].id as string, xp: xp.total, xpTotal, nivel, subioNivel: nivel !== nivelAntes };
    } catch (err) {
      await c.query('ROLLBACK');
      throw err;
    } finally {
      c.release();
    }
  }

  /** Pulso de la sesión (tabla pulso, que alimenta el indicador de satisfacción) y su evento. */
  async guardarPulso(
    cuidadorId: number,
    p: { valor: number; momento: 'antes' | 'despues'; fortalezas: string[]; debilidades: string[]; comentario: string },
  ) {
    const c = await this.pool.connect();
    try {
      await c.query('BEGIN');
      const { rows } = await c.query(
        `INSERT INTO pulso (cuidador_id, valor, momento) VALUES ($1, $2, $3) RETURNING id, fecha`,
        [cuidadorId, p.valor, p.momento],
      );
      await c.query(`INSERT INTO evento (cuidador_id, tipo, datos) VALUES ($1, 'pulso', $2)`, [
        cuidadorId,
        { valor: p.valor, momento: p.momento, fortalezas: p.fortalezas, debilidades: p.debilidades, comentario: p.comentario, origen: 'voz' },
      ]);
      await c.query('COMMIT');
      return { id: String(rows[0].id), fecha: new Date(rows[0].fecha).toISOString() };
    } catch (err) {
      await c.query('ROLLBACK');
      throw err;
    } finally {
      c.release();
    }
  }

  async totalServidores() {
    const { rows } = await this.pool.query(`SELECT count(*)::int AS n FROM cuidador WHERE rol = 'cuidador'`);
    return rows[0].n as number;
  }
}
