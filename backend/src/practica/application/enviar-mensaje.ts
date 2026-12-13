import { DatosInvalidos, NoEncontrado, ReglaNegocio, SinPermiso } from '../../shared/domain/errores';
import { acotar, Usuario } from '../../shared/domain/tipos';
import { EnviarMensajeUseCase, TurnoRespondido } from '../domain/ports/in';
import { CiudadanoIAPort, ConversacionStore, FiltroPiiPort, RespuestaCiudadano } from '../domain/ports/out';
import { detectarManipulacion, RESPUESTA_A_MANIPULACION } from '../domain/services/manipulacion';

const MAX_CARACTERES = 600;
const MAX_CAMBIO_EMOCION = 3;

export class EnviarMensaje implements EnviarMensajeUseCase {
  constructor(
    private readonly conversaciones: ConversacionStore,
    private readonly ciudadano: CiudadanoIAPort,
    private readonly filtroPii: FiltroPiiPort,
    private readonly ahora: () => number = Date.now,
  ) {}

  async ejecutar(usuario: Usuario, practicaId: string, texto: string): Promise<TurnoRespondido> {
    const conv = this.conversaciones.obtener(practicaId);
    if (!conv) throw new NoEncontrado('La práctica no existe o ya se cerró.');
    if (conv.cuidadorId !== usuario.id) throw new SinPermiso();
    if (conv.terminada) throw new ReglaNegocio('La práctica ya terminó. Ciérrala para ver tu resultado.');

    const ahora = this.ahora();
    const base = { segundosRestantes: conv.segundosRestantes(ahora), datosPersonalesFiltrados: [] as string[] };
    if (conv.vencida(ahora)) {
      conv.terminar('tiempo_agotado');
      return { ...base, mensaje: null, emocion: conv.emocion, termino: true, motivo: 'tiempo_agotado', turnosRestantes: 0 };
    }

    const limpio = texto.trim().slice(0, MAX_CARACTERES);
    if (!limpio) throw new DatosInvalidos('Escribe un mensaje.');
    // Filtro de datos personales ANTES de que el texto llegue a la IA (Ley 1581).
    const filtrado = this.filtroPii.filtrar(limpio);
    conv.datosPersonalesFiltrados += filtrado.hallazgos.length;
    conv.agregar('servidor', filtrado.texto, ahora);

    let respuesta: RespuestaCiudadano;
    if (detectarManipulacion(filtrado.texto)) {
      respuesta = { mensaje: RESPUESTA_A_MANIPULACION, emocion: conv.emocion + 2, hechosRevelados: [], termino: false };
    } else {
      respuesta = await this.ciudadano.responder(conv);
    }

    // La emoción cambia de forma gradual aunque la IA proponga un salto mayor.
    const emocion = acotar(
      Math.max(conv.emocion - MAX_CAMBIO_EMOCION, Math.min(conv.emocion + MAX_CAMBIO_EMOCION, respuesta.emocion)),
      0,
      10,
    );
    conv.emocion = emocion;
    conv.agregar('ciudadano', respuesta.mensaje, ahora, emocion);

    if (emocion >= 10) conv.terminar('perdio_paciencia');
    else if (respuesta.termino) conv.terminar(respuesta.motivo ?? 'resuelto');
    else if (conv.turnosServidor() >= conv.ficha.max_turnos) conv.terminar('turnos_agotados');

    return {
      mensaje: respuesta.mensaje,
      emocion,
      termino: conv.terminada,
      motivo: conv.motivo ?? null,
      segundosRestantes: conv.segundosRestantes(ahora),
      turnosRestantes: Math.max(0, conv.ficha.max_turnos - conv.turnosServidor()),
      datosPersonalesFiltrados: filtrado.hallazgos,
    };
  }
}
