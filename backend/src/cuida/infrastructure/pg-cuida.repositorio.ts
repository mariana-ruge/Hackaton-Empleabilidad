import { Pool } from 'pg';
import { Puntajes } from '../../shared/domain/tipos';
import { Capacidades } from '../domain/capacidades';

/** Cifras del programa de formación, calculadas sobre la base (asistencia y certificaciones del año). */
export interface ProgramaReal {
  anio: number;
  servidoresEntrenados: number;
  sesiones: number;
  listosParaCertificarse: number;
  registrosPorDia: [string, number][];
  listosPorEntidad: [string, number][];
}

export interface PerfilServidor {
  id: number;
  alias: string;
  cargo: string;
  canal: string;
  rol: string;
  fechaAlta: Date;
  entidadId: number;
  entidad: string;
  consentimiento: boolean;
}

export interface EventoSimple {
  tipo: string;
  fecha: Date;
  datos: Record<string, any>;
}

export interface AsignacionFila {
  id: number;
  cuidadorId: number;
  alias: string;
  tipo: 'caso' | 'capsula';
  refId: string;
  titulo: string;
  fecha: Date;
  cumplida: boolean;
}

/** Una fila por servidor, con lo necesario para la gestión de la entidad y el tablero distrital. */
export interface FilaServidor {
  id: number;
  alias: string;
  cargo: string;
  canal: string;
  entidadId: number;
  entidad: string;
  consentimiento: boolean;
  diagnostico: Capacidades | null;
  promedios: Puntajes | null;
  practicasMes: number;
  practicas90: number;
  certificado: boolean;
  pendientes: number;
}

/** Condición SQL "la asignación `a` ya se cumplió". */
const CUMPLIDA = `CASE a.tipo
  WHEN 'caso' THEN EXISTS (SELECT 1 FROM practica x WHERE x.cuidador_id = a.cuidador_id AND x.caso_id = a.ref_id AND x.fecha >= a.fecha)
  ELSE EXISTS (SELECT 1 FROM evento ev WHERE ev.cuidador_id = a.cuidador_id AND ev.tipo = 'capsula'
                 AND ev.datos->>'capsula_id' = a.ref_id AND ev.fecha >= a.fecha)
END`;

const capacidades = (d: any): Capacidades | null =>
  d ? { tecnicas: Number(d.tecnicas), socioemocionales: Number(d.socioemocionales), estrategicas: Number(d.estrategicas) } : null;

export class PgCuidaRepositorio {
  constructor(private readonly pool: Pool) {}

  async perfil(id: number): Promise<PerfilServidor | null> {
    const { rows } = await this.pool.query(
      `SELECT c.id, c.alias, c.cargo, c.canal, c.rol, c.fecha_alta, c.entidad_id, e.nombre AS entidad, c.consentimiento
         FROM cuidador c JOIN entidad e ON e.id = c.entidad_id WHERE c.id = $1`,
      [id],
    );
    const r = rows[0];
    return r
      ? { id: r.id, alias: r.alias, cargo: r.cargo, canal: r.canal, rol: r.rol, fechaAlta: r.fecha_alta, entidadId: r.entidad_id, entidad: r.entidad, consentimiento: r.consentimiento }
      : null;
  }

  async diagnosticos(id: number): Promise<Array<{ fecha: Date; capacidades: Capacidades }>> {
    const { rows } = await this.pool.query(
      `SELECT fecha, datos FROM evento WHERE cuidador_id = $1 AND tipo = 'diagnostico' ORDER BY fecha`,
      [id],
    );
    return rows.map((r) => ({ fecha: r.fecha, capacidades: capacidades(r.datos)! }));
  }

  async practicas(id: number): Promise<Array<{ casoId: string; puntajes: Puntajes; fecha: Date }>> {
    const { rows } = await this.pool.query(
      `SELECT caso_id, hacer, contener, solucionar, reaccionar, fecha FROM practica WHERE cuidador_id = $1 ORDER BY fecha DESC`,
      [id],
    );
    return rows.map((r) => ({
      casoId: r.caso_id,
      puntajes: { hacer: r.hacer, contener: r.contener, solucionar: r.solucionar, reaccionar: r.reaccionar },
      fecha: r.fecha,
    }));
  }

  async eventos(id: number, tipos: string[], limite = 500): Promise<EventoSimple[]> {
    const { rows } = await this.pool.query(
      `SELECT tipo, fecha, datos FROM evento WHERE cuidador_id = $1 AND tipo = ANY($2) ORDER BY fecha DESC LIMIT $3`,
      [id, tipos, limite],
    );
    return rows;
  }

  async certificaciones(id: number): Promise<Array<{ anio: number; fecha: Date }>> {
    const { rows } = await this.pool.query(`SELECT anio, fecha FROM certificacion WHERE cuidador_id = $1 ORDER BY anio DESC`, [id]);
    return rows;
  }

  async registrarEvento(id: number, tipo: string, datos: Record<string, unknown>) {
    await this.pool.query(`INSERT INTO evento (cuidador_id, tipo, datos) VALUES ($1, $2, $3)`, [id, tipo, datos]);
  }

  async asignaciones(filtro: { cuidadorId?: number; entidadId?: number | null }): Promise<AsignacionFila[]> {
    const { rows } = await this.pool.query(
      `SELECT a.id, a.cuidador_id, c.alias, a.tipo, a.ref_id, a.titulo, a.fecha, ${CUMPLIDA} AS cumplida
         FROM asignacion a JOIN cuidador c ON c.id = a.cuidador_id
        WHERE ($1::int IS NULL OR a.cuidador_id = $1) AND ($2::int IS NULL OR c.entidad_id = $2)
        ORDER BY a.fecha DESC LIMIT 300`,
      [filtro.cuidadorId ?? null, filtro.entidadId ?? null],
    );
    return rows.map((r) => ({
      id: Number(r.id), cuidadorId: r.cuidador_id, alias: r.alias, tipo: r.tipo, refId: r.ref_id, titulo: r.titulo, fecha: r.fecha, cumplida: r.cumplida,
    }));
  }

  async crearAsignaciones(cuidadorIds: number[], asignadoPor: number, tipo: string, refId: string, titulo: string) {
    await this.pool.query(
      `INSERT INTO asignacion (cuidador_id, asignado_por, tipo, ref_id, titulo)
       SELECT unnest($1::int[]), $2, $3, $4, $5`,
      [cuidadorIds, asignadoPor, tipo, refId, titulo],
    );
  }

  async entidadesDe(ids: number[]): Promise<Map<number, number>> {
    const { rows } = await this.pool.query(`SELECT id, entidad_id FROM cuidador WHERE id = ANY($1) AND rol = 'cuidador' AND consentimiento`, [ids]);
    return new Map(rows.map((r) => [r.id, r.entidad_id]));
  }

  async entidades(): Promise<Array<{ id: number; nombre: string }>> {
    const { rows } = await this.pool.query(`SELECT id, nombre FROM entidad ORDER BY id`);
    return rows;
  }

  async filasServidores(entidadId: number | null): Promise<FilaServidor[]> {
    const { rows } = await this.pool.query(
      `SELECT c.id, c.alias, c.cargo, c.canal, c.entidad_id, e.nombre AS entidad, c.consentimiento,
              d.datos AS diagnostico, p.hacer, p.contener, p.solucionar, p.reaccionar, p.n,
              (SELECT count(*) FROM practica x WHERE x.cuidador_id = c.id AND x.fecha >= date_trunc('month', now()))::int AS practicas_mes,
              (SELECT count(*) FROM practica x WHERE x.cuidador_id = c.id AND x.fecha >= now() - interval '90 days')::int AS practicas_90,
              EXISTS (SELECT 1 FROM certificacion ce WHERE ce.cuidador_id = c.id
                        AND ce.anio = extract(year FROM now())::int) AS certificado,
              (SELECT count(*) FROM asignacion a WHERE a.cuidador_id = c.id AND NOT (${CUMPLIDA}))::int AS pendientes
         FROM cuidador c
         JOIN entidad e ON e.id = c.entidad_id
         LEFT JOIN LATERAL (SELECT datos FROM evento WHERE cuidador_id = c.id AND tipo = 'diagnostico'
                             ORDER BY fecha DESC LIMIT 1) d ON TRUE
         LEFT JOIN LATERAL (SELECT avg(hacer) AS hacer, avg(contener) AS contener, avg(solucionar) AS solucionar,
                                   avg(reaccionar) AS reaccionar, count(*)::int AS n
                              FROM (SELECT * FROM practica WHERE cuidador_id = c.id ORDER BY fecha DESC LIMIT 5) u) p ON TRUE
        WHERE c.rol = 'cuidador' AND ($1::int IS NULL OR c.entidad_id = $1)
        ORDER BY c.alias`,
      [entidadId],
    );
    return rows.map((r) => ({
      id: r.id,
      alias: r.alias,
      cargo: r.cargo,
      canal: r.canal,
      entidadId: r.entidad_id,
      entidad: r.entidad,
      consentimiento: r.consentimiento,
      diagnostico: capacidades(r.diagnostico),
      promedios: r.n > 0
        ? { hacer: Number(r.hacer), contener: Number(r.contener), solucionar: Number(r.solucionar), reaccionar: Number(r.reaccionar) }
        : null,
      practicasMes: r.practicas_mes,
      practicas90: r.practicas_90,
      certificado: r.certificado,
      pendientes: r.pendientes,
    }));
  }

  /** Asistencia y certificaciones del programa en el año (por defecto, el actual). */
  async programaReal(anio = new Date().getFullYear()): Promise<ProgramaReal> {
    const [resumen, dias, entidades] = await Promise.all([
      this.pool.query(
        `SELECT count(DISTINCT cuidador_id)::int AS entrenados,
                count(DISTINCT coalesce(datos->>'sesion', fecha::date::text || '/' || coalesce(datos->>'curso_id', '')))::int AS sesiones,
                (SELECT count(*)::int FROM certificacion WHERE anio = $1) AS listos
           FROM evento WHERE tipo = 'sesion_programa' AND extract(year FROM fecha) = $1`,
        [anio],
      ),
      this.pool.query(
        `SELECT to_char(fecha, 'YYYY-MM-DD') AS dia, count(*)::int AS n
           FROM evento WHERE tipo = 'sesion_programa' AND extract(year FROM fecha) = $1
          GROUP BY 1 ORDER BY 1`,
        [anio],
      ),
      this.pool.query(
        `SELECT e.nombre, count(*)::int AS n
           FROM certificacion ce JOIN cuidador c ON c.id = ce.cuidador_id JOIN entidad e ON e.id = c.entidad_id
          WHERE ce.anio = $1
          GROUP BY e.nombre ORDER BY n DESC, e.nombre`,
        [anio],
      ),
    ]);
    const r = resumen.rows[0];
    return {
      anio,
      servidoresEntrenados: r.entrenados,
      sesiones: r.sesiones,
      listosParaCertificarse: r.listos,
      registrosPorDia: dias.rows.map((d) => [d.dia, d.n] as [string, number]),
      listosPorEntidad: entidades.rows.map((e) => [e.nombre, e.n] as [string, number]),
    };
  }

  /** Certificados emitidos por mes y entidad en los últimos `meses` meses (incluye el actual). */
  async certificadosPorMes(meses: number): Promise<Array<{ entidadId: number; mes: string; cantidad: number }>> {
    const { rows } = await this.pool.query(
      `SELECT c.entidad_id, to_char(date_trunc('month', ce.fecha), 'YYYY-MM') AS mes, count(*)::int AS cantidad
         FROM certificacion ce JOIN cuidador c ON c.id = ce.cuidador_id
        WHERE ce.fecha >= date_trunc('month', now()) - make_interval(months => $1)
        GROUP BY 1, 2`,
      [meses],
    );
    return rows.map((r) => ({ entidadId: r.entidad_id, mes: r.mes, cantidad: r.cantidad }));
  }

  /** Promedio del pulso "después" (1-5) en los últimos 90 días. */
  async pulsoPromedio(entidadId: number | null): Promise<{ promedio: number | null; n: number }> {
    const { rows } = await this.pool.query(
      `SELECT avg(p.valor)::float AS promedio, count(*)::int AS n
         FROM pulso p JOIN cuidador c ON c.id = p.cuidador_id
        WHERE p.momento = 'despues' AND p.fecha >= now() - interval '90 days' AND ($1::int IS NULL OR c.entidad_id = $1)`,
      [entidadId],
    );
    return { promedio: rows[0].promedio, n: rows[0].n };
  }

  /** Puntajes promedio de las prácticas de dos ventanas de 90 días (actual y anterior). */
  async puntajesPorTrimestre(entidadId: number | null): Promise<{ actual: Puntajes | null; anterior: Puntajes | null }> {
    const { rows } = await this.pool.query(
      `SELECT CASE WHEN p.fecha >= now() - interval '90 days' THEN 'actual' ELSE 'anterior' END AS ventana,
              avg(hacer)::float AS hacer, avg(contener)::float AS contener, avg(solucionar)::float AS solucionar,
              avg(reaccionar)::float AS reaccionar
         FROM practica p JOIN cuidador c ON c.id = p.cuidador_id
        WHERE p.fecha >= now() - interval '180 days' AND ($1::int IS NULL OR c.entidad_id = $1)
        GROUP BY 1`,
      [entidadId],
    );
    const de = (v: string) => {
      const r = rows.find((x) => x.ventana === v);
      return r ? { hacer: r.hacer, contener: r.contener, solucionar: r.solucionar, reaccionar: r.reaccionar } : null;
    };
    return { actual: de('actual'), anterior: de('anterior') };
  }
}
