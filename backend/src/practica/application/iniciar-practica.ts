import { randomUUID } from 'crypto';
import { NoEncontrado, ReglaNegocio } from '../../shared/domain/errores';
import { vistaPublicaCaso } from '../../shared/domain/ficha-caso';
import { Usuario } from '../../shared/domain/tipos';
import { Conversacion } from '../domain/entities/conversacion';
import { IniciarPracticaUseCase, PracticaIniciada } from '../domain/ports/in';
import { CasoRepositorio, ConversacionStore, PracticaRepositorio } from '../domain/ports/out';
import { SeleccionCaso, seleccionarCaso } from '../domain/services/seleccion-caso';

export class IniciarPractica implements IniciarPracticaUseCase {
  constructor(
    private readonly casos: CasoRepositorio,
    private readonly practicas: PracticaRepositorio,
    private readonly conversaciones: ConversacionStore,
    private readonly cfg: { duracionSeg: number; ventana: number; excluir: number },
    private readonly ahora: () => number = Date.now,
    private readonly nuevoId: () => string = randomUUID,
  ) {}

  async ejecutar(usuario: Usuario, casoId?: string): Promise<PracticaIniciada> {
    if (!usuario.consentimiento) {
      throw new ReglaNegocio('Antes de practicar debes aceptar el consentimiento de tratamiento de datos.');
    }
    const aprobados = await this.casos.aprobados();
    let seleccion: SeleccionCaso;
    if (casoId) {
      const caso = aprobados.find((c) => c.id === casoId);
      if (!caso) throw new NoEncontrado('El caso no existe o no está aprobado.');
      seleccion = { caso, ejeObjetivo: null, razon: 'Elegiste este caso.' };
    } else {
      const historial = await this.practicas.historial(usuario.id, 20);
      seleccion = seleccionarCaso(aprobados, historial, usuario.canal, this.cfg);
    }

    const ahora = this.ahora();
    const conv = new Conversacion(this.nuevoId(), usuario.id, seleccion.caso, ahora, this.cfg.duracionSeg * 1000);
    conv.agregar('ciudadano', seleccion.caso.mensaje_inicial, ahora, seleccion.caso.emocion_inicial);
    this.conversaciones.guardar(conv);

    return {
      practicaId: conv.id,
      caso: vistaPublicaCaso(seleccion.caso),
      razon: seleccion.razon,
      ejeObjetivo: seleccion.ejeObjetivo,
      mensaje: seleccion.caso.mensaje_inicial,
      emocion: conv.emocion,
      duracionSeg: this.cfg.duracionSeg,
      maxTurnos: seleccion.caso.max_turnos,
    };
  }
}
