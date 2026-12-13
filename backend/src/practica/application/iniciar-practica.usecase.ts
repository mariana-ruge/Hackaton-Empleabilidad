import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Turno } from '../../shared/domain/types';
import { VozRepositorio } from '../../simulador-voz/voz.repositorio';
import { SesionRepositoryPort, TOKENS } from '../domain/ports';
import { seleccionarCasoDelDia } from '../domain/selector-caso.service';
import { RedAdaptativaProfunda } from '../infrastructure/llm/red-adaptativa.mlp';

@Injectable()
export class IniciarPracticaUseCase {
  private readonly casosVistosRecientes = new Map<string, string[]>();

  constructor(
    @Inject(VozRepositorio) private readonly repo: VozRepositorio,
    @Inject(TOKENS.SESION_REPO) private readonly sesionRepo: SesionRepositoryPort,
    @Optional() @Inject(TOKENS.RED_ADAPTATIVA) private readonly redAdaptativa?: RedAdaptativaProfunda,
  ) {}

  /** cuidadorId: el usuario autenticado (tabla cuidador). */
  async ejecutar(cuidadorId: number, casoIdManual?: string) {
    this.sesionRepo.limpiarExpiradas();
    const perfil = await this.repo.perfil(cuidadorId);
    const cuidador = { ...perfil, id: String(perfil.id) };
    const casos = await this.repo.casos();

    const practicasPrevias = await this.repo.historial(perfil.id);
    const historial = practicasPrevias.map((p) => ({
      casoId: p.casoId,
      hacer: p.hacer,
      contener: p.contener,
      solucionar: p.solucionar,
      reaccionar: p.reaccionar,
    }));

    const ultimos5 = practicasPrevias.slice(-5);
    const prom = (fn: (p: (typeof practicasPrevias)[number]) => number) =>
      ultimos5.length > 0 ? ultimos5.reduce((s, p) => s + fn(p), 0) / ultimos5.length : 2.5;

    const prediccion = this.redAdaptativa?.predecir(cuidador.id, {
      promedioEjes: {
        hacer: prom((p) => p.hacer),
        contener: prom((p) => p.contener),
        solucionar: prom((p) => p.solucionar),
        reaccionar: prom((p) => p.reaccionar),
      },
      tendenciaMejora: ultimos5.length >= 2 ? 0.2 : 0,
      tasaTopeLenguajeClaro:
        ultimos5.length > 0 ? ultimos5.filter((p) => p.topeLenguajeClaro).length / ultimos5.length : 0,
      emocionFinalPromedio: prom((p) => p.emocionFinal),
      canal: cuidador.canal,
      nivelProgreso: Math.min(1, cuidador.sesionesPrograma / 3),
      tasaRecordacion90d: 0.75,
      trabajaEnServicio: cuidador.trabajaEnServicio,
      esNivelAsistencial: cuidador.nivelEmpleo === 'Asistencial/Auxiliar',
    });

    const vistos = this.casosVistosRecientes.get(cuidador.id) ?? [];
    const seleccion = casoIdManual
      ? {
          caso: casos.find((c) => c.id === casoIdManual && c.estado === 'aprobado'),
          ejeMasDebil: prediccion?.ejePrioritario ?? ('contener' as const),
          razon: 'Caso seleccionado manualmente.',
        }
      : seleccionarCasoDelDia(cuidador.canal, historial, casos, vistos);

    if (!seleccion.caso) {
      throw new NotFoundException('No se encontró un caso aprobado disponible.');
    }
    const nuevaLista = [...vistos, seleccion.caso.id];
    const maxVentana = Math.max(1, casos.length - 1);
    this.casosVistosRecientes.set(
      cuidador.id,
      nuevaLista.length >= casos.length ? [seleccion.caso.id] : nuevaLista.slice(-maxVentana),
    );

    const sesionId = `ses-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const primerTurno: Turno = {
      rol: 'ciudadano',
      mensaje: seleccion.caso.mensaje_inicial,
      emocion: seleccion.caso.emocion_inicial,
      timestamp: new Date().toISOString(),
    };

    this.sesionRepo.guardar({
      id: sesionId,
      cuidadorId: cuidador.id,
      casoId: seleccion.caso.id,
      turnos: [primerTurno],
      emocionActual: seleccion.caso.emocion_inicial,
      iniciadaEl: new Date().toISOString(),
      expiraEl: Date.now() + 15 * 60 * 1000,
    });

    return {
      sesionId,
      razonRecomendacion: seleccion.razon,
      perfilAdaptativo: prediccion ?? null,
      caso: {
        id: seleccion.caso.id,
        titulo: seleccion.caso.titulo,
        canal: seleccion.caso.canal,
        perfil: seleccion.caso.perfil,
        enfoque_diferencial: seleccion.caso.enfoque_diferencial,
        max_turnos: seleccion.caso.max_turnos,
      },
      primerMensaje: primerTurno,
      duracionSegundos: 180,
    };
  }
}
