import { NoEncontrado, ReglaNegocio } from '../../shared/domain/errores';
import { Usuario } from '../../shared/domain/tipos';
import { esCorrecta, Pregunta, RecordacionRepositorio, vistaPregunta } from '../domain/recordacion';

export class ObtenerRecordacionPendiente {
  constructor(
    private readonly repo: RecordacionRepositorio,
    private readonly preguntas: Pregunta[],
    private readonly dias: number,
  ) {}

  /** Una pregunta a la vez, solo si ya pasaron 90 días desde una sesión del programa. */
  async ejecutar(usuario: Usuario) {
    const sesion = await this.repo.sesionCumplida(usuario.id, this.dias);
    if (!sesion) return null;
    const respondidas = new Set(await this.repo.respondidas(usuario.id));
    const siguiente = this.preguntas.find((p) => !respondidas.has(p.id));
    return siguiente ? { ...vistaPregunta(siguiente), desdeSesion: sesion } : null;
  }
}

export class ResponderRecordacion {
  constructor(
    private readonly repo: RecordacionRepositorio,
    private readonly preguntas: Pregunta[],
  ) {}

  async ejecutar(usuario: Usuario, preguntaId: string, respuesta: string) {
    const p = this.preguntas.find((x) => x.id === preguntaId);
    if (!p) throw new NoEncontrado('La pregunta no existe.');
    if (!p.opciones.includes(respuesta)) throw new ReglaNegocio('La respuesta no es una de las opciones.');
    if ((await this.repo.respondidas(usuario.id)).includes(p.id)) throw new ReglaNegocio('Ya respondiste esta pregunta.');
    const correcta = esCorrecta(p, respuesta);
    await this.repo.guardar(usuario.id, p.id, correcta, p.tema);
    return { correcta, opcionCorrecta: p.opcionCorrecta, fuente: p.fuente };
  }
}
