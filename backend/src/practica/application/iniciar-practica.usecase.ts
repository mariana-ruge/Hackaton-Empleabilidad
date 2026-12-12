import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Turno } from '../../shared/domain/types';
import { DatosSinteticosStore } from '../../shared/infrastructure/datos-sinteticos.store';
import { SesionRepositoryPort, TOKENS } from '../domain/ports';
import { seleccionarCasoDelDia } from '../domain/selector-caso.service';

@Injectable()
export class IniciarPracticaUseCase {
  constructor(
    private readonly store: DatosSinteticosStore,
    @Inject(TOKENS.SESION_REPO) private readonly sesionRepo: SesionRepositoryPort,
  ) {}

  ejecutar(cuidadorId: string, casoIdManual?: string) {
    this.sesionRepo.limpiarExpiradas();
    const cuidador = this.store.resolverUsuario(cuidadorId);

    const historial = this.store.practicas
      .filter((p) => p.cuidadorId === cuidador.id)
      .map((p) => ({
        casoId: p.casoId,
        hacer: p.hacer,
        contener: p.contener,
        solucionar: p.solucionar,
        reaccionar: p.reaccionar,
      }));

    const seleccion = casoIdManual
      ? {
          caso: this.store.casos.find((c) => c.id === casoIdManual && c.estado === 'aprobado'),
          ejeMasDebil: 'contener' as const,
          razon: 'Caso seleccionado manualmente.',
        }
      : seleccionarCasoDelDia(cuidador.canal, historial, this.store.casos);

    if (!seleccion.caso) {
      throw new NotFoundException('No se encontró un caso aprobado disponible.');
    }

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
