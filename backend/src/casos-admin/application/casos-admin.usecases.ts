import { Conversacion } from '../../practica/domain/entities/conversacion';
import { CiudadanoIAPort, EvaluadorIAPort } from '../../practica/domain/ports/out';
import { analizarLenguajeClaro, aplicarTopesLenguajeClaro } from '../../practica/domain/services/lenguaje-claro';
import { NoEncontrado, ReglaNegocio, SinPermiso } from '../../shared/domain/errores';
import { FichaCaso, FichaCasoSchema, TranscripcionPrueba, TranscripcionPruebaSchema } from '../../shared/domain/ficha-caso';
import { acotarPuntajes, totalPuntajes, Usuario } from '../../shared/domain/tipos';
import { CasosAdminRepositorio, juzgarPrueba, ResultadoPrueba, ResultadoTranscripcion } from '../domain/prueba-caso';

export class GestionarCasos {
  constructor(
    private readonly repo: CasosAdminRepositorio,
    private readonly ciudadano: CiudadanoIAPort,
    private readonly evaluador: EvaluadorIAPort,
  ) {}

  listar() {
    return this.repo.listar();
  }

  async crear(usuario: Usuario, ficha: FichaCaso, prueba: TranscripcionPrueba) {
    if (await this.repo.obtener(ficha.id)) throw new ReglaNegocio('Ya existe un caso con ese id.');
    await this.repo.crearBorrador(ficha.id, ficha, prueba, usuario.entidadId);
    return { id: ficha.id, estado: 'borrador', prueba: await this.probarFicha(ficha, prueba) };
  }

  async probar(id: string): Promise<ResultadoPrueba> {
    const { ficha, prueba } = await this.cargar(id);
    return this.probarFicha(ficha, prueba);
  }

  /** Solo la Dirección aprueba, y solo si el caso pasa la prueba buena vs mala. */
  async aprobar(usuario: Usuario, id: string) {
    if (usuario.rol !== 'direccion_calidad') throw new SinPermiso('Solo la Dirección de Calidad aprueba casos.');
    const resultado = await this.probar(id);
    if (!resultado.aprueba) throw new ReglaNegocio(resultado.motivo, resultado);
    await this.repo.aprobar(id);
    return { id, estado: 'aprobado', prueba: resultado };
  }

  private async cargar(id: string) {
    const fila = await this.repo.obtener(id);
    if (!fila) throw new NoEncontrado('Caso no encontrado.');
    if (!fila.prueba) throw new ReglaNegocio('El caso no tiene transcripciones buena/mala.');
    return { ficha: FichaCasoSchema.parse(fila.ficha), prueba: TranscripcionPruebaSchema.parse(fila.prueba) };
  }

  private async probarFicha(ficha: FichaCaso, prueba: TranscripcionPrueba): Promise<ResultadoPrueba> {
    const [buena, mala] = await Promise.all([this.simular(ficha, prueba.buena), this.simular(ficha, prueba.mala)]);
    return juzgarPrueba(buena, mala);
  }

  /** Reproduce la conversación con el ciudadano simulado y la evalúa como una práctica real. */
  private async simular(ficha: FichaCaso, mensajes: string[]): Promise<ResultadoTranscripcion> {
    const conv = new Conversacion('prueba', 0, ficha, 0, 180_000);
    conv.agregar('ciudadano', ficha.mensaje_inicial, 0, ficha.emocion_inicial);
    for (const m of mensajes) {
      conv.agregar('servidor', m, 0);
      const r = await this.ciudadano.responder(conv);
      conv.emocion = r.emocion;
      conv.agregar('ciudadano', r.mensaje, 0, r.emocion);
      if (r.termino) break;
    }
    const ev = await this.evaluador.evaluar(ficha, conv.turnos);
    const puntajes = aplicarTopesLenguajeClaro(acotarPuntajes(ev.puntajes), analizarLenguajeClaro(conv.textosServidor()));
    return { puntajes, total: totalPuntajes(puntajes), emocionFinal: conv.emocion };
  }
}
