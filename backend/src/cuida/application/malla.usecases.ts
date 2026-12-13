import { DatosInvalidos, NoEncontrado } from '../../shared/domain/errores';
import { Usuario } from '../../shared/domain/tipos';
import { Contenido, ModuloMalla } from '../../shared/infrastructure/contenido/contenido';
import { capacidadesDePuntajes, combinar, promedioPuntajes } from '../domain/capacidades';
import { calcularAvanceModulo, calificarModuloMalla, porcentajeDimensionRuta } from '../domain/malla';
import { PgCuidaRepositorio } from '../infrastructure/pg-cuida.repositorio';

interface EstadoEvaluacion {
  mejor: number | null;
  aprobado: boolean;
  intentos: number;
  fechaInsignia: Date | null;
}

/**
 * Etapa 2 · Aprendizaje por modalidad y dimensión + Malla Curricular completa.
 * Articula sesiones sincrónicas en vivo y módulos asincrónicos con microlecciones y evaluación formativa.
 */
export class MallaAprendizaje {
  constructor(
    private readonly repo: PgCuidaRepositorio,
    private readonly contenido: Contenido,
  ) {}

  private async leerEstado(cuidadorId: number) {
    const eventos = await this.repo.eventos(
      cuidadorId,
      ['inscripcion_sesion', 'microleccion_malla', 'modulo_malla', 'capsula'],
      400,
    );

    // Inscripciones sincrónicas: el evento más reciente por sesion_id define si está activa o cancelada.
    const inscripciones = new Map<string, { inscrito: boolean; fecha: Date }>();
    const microleccionesPorModulo = new Map<string, Set<string>>();
    const evaluaciones = new Map<string, EstadoEvaluacion>();
    const capsulasPrevias = new Set<string>();

    for (const e of eventos) {
      if (e.tipo === 'inscripcion_sesion') {
        const sid = String(e.datos.sesion_id ?? '');
        if (sid && !inscripciones.has(sid)) {
          inscripciones.set(sid, { inscrito: e.datos.inscrito !== false, fecha: e.fecha });
        }
      } else if (e.tipo === 'microleccion_malla') {
        const mid = String(e.datos.modulo_id ?? '');
        const uid = String(e.datos.microleccion_id ?? '');
        if (mid && uid) {
          if (!microleccionesPorModulo.has(mid)) microleccionesPorModulo.set(mid, new Set());
          microleccionesPorModulo.get(mid)!.add(uid);
        }
      } else if (e.tipo === 'modulo_malla') {
        const mid = String(e.datos.modulo_id ?? '');
        if (!mid) continue;
        const previo = evaluaciones.get(mid) ?? { mejor: null, aprobado: false, intentos: 0, fechaInsignia: null };
        const pct = Number(e.datos.porcentaje ?? 0);
        const aprobado = e.datos.aprobado === true;
        evaluaciones.set(mid, {
          mejor: previo.mejor === null ? pct : Math.max(previo.mejor, pct),
          aprobado: previo.aprobado || aprobado,
          intentos: previo.intentos + 1,
          fechaInsignia: aprobado ? e.fecha : previo.fechaInsignia,
        });
      } else if (e.tipo === 'capsula') {
        const cid = String(e.datos.capsula_id ?? '');
        if (cid) capsulasPrevias.add(cid);
      }
    }

    return { inscripciones, microleccionesPorModulo, evaluaciones, capsulasPrevias };
  }

  private resumenModulo(
    m: ModuloMalla,
    estado: Awaited<ReturnType<MallaAprendizaje['leerEstado']>>,
  ) {
    const hechasSet = estado.microleccionesPorModulo.get(m.id) ?? new Set<string>();
    const microValidas = m.microlecciones.filter((u) => hechasSet.has(u.id)).length;
    const ev = estado.evaluaciones.get(m.id);
    const progreso = calcularAvanceModulo({
      microleccionesCompletadas: microValidas,
      totalMicrolecciones: m.microlecciones.length,
      aprobado: ev?.aprobado ?? false,
      intentos: ev?.intentos ?? 0,
    });

    return {
      id: m.id,
      numero: m.numero,
      dimension: m.dimension,
      titulo: m.titulo,
      tituloCorto: m.tituloCorto,
      formato: m.formato,
      minutos: m.minutos,
      insignia: m.insignia,
      proposito: m.proposito,
      microexperiencia: m.microexperiencia,
      evaluacionSugerida: m.evaluacionSugerida,
      gamificacion: m.gamificacion,
      duracionOrientativa: m.duracionOrientativa,
      fuente: m.fuente,
      validacionRequerida: m.validacionRequerida,
      ...progreso,
      aprobado: ev?.aprobado ?? false,
      mejorPuntaje: ev?.mejor ?? null,
      intentos: ev?.intentos ?? 0,
      preguntasTotal: m.preguntas.length,
    };
  }

  /** Vista completa 4B (Modalidades por dimensión) + matriz curricular oficial. */
  async obtener(usuario: Usuario) {
    const [estado, diagnosticos, practicas] = await Promise.all([
      this.leerEstado(usuario.id),
      this.repo.diagnosticos(usuario.id),
      this.repo.practicas(usuario.id),
    ]);

    const ultimoDx = diagnosticos.at(-1)?.capacidades ?? null;
    const promRecientes = promedioPuntajes(practicas.slice(0, 5).map((p) => p.puntajes));
    const capacidadesActuales = combinar(ultimoDx, promRecientes ? capacidadesDePuntajes(promRecientes) : null);

    const malla = this.contenido.malla;
    const sesiones = malla.sesionesSincronicas.map((s) => {
      const ins = estado.inscripciones.get(s.id);
      return {
        ...s,
        inscrito: ins?.inscrito ?? false,
        fechaInscripcion: ins?.inscrito ? ins.fecha : null,
      };
    });
    const modulos = malla.modulos.map((m) => this.resumenModulo(m, estado));

    const columnas = malla.dimensiones.map((dim) => {
      const sincronicas = sesiones.filter((s) => s.dimension === dim.id);
      const asincronicas = modulos.filter((m) => m.dimension === dim.id);
      const porcentaje = porcentajeDimensionRuta({
        capacidadActual: capacidadesActuales ? capacidadesActuales[dim.id] : null,
        avancesModulos: asincronicas.map((m) => m.avance),
        sesionesInscritas: sincronicas.filter((s) => s.inscrito).length,
        totalSesiones: sincronicas.length,
      });
      return {
        ...dim,
        porcentaje,
        sincronicas,
        asincronicas,
      };
    });

    return {
      titulo: malla.titulo,
      proposito: malla.proposito,
      notaAlcance: malla.notaAlcance,
      conteos: {
        todas: sesiones.length + modulos.length,
        sincronicas: sesiones.length,
        asincronicas: modulos.length,
        insigniasGanadas: modulos.filter((m) => m.aprobado).length,
        sesionesInscritas: sesiones.filter((s) => s.inscrito).length,
      },
      columnas,
      sistemaGamificacion: malla.sistemaGamificacion,
      referenciasOficiales: malla.referenciasOficiales,
    };
  }

  /** Detalle completo de un módulo de la malla con sus microlecciones, reto práctico y preguntas. */
  async detalleModulo(usuario: Usuario, moduloId: string) {
    const m = this.buscarModulo(moduloId);
    const estado = await this.leerEstado(usuario.id);
    const resumen = this.resumenModulo(m, estado);
    const hechasSet = estado.microleccionesPorModulo.get(m.id) ?? new Set<string>();
    const sesionesRelacionadas = this.contenido.malla.sesionesSincronicas
      .filter((s) => s.moduloRelacionadoId === m.id)
      .map((s) => ({
        ...s,
        inscrito: estado.inscripciones.get(s.id)?.inscrito ?? false,
      }));

    return {
      ...resumen,
      microlecciones: m.microlecciones.map((u) => ({
        ...u,
        completada: hechasSet.has(u.id),
      })),
      preguntas: m.preguntas.map((p) => ({
        pregunta: p.pregunta,
        opciones: p.opciones,
      })),
      sesionesRelacionadas,
    };
  }

  /** Inscribe o cancela el cupo del servidor en una sesión sincrónica en vivo. */
  async inscribirSesion(usuario: Usuario, sesionId: string, cancelar = false) {
    const sesion = this.contenido.malla.sesionesSincronicas.find((s) => s.id === sesionId);
    if (!sesion) throw new NoEncontrado('Sesión sincrónica no encontrada.');
    const inscrito = !cancelar;
    await this.repo.registrarEvento(usuario.id, 'inscripcion_sesion', {
      sesion_id: sesion.id,
      titulo: sesion.titulo,
      dimension: sesion.dimension,
      inscrito,
    });
    return {
      sesionId: sesion.id,
      titulo: sesion.titulo,
      horario: sesion.horario,
      espacio: sesion.espacio,
      inscrito,
    };
  }

  /** Marca una microlección del módulo como estudiada y devuelve el avance actualizado. */
  async completarMicroleccion(usuario: Usuario, moduloId: string, microleccionId: string) {
    const m = this.buscarModulo(moduloId);
    const unidad = m.microlecciones.find((u) => u.id === microleccionId);
    if (!unidad) throw new NoEncontrado('Microlección no encontrada en este módulo.');

    await this.repo.registrarEvento(usuario.id, 'microleccion_malla', {
      modulo_id: m.id,
      microleccion_id: unidad.id,
      titulo: unidad.titulo,
    });

    const estado = await this.leerEstado(usuario.id);
    const resumen = this.resumenModulo(m, estado);
    return {
      moduloId: m.id,
      microleccionId: unidad.id,
      completada: true,
      avance: resumen.avance,
      estadoDominio: resumen.estadoDominio,
      microleccionesCompletadas: resumen.microleccionesCompletadas,
      totalMicrolecciones: resumen.totalMicrolecciones,
    };
  }

  /** Evalúa las respuestas del módulo curricular, registra el resultado y desbloquea su insignia (>= 80 %). */
  async evaluarModulo(usuario: Usuario, moduloId: string, respuestas: Array<number | null>) {
    const m = this.buscarModulo(moduloId);
    if (respuestas.length !== m.preguntas.length) {
      throw new DatosInvalidos(`La evaluación del módulo tiene ${m.preguntas.length} preguntas.`);
    }
    const estadoPrevio = await this.leerEstado(usuario.id);
    const yaTeniaInsignia = estadoPrevio.evaluaciones.get(m.id)?.aprobado ?? false;

    const calificacion = calificarModuloMalla(m, respuestas);
    await this.repo.registrarEvento(usuario.id, 'modulo_malla', {
      modulo_id: m.id,
      titulo: m.titulo,
      insignia: m.insignia,
      aciertos: calificacion.aciertos,
      total: calificacion.total,
      porcentaje: calificacion.porcentaje,
      aprobado: calificacion.aprobado,
    });

    const estadoNuevo = await this.leerEstado(usuario.id);
    const resumen = this.resumenModulo(m, estadoNuevo);

    return {
      ...calificacion,
      moduloId: m.id,
      titulo: m.titulo,
      insignia: m.insignia,
      insigniaNueva: calificacion.aprobado && !yaTeniaInsignia,
      avance: resumen.avance,
      estadoDominio: resumen.estadoDominio,
    };
  }

  private buscarModulo(id: string): ModuloMalla {
    const m = this.contenido.malla.modulos.find((x) => x.id === id);
    if (!m) throw new NoEncontrado('Módulo de la malla curricular no encontrado.');
    return m;
  }
}
