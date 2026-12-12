import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { DatosSinteticosStore } from '../../shared/infrastructure/datos-sinteticos.store';
import { analizarLenguajeClaro } from '../domain/lenguaje-claro.service';
import { ProveedorIAPort, SesionRepositoryPort, TOKENS } from '../domain/ports';

@Injectable()
export class CerrarPracticaUseCase {
  private readonly logger = new Logger(CerrarPracticaUseCase.name);

  constructor(
    private readonly store: DatosSinteticosStore,
    @Inject(TOKENS.SESION_REPO) private readonly sesionRepo: SesionRepositoryPort,
    @Inject(TOKENS.PROVEEDOR_IA) private readonly proveedorIA: ProveedorIAPort,
    @Inject(TOKENS.PROVEEDOR_RESPALDO) private readonly respaldo: ProveedorIAPort,
  ) {}

  async ejecutar(sesionId: string) {
    const sesion = this.sesionRepo.obtener(sesionId);
    if (!sesion) {
      throw new NotFoundException('La sesión no existe o ya fue cerrada y borrada.');
    }

    const caso = this.store.casos.find((c) => c.id === sesion.casoId)!;
    const mensajesServidor = sesion.turnos.filter((t) => t.rol === 'servidor').map((t) => t.mensaje);
    const metricasCodigo = analizarLenguajeClaro(mensajesServidor);

    let evaluacion;
    try {
      evaluacion = await this.proveedorIA.evaluar(
        caso,
        sesion.turnos,
        this.store.rubricaTexto,
        metricasCodigo,
      );
    } catch (err) {
      this.logger.warn(`Fallback en evaluar(): ${(err as Error).message}`);
      evaluacion = await this.respaldo.evaluar(
        caso,
        sesion.turnos,
        this.store.rubricaTexto,
        metricasCodigo,
      );
    }

    const practicaGuardada = this.store.registrarResultadoPractica(
      sesion.cuidadorId,
      caso,
      sesion.emocionActual,
      evaluacion,
    );

    // Ley 1581: borrar la conversación inmediatamente al cerrar
    const borrada = this.sesionRepo.eliminar(sesionId);

    return {
      practicaId: practicaGuardada.id,
      conversacionBorrada: borrada,
      evaluacion,
    };
  }
}
