import { Pool } from 'pg';
import { FichaCaso, FichaCasoSchema } from '../../../shared/domain/ficha-caso';
import { CasoRepositorio, NuevaPractica, PracticaRepositorio, PracticaResumen } from '../../domain/ports/out';

export class PgCasoRepositorio implements CasoRepositorio {
  constructor(private readonly pool: Pool) {}

  async aprobados(): Promise<FichaCaso[]> {
    const { rows } = await this.pool.query(`SELECT ficha FROM caso WHERE estado = 'aprobado' ORDER BY id`);
    return rows.map((r) => FichaCasoSchema.parse(r.ficha));
  }
}

export class PgPracticaRepositorio implements PracticaRepositorio {
  constructor(private readonly pool: Pool) {}

  async historial(cuidadorId: number, n: number): Promise<PracticaResumen[]> {
    const { rows } = await this.pool.query(
      `SELECT caso_id, hacer, contener, solucionar, reaccionar, xp, fecha
       FROM practica WHERE cuidador_id = $1 ORDER BY fecha DESC LIMIT $2`,
      [cuidadorId, n],
    );
    return rows.map((r) => ({
      casoId: r.caso_id,
      puntajes: { hacer: r.hacer, contener: r.contener, solucionar: r.solucionar, reaccionar: r.reaccionar },
      xp: r.xp,
      fecha: r.fecha,
    }));
  }

  async xpHoy(cuidadorId: number): Promise<number> {
    const { rows } = await this.pool.query(
      `SELECT COALESCE(SUM(xp), 0)::int AS xp FROM practica WHERE cuidador_id = $1 AND fecha >= date_trunc('day', now())`,
      [cuidadorId],
    );
    return rows[0].xp;
  }

  async xpTotal(cuidadorId: number): Promise<number> {
    const { rows } = await this.pool.query(
      'SELECT COALESCE(SUM(xp), 0)::int AS xp FROM practica WHERE cuidador_id = $1',
      [cuidadorId],
    );
    return rows[0].xp;
  }

  async vecesCaso(cuidadorId: number, casoId: string): Promise<number> {
    const { rows } = await this.pool.query(
      'SELECT COUNT(*)::int AS n FROM practica WHERE cuidador_id = $1 AND caso_id = $2',
      [cuidadorId, casoId],
    );
    return rows[0].n;
  }

  /** Guarda puntajes y eventos en una transacción. La conversación no se guarda. */
  async guardar(p: NuevaPractica): Promise<void> {
    const cliente = await this.pool.connect();
    try {
      await cliente.query('BEGIN');
      await cliente.query(
        `INSERT INTO practica (cuidador_id, caso_id, hacer, contener, solucionar, reaccionar, xp, xp_ejes, proveedor_ia, rubrica_version)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [p.cuidadorId, p.casoId, p.puntajes.hacer, p.puntajes.contener, p.puntajes.solucionar, p.puntajes.reaccionar,
          p.xp, p.xpEjes, p.proveedor, p.rubricaVersion],
      );
      await cliente.query(`INSERT INTO evento (cuidador_id, tipo, datos) VALUES ($1, 'practica', $2)`, [
        p.cuidadorId,
        { caso_id: p.casoId, puntajes: p.puntajes, xp: p.xp },
      ]);
      if (p.nuevoNivel) {
        await cliente.query(`INSERT INTO evento (cuidador_id, tipo, datos) VALUES ($1, 'nivel', $2)`, [
          p.cuidadorId,
          { nivel: p.nuevoNivel, xp: p.xpTotal },
        ]);
      }
      await cliente.query('COMMIT');
    } catch (err) {
      await cliente.query('ROLLBACK');
      throw err;
    } finally {
      cliente.release();
    }
  }
}
