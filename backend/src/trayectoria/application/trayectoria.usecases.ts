import { CasoRepositorio, PracticaRepositorio } from '../../practica/domain/ports/out';
import { seleccionarCaso } from '../../practica/domain/services/seleccion-caso';
import { nivelPorXp, siguienteNivel } from '../../practica/domain/services/xp';
import { vistaPublicaCaso } from '../../shared/domain/ficha-caso';
import { SinPermiso } from '../../shared/domain/errores';
import { ReglasRecomendacion } from '../../shared/domain/reglas';
import { ejeMasBajo, Usuario } from '../../shared/domain/tipos';
import { proximoPaso, rachaSemanal, SESIONES_PARA_CERTIFICARSE, TrayectoriaRepositorio } from '../domain/trayectoria';

const K_ANONIMIDAD = 5;

function soloPropio(usuario: Usuario, cuidadorId: number) {
  // Cuidador: todo lo suyo, en privado. Nadie más ve datos individuales.
  if (usuario.id !== cuidadorId) throw new SinPermiso('Solo puedes ver tu propia trayectoria.');
}

export class ObtenerTrayectoria {
  constructor(
    private readonly repo: TrayectoriaRepositorio,
    private readonly reglas: ReglasRecomendacion,
  ) {}

  async ejecutar(usuario: Usuario, cuidadorId: number) {
    soloPropio(usuario, cuidadorId);
    const [eventos, prom, xp, sesiones, certificado, fechas, percentil, posicion, meta] = await Promise.all([
      this.repo.eventos(cuidadorId, 60),
      this.repo.promediosUltimas(cuidadorId, this.reglas.ventanaHistorialPracticas),
      this.repo.xpPorEje(cuidadorId),
      this.repo.sesionesProgramaAnio(cuidadorId),
      this.repo.certificadoAnio(cuidadorId),
      this.repo.fechasPracticas(cuidadorId),
      this.repo.percentil(cuidadorId),
      this.repo.posicionEntidad(usuario.entidadId),
      this.repo.practicasEntidadMes(usuario.entidadId),
    ]);
    const racha = rachaSemanal(fechas);
    const bajo = prom.puntajes ? ejeMasBajo(prom.puntajes) : null;
    const metaMes = meta.cuidadores * this.reglas.xp.metaMensualPracticasPorCuidador;

    return {
      cuidadorId,
      nivel: nivelPorXp(xp.total, this.reglas.xp.niveles),
      xp: xp.total,
      xpPorEje: xp.porEje,
      siguienteNivel: siguienteNivel(xp.total, this.reglas.xp.niveles),
      rachaSemanal: racha,
      brechas: { promedios: prom.puntajes, practicasConsideradas: prom.practicas, ejeMasBajo: bajo },
      recomendacion: bajo ? this.reglas.recomendacionPorEje[bajo] : null,
      certificacion: {
        sesionesAnio: sesiones,
        meta: SESIONES_PARA_CERTIFICARSE,
        certificado,
      },
      proximoPaso: proximoPaso({ sesionesAnio: sesiones, certificado, ejeMasBajo: bajo, practicasEstaSemana: racha > 0 && fechas.some((f) => Date.now() - f.getTime() < 7 * 86_400_000) }),
      // Percentil anónimo dentro de la entidad; oculto si el grupo tiene menos de 5 personas.
      percentilEntidad: percentil.n >= K_ANONIMIDAD ? percentil.percentil : null,
      posicionEntidad: posicion,
      metaColectivaMes: { practicas: meta.practicas, meta: metaMes, avance: metaMes ? Math.min(100, Math.round((meta.practicas / metaMes) * 100)) : 0 },
      lineaDeTiempo: eventos,
    };
  }
}

export class ObtenerPendientes {
  constructor(
    private readonly casos: CasoRepositorio,
    private readonly practicas: PracticaRepositorio,
    private readonly reglas: ReglasRecomendacion,
    private readonly recordacionPendiente: (usuario: Usuario) => Promise<unknown>,
  ) {}

  async ejecutar(usuario: Usuario, cuidadorId: number) {
    soloPropio(usuario, cuidadorId);
    const [aprobados, historial, recordacion] = await Promise.all([
      this.casos.aprobados(),
      this.practicas.historial(cuidadorId, 20),
      this.recordacionPendiente(usuario),
    ]);
    const s = aprobados.length
      ? seleccionarCaso(aprobados, historial, usuario.canal, {
          ventana: this.reglas.ventanaHistorialPracticas,
          excluir: this.reglas.excluirUltimosCasos,
        })
      : null;
    return {
      casoDelDia: s ? { caso: vistaPublicaCaso(s.caso), razon: s.razon, ejeObjetivo: s.ejeObjetivo } : null,
      recordacion,
    };
  }
}

export class RegistrarPulso {
  constructor(private readonly repo: TrayectoriaRepositorio) {}

  async ejecutar(usuario: Usuario, valor: number, momento: 'antes' | 'despues') {
    await this.repo.registrarPulso(usuario.id, valor, momento);
    return { registrado: true };
  }
}
