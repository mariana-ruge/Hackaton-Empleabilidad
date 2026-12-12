import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Turno } from '../../shared/domain/types';
import { DatosSinteticosStore } from '../../shared/infrastructure/datos-sinteticos.store';
import { PiiFilterPort, ProveedorIAPort, SesionRepositoryPort, TOKENS } from '../domain/ports';

@Injectable()
export class EnviarMensajeUseCase {
  private readonly logger = new Logger(EnviarMensajeUseCase.name);

  constructor(
    private readonly store: DatosSinteticosStore,
    @Inject(TOKENS.SESION_REPO) private readonly sesionRepo: SesionRepositoryPort,
    @Inject(TOKENS.PII_FILTER) private readonly piiFilter: PiiFilterPort,
    @Inject(TOKENS.PROVEEDOR_IA) private readonly proveedorIA: ProveedorIAPort,
    @Inject(TOKENS.PROVEEDOR_RESPALDO) private readonly respaldo: ProveedorIAPort,
  ) {}

  async ejecutar(sesionId: string, mensajeCrudo: string) {
    const sesion = this.sesionRepo.obtener(sesionId);
    if (!sesion) {
      throw new NotFoundException('La sesión no existe, ya fue cerrada o expiró.');
    }
    if (!mensajeCrudo || !mensajeCrudo.trim()) {
      throw new BadRequestException('El mensaje del servidor no puede estar vacío.');
    }

    const caso = this.store.casos.find((c) => c.id === sesion.casoId)!;
    const { textoLimpio, hallazgos } = this.piiFilter.filtrar(mensajeCrudo);
    const turnoServidor: Turno = {
      rol: 'servidor',
      mensaje: textoLimpio,
      timestamp: new Date().toISOString(),
    };

    const turnosConEntrada = [...sesion.turnos, turnoServidor];
    let respuesta;
    try {
      respuesta = await this.proveedorIA.ciudadano(caso, turnosConEntrada, sesion.emocionActual);
    } catch (err) {
      this.logger.warn(`Fallback en ciudadano(): ${(err as Error).message}`);
      respuesta = await this.respaldo.ciudadano(caso, turnosConEntrada, sesion.emocionActual);
    }

    const turnoCiudadano: Turno = {
      rol: 'ciudadano',
      mensaje: respuesta.mensaje,
      emocion: respuesta.emocion,
      timestamp: new Date().toISOString(),
    };

    sesion.turnos.push(turnoServidor, turnoCiudadano);
    sesion.emocionActual = respuesta.emocion;
    this.sesionRepo.guardar(sesion);

    return {
      sesionId,
      ciudadano: respuesta,
      piiRedactado: hallazgos,
      turnosUsados: sesion.turnos.filter((t) => t.rol === 'servidor').length,
      maxTurnos: caso.max_turnos,
    };
  }
}
