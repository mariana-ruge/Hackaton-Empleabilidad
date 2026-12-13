import { Pool } from 'pg';
import { EJES, Puntajes } from '../../../shared/domain/tipos';
import { Consultas } from '../../../shared/infrastructure/database/database.module';
import { EventoLinea, TrayectoriaRepositorio } from '../../domain/trayectoria';

export class PgTrayectoriaRepositorio implements TrayectoriaRepositorio {
  constructor(
    private readonly pool: Pool,
    private readonly consultas: Consultas,
  ) {}

  async eventos(cuidadorId: number, limite: number): Promise<EventoLinea[]> {
    const { rows } = await this.pool.query(
      `SELECT tipo, fecha, datos FROM evento
       WHERE cuidador_id = $1 AND tipo <> 'acceso'
       ORDER BY fecha DESC LIMIT $2`,
      [cuidadorId, limite],
    );
    return rows;
  }

  async promediosUltimas(cuidadorId: number, n: number) {
    const { rows } = await this.pool.query(
      `SELECT COUNT(*)::int AS n, AVG(hacer)::float AS hacer, AVG(contener)::float AS contener,
              AVG(solucionar)::float AS solucionar, AVG(reaccionar)::float AS reaccionar
       FROM (SELECT * FROM practica WHERE cuidador_id = $1 ORDER BY fecha DESC LIMIT $2) t`,
      [cuidadorId, n],
    );
    const r = rows[0];
    if (!r.n) return { puntajes: null, practicas: 0 };
    const puntajes = {} as Puntajes;
    for (const eje of EJES) puntajes[eje] = Number(Number(r[eje]).toFixed(2));
    return { puntajes, practicas: r.n };
  }

  async xpPorEje(cuidadorId: number) {
    const { rows } = await this.pool.query(
      `SELECT COALESCE(SUM(xp), 0)::int AS total,
              COALESCE(SUM((xp_ejes->>'hacer')::int), 0)::int AS hacer,
              COALESCE(SUM((xp_ejes->>'contener')::int), 0)::int AS contener,
              COALESCE(SUM((xp_ejes->>'solucionar')::int), 0)::int AS solucionar,
              COALESCE(SUM((xp_ejes->>'reaccionar')::int), 0)::int AS reaccionar
       FROM practica WHERE cuidador_id = $1`,
      [cuidadorId],
    );
    const { total, ...porEje } = rows[0];
    return { total, porEje: porEje as Puntajes };
  }

  async sesionesProgramaAnio(cuidadorId: number) {
    const { rows } = await this.pool.query(
      `SELECT COUNT(*)::int AS n FROM evento
       WHERE cuidador_id = $1 AND tipo = 'sesion_programa' AND fecha >= date_trunc('year', now())`,
      [cuidadorId],
    );
    return rows[0].n;
  }

  async certificadoAnio(cuidadorId: number) {
    const { rows } = await this.pool.query(
      `SELECT 1 FROM certificacion WHERE cuidador_id = $1 AND anio = EXTRACT(YEAR FROM now())::int`,
      [cuidadorId],
    );
    return rows.length > 0;
  }

  async fechasPracticas(cuidadorId: number) {
    const { rows } = await this.pool.query(
      `SELECT fecha FROM practica WHERE cuidador_id = $1 AND fecha >= now() - interval '1 year' ORDER BY fecha DESC`,
      [cuidadorId],
    );
    return rows.map((r) => r.fecha as Date);
  }

  async percentil(cuidadorId: number) {
    const { rows } = await this.pool.query(this.consultas.sql('percentil_cuidador'), [cuidadorId]);
    return { n: rows[0]?.n ?? 0, percentil: rows[0]?.percentil ?? null };
  }

  async posicionEntidad(entidadId: number) {
    const { rows } = await this.pool.query(this.consultas.sql('ranking_entidades'), [
      new Date(Date.now() - 90 * 86_400_000),
      new Date(),
    ]);
    const mia = rows.find((r) => r.entidad_id === entidadId);
    return { puesto: mia?.puesto ?? null, total: rows.length };
  }

  async practicasEntidadMes(entidadId: number) {
    const { rows } = await this.pool.query(
      `SELECT
         (SELECT COUNT(*) FROM practica p JOIN cuidador c ON c.id = p.cuidador_id
           WHERE c.entidad_id = $1 AND p.fecha >= date_trunc('month', now()))::int AS practicas,
         (SELECT COUNT(*) FROM cuidador WHERE entidad_id = $1 AND rol = 'cuidador' AND consentimiento)::int AS cuidadores`,
      [entidadId],
    );
    return rows[0];
  }

  async registrarPulso(cuidadorId: number, valor: number, momento: 'antes' | 'despues') {
    await this.pool.query('INSERT INTO pulso (cuidador_id, valor, momento) VALUES ($1, $2, $3)', [cuidadorId, valor, momento]);
    await this.pool.query(`INSERT INTO evento (cuidador_id, tipo, datos) VALUES ($1, 'pulso', $2)`, [
      cuidadorId,
      { valor, momento },
    ]);
  }
}
