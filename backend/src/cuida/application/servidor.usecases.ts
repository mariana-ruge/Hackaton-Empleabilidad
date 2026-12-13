import { DatosInvalidos, NoEncontrado, SinPermiso } from '../../shared/domain/errores';
import { totalPuntajes, Usuario } from '../../shared/domain/tipos';
import { Contenido } from '../../shared/infrastructure/contenido/contenido';
import { rachaSemanal } from '../../trayectoria/domain/trayectoria';
import {
  Capacidades,
  capacidadesDePuntajes,
  combinar,
  dimensionMasBaja,
  habilidades,
  horasEstimadas,
  insignias,
  NOMBRE_DIMENSION,
  nivelCapacidad,
  promedioGlobal,
  promedioPuntajes,
  puntuarDiagnostico,
  rutaAprendizaje,
} from '../domain/capacidades';
import { calificarCurso } from '../domain/cursos';
import { PgCuidaRepositorio } from '../infrastructure/pg-cuida.repositorio';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
const DIA_MS = 86_400_000;
const PRACTICAS_RECIENTES = 5;

const diaClave = (d: Date) => d.toISOString().slice(0, 10);
const mesClave = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

function diasRachaSemana(fechas: Date[], ahora: Date) {
  const hoyUtc = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate()));
  const offsetLunes = (hoyUtc.getUTCDay() + 6) % 7;
  const inicioSemana = new Date(hoyUtc.getTime() - offsetLunes * DIA_MS);
  const clavesActivas = new Set(fechas.map((f) => diaClave(f)));

  return DIAS_SEMANA.map((dia, idx) => {
    const fecha = new Date(inicioSemana.getTime() + idx * DIA_MS);
    const clave = diaClave(fecha);
    return {
      dia,
      fecha: clave,
      activo: clavesActivas.has(clave),
      esHoy: idx === offsetLunes,
    };
  });
}

/** Quién puede ver el resumen individual de un servidor: él mismo, su líder (si consintió) o la Dirección. */
export function puedeVerServidor(u: Usuario, objetivo: { id: number; entidadId: number; consentimiento: boolean; rol: string }) {
  if (u.id === objetivo.id) return true;
  if (objetivo.rol !== 'cuidador' || !objetivo.consentimiento) return false;
  if (u.rol === 'direccion_calidad') return true;
  return u.rol === 'lider_entidad' && u.entidadId === objetivo.entidadId;
}

export class ResumenServidor {
  constructor(
    private readonly repo: PgCuidaRepositorio,
    private readonly contenido: Contenido,
  ) {}

  async ejecutar(usuario: Usuario, cuidadorId: number, ahora = new Date()) {
    const perfil = await this.repo.perfil(cuidadorId);
    if (!perfil) throw new NoEncontrado('Servidor no encontrado.');
    if (!puedeVerServidor(usuario, perfil)) throw new SinPermiso('No puedes ver el progreso de este servidor.');

    const [diagnosticos, practicas, actividad, certificaciones, asignaciones] = await Promise.all([
      this.repo.diagnosticos(cuidadorId),
      this.repo.practicas(cuidadorId),
      this.repo.eventos(cuidadorId, ['reto', 'capsula', 'curso', 'modulo_malla', 'microleccion_malla', 'inscripcion_sesion', 'sesion_programa', 'certificacion', 'nivel', 'diagnostico', 'practica']),
      this.repo.certificaciones(cuidadorId),
      this.repo.asignaciones({ cuidadorId }),
    ]);
    const casos = new Map(this.contenido.casos().map((c) => [c.id, c]));
    const capsulas = new Map(this.contenido.capsulas.map((c) => [c.id, c]));
    const retosBanco = new Map(this.contenido.retos.map((r) => [r.id, r]));

    // Capacidades: inicial = primer diagnóstico; actual = último diagnóstico + prácticas recientes.
    const inicial = diagnosticos[0]?.capacidades ?? null;
    const ultimoDx = diagnosticos.at(-1)?.capacidades ?? null;
    const promRecientes = promedioPuntajes(practicas.slice(0, PRACTICAS_RECIENTES).map((p) => p.puntajes));
    const actual = combinar(ultimoDx, promRecientes ? capacidadesDePuntajes(promRecientes) : null);
    const global = actual ? promedioGlobal(actual) : null;

    // Evolución mensual (últimos 4 meses) a partir de las prácticas de cada mes.
    const evolucion = [3, 2, 1, 0].map((atras) => {
      const d = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth() - atras, 1));
      const delMes = practicas.filter((p) => mesClave(p.fecha) === mesClave(d)).map((p) => p.puntajes);
      const prom = promedioPuntajes(delMes);
      return { mes: mesClave(d), etiqueta: MESES[d.getUTCMonth()], global: prom ? promedioGlobal(capacidadesDePuntajes(prom)) : null, practicas: delMes.length };
    });

    const retos = actividad.filter((e) => e.tipo === 'reto');
    const capsulasHechas = new Set(actividad.filter((e) => e.tipo === 'capsula').map((e) => String(e.datos.capsula_id)));
    const sesiones = actividad.filter((e) => e.tipo === 'sesion_programa');
    const anio = ahora.getUTCFullYear();
    const hace30 = ahora.getTime() - 30 * DIA_MS;
    const sesionesAnio = sesiones.filter((e) => e.fecha.getUTCFullYear() === anio).length;
    const certificadoAnio = certificaciones.some((c) => c.anio === anio);

    const ruta = rutaAprendizaje({
      tieneDiagnostico: diagnosticos.length > 0,
      capsulasCompletadas: [...capsulasHechas].filter((id) => capsulas.has(id)).length,
      capsulasTotal: capsulas.size,
      sesionesAnio,
      certificado: certificadoAnio,
      practicasMes: practicas.filter((p) => p.fecha.getTime() >= hace30).length,
      retosMes: retos.filter((e) => e.fecha.getTime() >= hace30).length,
    });
    const baja = actual ? dimensionMasBaja(actual) : null;

    const listaInsignias = insignias({
      practicas: practicas.map((p) => ({ ...p, enfoqueDiferencial: !!casos.get(p.casoId)?.enfoque_diferencial })),
      retosCorrectos: retos.filter((e) => e.datos.correcta).length,
      capacidades: actual,
    });
    const fechasActividad = [
      ...practicas.map((p) => p.fecha),
      ...retos.map((e) => e.fecha),
      ...actividad.filter((e) => e.tipo === 'capsula' || e.tipo === 'curso' || e.tipo === 'modulo_malla' || e.tipo === 'microleccion_malla').map((e) => e.fecha),
    ];
    const minutosCapsulas = [...capsulasHechas].reduce((s, id) => s + (capsulas.get(id)?.minutos ?? 0), 0);
    const habil = habilidades(promRecientes);

    const retoHoy = retos.find((e) => diaClave(e.fecha) === diaClave(ahora));
    const antiguedadMeses = Math.max(0, Math.floor((ahora.getTime() - new Date(perfil.fechaAlta).getTime()) / (30.44 * DIA_MS)));

    return {
      perfil: {
        id: perfil.id,
        alias: perfil.alias,
        cargo: perfil.cargo,
        canal: perfil.canal,
        entidad: perfil.entidad,
        antiguedad: { anios: Math.floor(antiguedadMeses / 12), meses: antiguedadMeses % 12 },
      },
      capacidades: {
        inicial,
        actual,
        global,
        nivel: global != null ? nivelCapacidad(global) : null,
        dimensionMasBaja: baja,
        explicacion: 'Combina tu último diagnóstico (40 %) y tus 5 prácticas más recientes (60 %).',
      },
      evolucion,
      ruta: {
        ...ruta,
        recomendacion: baja
          ? `Con base en tus últimas prácticas, prioriza ${NOMBRE_DIMENSION[baja].toLowerCase()}: practica un caso en el Simulador IA y repasa la cápsula relacionada.`
          : 'Empieza con el diagnóstico para recibir una ruta personalizada.',
      },
      habilidades: habil,
      logros: {
        insignias: listaInsignias,
        obtenidas: listaInsignias.filter((i) => i.obtenida).length,
        rachaSemanas: rachaSemanal(fechasActividad, ahora),
        rachaDiasSemana: diasRachaSemana(fechasActividad, ahora),
        retosCompletados: retos.length,
        certificaciones: certificaciones.length,
      },
      progreso: {
        horas: horasEstimadas({
          practicas: practicas.length,
          retos: retos.length,
          minutosCapsulas,
          diagnosticos: diagnosticos.length,
          sesionesPrograma: sesiones.length,
        }),
        retosCompletados: retos.length,
        promedioSimulador: practicas.length
          ? Math.round((practicas.slice(0, 10).reduce((s, p) => s + totalPuntajes(p.puntajes), 0) / Math.min(10, practicas.length) / 16) * 100)
          : null,
        practicasAnio: practicas.filter((p) => p.fecha.getUTCFullYear() === anio).length,
        sesionesAnio,
        certificadoAnio,
        /** Las 3 sesiones de formación de 90 min del año: las hechas con fecha y curso, las que faltan en null. */
        sesionesPrograma: [1, 2, 3].map((numero) => {
          const s = sesiones.filter((e) => e.fecha.getUTCFullYear() === anio).sort((a, b) => a.fecha.getTime() - b.fecha.getTime())[numero - 1];
          return { numero, fecha: s ? s.fecha : null, curso: s ? String(s.datos.curso ?? '') || null : null };
        }),
        recientes: practicas.slice(0, 6).map((p) => ({
          casoId: p.casoId,
          titulo: casos.get(p.casoId)?.titulo ?? p.casoId,
          fecha: p.fecha,
          puntuacion: Math.round((totalPuntajes(p.puntajes) / 16) * 100),
        })),
      },
      certificaciones: [
        ...certificaciones.map((c) => ({ titulo: `Cuidador de la Confianza ${c.anio}`, detalle: 'Certificación anual del programa · 3 sesiones', fecha: c.fecha, enlace: { ruta: '/logros' } })),
        ...listaInsignias.filter((i) => i.obtenida).map((i) => ({ titulo: `Insignia: ${i.nombre}`, detalle: i.descripcion, fecha: null, enlace: { ruta: '/logros', ancla: `logro-${i.id}` } })),
      ],
      lineaDeTiempo: actividad.slice(0, 12).map((e) => {
        const d = e.datos;
        switch (e.tipo) {
          case 'practica':
            return { tipo: e.tipo, fecha: e.fecha, titulo: `Simulación IA: ${casos.get(d.caso_id)?.titulo ?? d.caso_id}`, detalle: d.puntajes ? `Puntuación ${Math.round((totalPuntajes(d.puntajes) / 16) * 100)}/100` : '', enlace: { ruta: '/practicar', query: { caso: d.caso_id } } };
          case 'diagnostico': {
            const g = promedioGlobal(d as Capacidades);
            return { tipo: e.tipo, fecha: e.fecha, titulo: 'Diagnóstico de capacidades', detalle: `Nivel ${nivelCapacidad(g)} (${g} %)`, enlace: { ruta: '/diagnostico' } };
          }
          case 'reto':
            return { tipo: e.tipo, fecha: e.fecha, titulo: `Reto del día: ${retosBanco.get(d.reto_id)?.categoria ?? 'Servicio'}`, detalle: d.correcta ? 'Respuesta correcta' : 'Para repasar', enlace: { ruta: '/retos' } };
          case 'capsula':
            return { tipo: e.tipo, fecha: e.fecha, titulo: `Cápsula: ${capsulas.get(d.capsula_id)?.titulo ?? d.capsula_id}`, detalle: 'Completada', enlace: { ruta: '/retos', query: { capsula: d.capsula_id } } };
          case 'curso': {
            const curso = this.contenido.cursos.find((x) => x.id === d.curso_id);
            return { tipo: e.tipo, fecha: e.fecha, titulo: `Curso: ${curso?.nombre ?? d.curso_id}`, detalle: d.aprobado ? `Curso aprobado (${d.porcentaje} %)` : `Test ${d.porcentaje} % · Puedes repetirlo`, enlace: { ruta: `/cursos/${d.curso_id}` } };
          }
          case 'modulo_malla':
            return {
              tipo: e.tipo,
              fecha: e.fecha,
              titulo: `Malla: ${d.titulo ?? d.modulo_id}`,
              detalle: d.aprobado ? `Dominio demostrado (${d.porcentaje} %) · Insignia ${d.insignia ?? ''}`.trim() : `Evaluación ${d.porcentaje} % · Reintento disponible`,
              enlace: { ruta: `/ruta/aprendizaje/${d.modulo_id}` },
            };
          case 'microleccion_malla':
            return {
              tipo: e.tipo,
              fecha: e.fecha,
              titulo: `Microlección: ${d.titulo ?? d.microleccion_id}`,
              detalle: 'Completada en la malla curricular',
              enlace: { ruta: `/ruta/aprendizaje/${d.modulo_id}` },
            };
          case 'inscripcion_sesion':
            return {
              tipo: e.tipo,
              fecha: e.fecha,
              titulo: `Sesión en vivo: ${d.titulo ?? d.sesion_id}`,
              detalle: d.inscrito === false ? 'Cupo liberado' : 'Cupo inscrito',
              enlace: { ruta: '/ruta/aprendizaje' },
            };
          case 'certificacion':
            return { tipo: e.tipo, fecha: e.fecha, titulo: 'Certificación: Cuidador de la Confianza', detalle: 'Programa anual completado', enlace: { ruta: '/logros' } };
          case 'nivel':
            return { tipo: e.tipo, fecha: e.fecha, titulo: `Subiste a nivel ${d.nivel ?? ''}`.trim(), detalle: 'Experiencia acumulada en el simulador', enlace: { ruta: '/progreso' } };
          default:
            return { tipo: e.tipo, fecha: e.fecha, titulo: 'Sesión del programa', detalle: 'Asistencia registrada', enlace: { ruta: '/ruta' } };
        }
      }),
      asignaciones: asignaciones.filter((a) => !a.cumplida).map((a) => ({ id: a.id, tipo: a.tipo, refId: a.refId, titulo: a.titulo, fecha: a.fecha })),
      retoHoyRespondido: !!retoHoy,
    };
  }
}

export class Diagnostico {
  constructor(
    private readonly repo: PgCuidaRepositorio,
    private readonly contenido: Contenido,
  ) {}

  /** Selecciona 5 preguntas balanceadas entre las 3 dimensiones (2 técnicas, 2 socioemocionales, 1 estratégica). */
  private seleccion() {
    const todas = this.contenido.diagnostico;
    const porDim = (d: string, n: number) => todas.filter((p) => p.dimension === d).slice(0, n);
    const elegidas = [...porDim('tecnicas', 2), ...porDim('socioemocionales', 2), ...porDim('estrategicas', 1)];
    return elegidas.length ? elegidas : todas.slice(0, 5);
  }

  /** Preguntas sin el puntaje de cada opción (máximo 5). */
  preguntas() {
    return this.seleccion().map((p) => ({
      id: p.id, dimension: p.dimension, caso: p.caso, pregunta: p.pregunta, opciones: p.opciones.map((o) => o.texto),
    }));
  }

  async responder(usuario: Usuario, respuestas: Record<string, number>) {
    const seleccionadas = this.seleccion();
    const faltan = seleccionadas.filter((p) => !(p.id in respuestas));
    if (faltan.length) throw new DatosInvalidos(`Faltan ${faltan.length} respuestas del diagnóstico.`);
    const resultado = puntuarDiagnostico(seleccionadas, respuestas);
    await this.repo.registrarEvento(usuario.id, 'diagnostico', resultado);
    const global = promedioGlobal(resultado);
    return { capacidades: resultado, global, nivel: nivelCapacidad(global) };
  }
}

export class RetosDiarios {
  constructor(
    private readonly repo: PgCuidaRepositorio,
    private readonly contenido: Contenido,
  ) {}

  /** Reto del día: el mismo para cada persona durante el día, distinto entre personas. */
  retoDelDia(usuario: Usuario, ahora = new Date()) {
    const dia = Math.floor(ahora.getTime() / DIA_MS);
    const retos = this.contenido.retos;
    return retos[(dia + usuario.id) % retos.length];
  }

  async hoy(usuario: Usuario, ahora = new Date()) {
    const r = this.retoDelDia(usuario, ahora);
    const recientes = await this.repo.eventos(usuario.id, ['reto'], 20);
    const respuesta = recientes.find((e) => e.datos.reto_id === r.id && diaClave(e.fecha) === diaClave(ahora));
    return {
      id: r.id, categoria: r.categoria, nivel: r.nivel, minutos: r.minutos, pregunta: r.pregunta, opciones: r.opciones,
      respondido: respuesta
        ? { correcta: !!respuesta.datos.correcta, opcion: respuesta.datos.opcion ?? null, correctaIndice: r.correcta, explicacion: r.explicacion, fuente: r.fuente }
        : null,
    };
  }

  async responder(usuario: Usuario, retoId: string, opcion: number) {
    const r = this.contenido.retos.find((x) => x.id === retoId);
    if (!r) throw new NoEncontrado('Reto no encontrado.');
    if (opcion < 0 || opcion >= r.opciones.length) throw new DatosInvalidos('Opción inválida.');
    const correcta = opcion === r.correcta;
    await this.repo.registrarEvento(usuario.id, 'reto', { reto_id: r.id, correcta, opcion });
    return { correcta, correctaIndice: r.correcta, explicacion: r.explicacion, fuente: r.fuente };
  }
}

export class Capsulas {
  constructor(
    private readonly repo: PgCuidaRepositorio,
    private readonly contenido: Contenido,
  ) {}

  async listar(usuario: Usuario) {
    const hechas = new Set((await this.repo.eventos(usuario.id, ['capsula'])).map((e) => String(e.datos.capsula_id)));
    return this.contenido.capsulas.map((c) => ({ ...c, completada: hechas.has(c.id) }));
  }

  async completar(usuario: Usuario, id: string) {
    if (!this.contenido.capsulas.some((c) => c.id === id)) throw new NoEncontrado('Cápsula no encontrada.');
    await this.repo.registrarEvento(usuario.id, 'capsula', { capsula_id: id });
    return { id, completada: true };
  }
}

/** Cursos de formación y protocolo: cada uno otorga una insignia al aprobar su test (80 %). */
export class Cursos {
  constructor(
    private readonly repo: PgCuidaRepositorio,
    private readonly contenido: Contenido,
  ) {}

  private async intentos(cuidadorId: number) {
    const porCurso = new Map<string, { mejor: number; aprobado: boolean; fecha: Date | null; intentos: number }>();
    for (const e of await this.repo.eventos(cuidadorId, ['curso'])) {
      const id = String(e.datos.curso_id);
      const previo = porCurso.get(id) ?? { mejor: 0, aprobado: false, fecha: null, intentos: 0 };
      const pct = Number(e.datos.porcentaje ?? 0);
      const aprobado = e.datos.aprobado === true;
      porCurso.set(id, {
        mejor: Math.max(previo.mejor, pct),
        aprobado: previo.aprobado || aprobado,
        // eventos vienen del más reciente al más antiguo: la fecha que queda es la de la primera aprobación
        fecha: aprobado ? e.fecha : previo.fecha,
        intentos: previo.intentos + 1,
      });
    }
    return porCurso;
  }

  async listar(usuario: Usuario) {
    const estado = await this.intentos(usuario.id);
    return this.contenido.cursos.map((c) => {
      const s = estado.get(c.id);
      return {
        id: c.id, nombre: c.nombre, grupo: c.grupo, color: c.color, minutos: c.minutos, descripcion: c.descripcion,
        preguntas: c.preguntas.length,
        aprobado: s?.aprobado ?? false, mejor: s?.mejor ?? null, intentos: s?.intentos ?? 0, fechaInsignia: s?.fecha ?? null,
      };
    });
  }

  /** Lección y preguntas, sin la respuesta correcta. */
  async detalle(usuario: Usuario, id: string) {
    const c = this.buscar(id);
    const s = (await this.intentos(usuario.id)).get(id);
    return {
      id: c.id, nombre: c.nombre, grupo: c.grupo, color: c.color, minutos: c.minutos, descripcion: c.descripcion,
      leccion: c.leccion, fuente: c.fuente,
      preguntas: c.preguntas.map((p) => ({ pregunta: p.pregunta, opciones: p.opciones })),
      aprobado: s?.aprobado ?? false, mejor: s?.mejor ?? null, intentos: s?.intentos ?? 0,
    };
  }

  async responder(usuario: Usuario, id: string, respuestas: Array<number | null>) {
    const c = this.buscar(id);
    if (respuestas.length !== c.preguntas.length) throw new DatosInvalidos(`El test tiene ${c.preguntas.length} preguntas.`);
    const yaTenia = (await this.intentos(usuario.id)).get(id)?.aprobado ?? false;
    const r = calificarCurso(c, respuestas);
    await this.repo.registrarEvento(usuario.id, 'curso', { curso_id: id, aciertos: r.aciertos, total: r.total, porcentaje: r.porcentaje, aprobado: r.aprobado });
    return { ...r, insigniaNueva: r.aprobado && !yaTenia, nombre: c.nombre };
  }

  private buscar(id: string) {
    const c = this.contenido.cursos.find((x) => x.id === id);
    if (!c) throw new NoEncontrado('Curso no encontrado.');
    return c;
  }
}
