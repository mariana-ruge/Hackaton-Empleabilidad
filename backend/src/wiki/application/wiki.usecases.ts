import { FiltroPiiPort } from '../../practica/domain/ports/out';
import { NoEncontrado, SinPermiso } from '../../shared/domain/errores';
import { Usuario } from '../../shared/domain/tipos';
import { ConsejeroPort, extraerEnlacesInstituciones, InstitucionDirectorio, validarConsejo } from '../domain/consejo';
import { AsistentePort, SIN_COBERTURA, validarRespuesta, WikiDoc, WikiRepositorio } from '../domain/wiki';

export class ConsultarWiki {
  constructor(private readonly repo: WikiRepositorio) {}

  listar(usuario: Usuario, incluirBorradores: boolean) {
    return this.repo.listar(incluirBorradores && usuario.rol !== 'cuidador');
  }

  async ver(usuario: Usuario, id: string) {
    const doc = await this.repo.porId(id);
    if (!doc || (doc.estado !== 'aprobado' && usuario.rol === 'cuidador')) throw new NoEncontrado('Documento no encontrado.');
    return doc;
  }
}

export class PreguntarAsistente {
  constructor(
    private readonly repo: WikiRepositorio,
    private readonly asistente: AsistentePort,
    private readonly filtroPii: FiltroPiiPort,
  ) {}

  async ejecutar(usuario: Usuario, pregunta: string) {
    const limpia = this.filtroPii.filtrar(pregunta).texto;
    const docs = await this.repo.buscarAprobados(limpia, 3);
    const respuesta = docs.length
      ? validarRespuesta(await this.asistente.responder(limpia, docs), docs)
      : { respuesta: SIN_COBERTURA, fuentes: [], sin_cobertura: true };
    // Se registra el uso (Indicador 4) sin guardar el texto de la pregunta.
    await this.repo.registrarConsulta(usuario.id, respuesta.fuentes, !respuesta.sin_cobertura);
    return {
      ...respuesta,
      fuentes: respuesta.fuentes.map((id) => {
        const d = docs.find((x) => x.id === id)!;
        return { doc_id: d.id, titulo: d.titulo, fuente: d.fuente };
      }),
      proveedor: this.asistente.nombre,
    };
  }
}

/** Consejo para un caso difícil real. No guarda el texto del caso, solo que se pidió consejo. */
export class PedirConsejo {
  constructor(
    private readonly repo: WikiRepositorio,
    private readonly consejero: ConsejeroPort,
    private readonly filtroPii: FiltroPiiPort,
    /** Directorio de instituciones: se consulta en cada llamada porque se carga de la base al arrancar. */
    private readonly directorio: () => InstitucionDirectorio[] = () => [],
  ) {}

  async ejecutar(usuario: Usuario, caso: string) {
    const { texto: limpio, hallazgos } = this.filtroPii.filtrar(caso);
    const docs = await this.repo.buscarAprobados(limpio, 6);
    const consejo = validarConsejo(await this.consejero.aconsejar(limpio, docs), docs);
    await this.repo.registrarConsejo(usuario.id, consejo.fuentes);
    const textoCompleto = [limpio, consejo.resumen, consejo.hacer, consejo.contener, consejo.solucionar, consejo.reaccionar].join(' ');
    return {
      ...consejo,
      enlaces: extraerEnlacesInstituciones(textoCompleto, this.directorio()),
      fuentes: consejo.fuentes.map((id) => {
        const d = docs.find((x) => x.id === id)!;
        return { doc_id: d.id, titulo: d.titulo, fuente: d.fuente };
      }),
      datos_ocultados: hallazgos.length > 0,
      proveedor: this.consejero.nombre,
    };
  }
}

/** Las entidades administran su contenido: crean borradores; la Dirección de Calidad aprueba. */
export class GestionarWiki {
  constructor(private readonly repo: WikiRepositorio) {}

  async crear(usuario: Usuario, doc: Omit<WikiDoc, 'estado' | 'revisado_el'>) {
    if (usuario.rol === 'cuidador') throw new SinPermiso();
    await this.repo.crearBorrador(doc, usuario.entidadId);
    return { id: doc.id, estado: 'borrador' };
  }

  async aprobar(usuario: Usuario, id: string) {
    if (usuario.rol !== 'direccion_calidad') throw new SinPermiso('Solo la Dirección de Calidad aprueba contenido.');
    if (!(await this.repo.aprobar(id))) throw new NoEncontrado('Documento no encontrado.');
    return { id, estado: 'aprobado' };
  }
}
