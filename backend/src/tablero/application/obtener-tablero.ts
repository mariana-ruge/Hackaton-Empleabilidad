import { SinPermiso } from '../../shared/domain/errores';
import { ReglasRecomendacion } from '../../shared/domain/reglas';
import { EJES, ejeMasBajo, Puntajes, Usuario } from '../../shared/domain/tipos';
import { conAnonimidad, K_ANONIMIDAD, rangoPeriodo, TableroRepositorio, ultimosPeriodos } from '../domain/tablero';

/**
 * Tablero de la Dirección de Calidad y de los líderes de entidad (sección 4.4).
 * Solo agregados; ningún grupo de menos de 5 personas. No promete causalidad.
 */
export class ObtenerTablero {
  constructor(
    private readonly repo: TableroRepositorio,
    private readonly reglas: ReglasRecomendacion,
    private readonly umbralCertificacion: number,
  ) {}

  async ejecutar(usuario: Usuario, filtro: { entidad?: number; periodo?: string }) {
    if (usuario.rol === 'cuidador') throw new SinPermiso('El tablero es para líderes de entidad y la Dirección de Calidad.');
    // El líder solo ve su propia entidad.
    const entidadId = usuario.rol === 'lider_entidad' ? usuario.entidadId : (filtro.entidad ?? null);
    const { periodo, desde, hasta } = rangoPeriodo(filtro.periodo);

    const [entidades, satisfaccion, recurrentes, recordacion, uso, certificacion, ejes, ranking] = await Promise.all([
      this.repo.entidades(),
      this.repo.indicador('ind1_satisfaccion', desde, hasta, entidadId),
      this.repo.indicador('ind2_recurrentes', desde, hasta, entidadId),
      // Recordación: respuestas de los últimos 3 meses hasta el fin del periodo.
      this.repo.indicador('ind3_recordacion', new Date(hasta.getFullYear(), hasta.getMonth() - 3, 1), hasta, entidadId),
      this.repo.indicador('ind4_uso_activo', desde, hasta, entidadId),
      this.repo.indicador('avance_certificacion', desde, hasta, entidadId),
      this.repo.ejes(desde, hasta, entidadId),
      this.repo.ranking(desde, hasta),
    ]);

    const visibles = entidades.filter((e) => entidadId == null || e.id === entidadId);
    const porEntidad = visibles.map((e) => {
      const filaEjes = ejes.find((x) => x.entidad_id === e.id);
      const promedios = filaEjes && filaEjes.n >= K_ANONIMIDAD ? (Object.fromEntries(EJES.map((k) => [k, filaEjes[k]])) as Puntajes) : null;
      const debil = promedios ? ejeMasBajo(promedios) : null;
      const cert = conAnonimidad(certificacion.find((x) => x.entidad_id === e.id));
      return {
        entidadId: e.id,
        nombre: e.nombre,
        indicadores: {
          satisfaccion: conAnonimidad(satisfaccion.find((x) => x.entidad_id === e.id)),
          recurrentes: conAnonimidad(recurrentes.find((x) => x.entidad_id === e.id)),
          recordacion: conAnonimidad(recordacion.find((x) => x.entidad_id === e.id)),
          usoActivo: conAnonimidad(uso.find((x) => x.entidad_id === e.id)),
        },
        ejes: { promedios, cuidadores: filaEjes?.n ?? 0, practicas: filaEjes?.practicas ?? 0 },
        ejeMasDebil: debil,
        recomendacionSiguienteSesion: debil ? this.reglas.recomendacionPorEje[debil] : null,
        avanceCertificacion: {
          ...cert,
          umbral: this.umbralCertificacion,
          alcanzado: cert.valor != null && cert.valor >= this.umbralCertificacion,
        },
      };
    });

    // Ranking de entidades: la Dirección ve nombres; el líder solo reconoce la suya.
    const rankingVisible = ranking.map((r) => ({
      puesto: r.puesto,
      puntaje: r.puntaje,
      cuidadores: r.n,
      nombre: usuario.rol === 'direccion_calidad' || r.entidad_id === usuario.entidadId ? r.nombre : 'Otra entidad',
      esMiEntidad: r.entidad_id === usuario.entidadId,
    }));

    return {
      periodo,
      periodosDisponibles: ultimosPeriodos(4),
      kAnonimidad: K_ANONIMIDAD,
      nota: 'Los indicadores muestran tendencias asociadas al uso de la herramienta; no prueban causalidad.',
      entidades: porEntidad,
      ranking: rankingVisible,
    };
  }
}
