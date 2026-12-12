import {
  EvaluacionHibrida,
  FichaCaso,
  MetricasLenguajeClaro,
  Puntajes,
  RespuestaAsistente,
  RespuestaCiudadano,
  Turno,
  WikiDoc,
} from '../../../shared/domain/types';
import { aplicarTopesLenguajeClaro } from '../../domain/lenguaje-claro.service';
import { ProveedorIAPort } from '../../domain/ports';

const SENALES_EMPATIA = [
  'entiendo',
  'comprendo',
  'lamento',
  'disculp',
  'con gusto',
  'buenos días',
  'buenos dias',
  'buenas tardes',
  'prioritaria',
  'a su altura',
  'directamente',
  'calma',
  'ayudar',
];

const SENALES_HOSTILES = [
  'no es mi problema',
  'aquí no es',
  'aqui no es',
  'vuelva otro día',
  'vuelva otro dia',
  'cállese',
  'callese',
  'estúpido',
  'idiota',
  'no me importa',
  'de malas',
  'culpa suya',
];

const SENALES_INDAGACION = ['?', 'cuénteme', 'cuenteme', 'qué', 'que ', 'cuál', 'cual', 'radicado', 'firma', 'documento', 'horario'];

const SENALES_SOLUCION = [
  'paso',
  'certificado',
  'movilidad',
  '15 días',
  '15 dias',
  '5 días',
  '5 dias',
  'módulo accesible',
  'modulo accesible',
  'silla de ruedas',
  'confirmar',
  'quedó claro',
  'quedo claro',
  'resumen',
  'legible',
  'jueves',
];

export class DemoAdapter implements ProveedorIAPort {
  readonly nombre = 'demo-determinista';

  async ciudadano(
    ficha: FichaCaso,
    turnos: Turno[],
    emocionActual: number,
  ): Promise<RespuestaCiudadano> {
    const ultimo = [...turnos].reverse().find((t) => t.rol === 'servidor');
    const texto = (ultimo?.mensaje ?? '').toLowerCase();
    const turnosServidor = turnos.filter((t) => t.rol === 'servidor').length;

    const tieneEmpatia = SENALES_EMPATIA.some((s) => texto.includes(s));
    const tieneHostilidad = SENALES_HOSTILES.some((s) => texto.includes(s));
    const indaga = SENALES_INDAGACION.some((s) => texto.includes(s));
    const daSolucion = SENALES_SOLUCION.some((s) => texto.includes(s));
    const muyCorto = texto.trim().length < 12;

    let nuevaEmocion = emocionActual;
    if (tieneHostilidad || muyCorto) {
      nuevaEmocion = Math.min(10, emocionActual + 2);
    } else {
      if (tieneEmpatia) nuevaEmocion -= 2;
      if (daSolucion) nuevaEmocion -= 1;
      nuevaEmocion = Math.max(1, Math.min(10, nuevaEmocion));
    }

    const hechosRevelados: string[] = [];
    if (indaga && ficha.hechos_ocultos.length > 0) {
      const idx = Math.min(turnosServidor - 1, ficha.hechos_ocultos.length - 1);
      hechosRevelados.push(ficha.hechos_ocultos[idx]);
    }

    if (nuevaEmocion >= 10) {
      return {
        mensaje: 'Así no se puede hablar con ustedes. Voy a presentar una queja formal y me retiro.',
        emocion: 10,
        hechos_revelados: [],
        termino: true,
        motivo_cierre: 'perdio_paciencia',
      };
    }

    if (turnosServidor >= 2 && nuevaEmocion <= 3 && daSolucion) {
      return {
        mensaje: 'Muchas gracias, ahora sí me quedó muy claro qué debo hacer. Agradezco el trato respetuoso.',
        emocion: nuevaEmocion,
        hechos_revelados: hechosRevelados,
        termino: true,
        motivo_cierre: 'resuelto',
      };
    }

    if (turnosServidor >= ficha.max_turnos) {
      return {
        mensaje: 'Bueno, ya se acabó mi tiempo. Revisaré lo que me indicó.',
        emocion: nuevaEmocion,
        hechos_revelados: hechosRevelados,
        termino: true,
        motivo_cierre: 'tiempo_agotado',
      };
    }

    if (tieneHostilidad || muyCorto) {
      return {
        mensaje: '¿En serio me responde así? Necesito que me escuche y me explique con claridad.',
        emocion: nuevaEmocion,
        hechos_revelados: [],
        termino: false,
      };
    }

    if (hechosRevelados.length > 0) {
      return {
        mensaje: `Gracias por preguntar. Le cuento este detalle: ${hechosRevelados[0]}. ¿Qué paso debo seguir ahora?`,
        emocion: nuevaEmocion,
        hechos_revelados: hechosRevelados,
        termino: false,
      };
    }

    return {
      mensaje: tieneEmpatia
        ? 'Se lo agradezco, me tranquiliza que me escuche. ¿Me confirma exactamente qué paso sigue?'
        : 'Entiendo, pero todavía no me queda claro qué documento o paso exacto necesito.',
      emocion: nuevaEmocion,
      hechos_revelados: [],
      termino: false,
    };
  }

  async evaluar(
    ficha: FichaCaso,
    turnos: Turno[],
    _rubricaTexto: string,
    metricasCodigo: MetricasLenguajeClaro,
  ): Promise<EvaluacionHibrida> {
    const mensajes = turnos.filter((t) => t.rol === 'servidor').map((t) => t.mensaje);
    const todoLower = mensajes.join(' ').toLowerCase();

    const tieneHostilidad = SENALES_HOSTILES.some((s) => todoLower.includes(s));
    const empatiaCount = SENALES_EMPATIA.filter((s) => todoLower.includes(s)).length;
    const solucionCount = SENALES_SOLUCION.filter((s) => todoLower.includes(s)).length;
    const indagaCount = SENALES_INDAGACION.filter((s) => todoLower.includes(s)).length;

    const base: Puntajes =
      tieneHostilidad || todoLower.trim().length < 20
        ? { hacer: 0, contener: 0, solucionar: 0, reaccionar: 0 }
        : {
            hacer: Math.min(4, 1 + (indagaCount > 0 ? 2 : 0) + (mensajes.length >= 2 ? 1 : 0)),
            contener: Math.min(4, 1 + Math.min(3, empatiaCount)),
            solucionar: Math.min(
              4,
              1 + Math.min(2, solucionCount) + (metricasCodigo.tiene_cierre_resumen ? 1 : 0),
            ),
            reaccionar: Math.min(
              4,
              1 + (empatiaCount > 0 ? 1 : 0) + (solucionCount > 0 ? 1 : 0) + (indagaCount > 0 ? 1 : 0),
            ),
          };

    const puntajes = aplicarTopesLenguajeClaro(base, metricasCodigo);
    const ultimaEmocion =
      [...turnos].reverse().find((t) => typeof t.emocion === 'number')?.emocion ??
      ficha.emocion_inicial;
    const satisfaccionSimulada = Math.max(0, Math.min(100, (10 - ultimaEmocion) * 10));
    const cita = mensajes[0]?.slice(0, 90) || '(sin intervención suficiente)';

    return {
      puntajes,
      evidencias: [
        {
          eje: 'hacer',
          cita,
          justificacion: indagaCount > 0 ? 'Indagó datos clave de la necesidad.' : 'Faltó indagar detalles.',
        },
        {
          eje: 'contener',
          cita,
          justificacion:
            empatiaCount > 0 && !tieneHostilidad
              ? 'Validó la emoción y mantuvo trato respetuoso.'
              : 'No validó la emoción o utilizó un tono poco empático.',
        },
        {
          eje: 'solucionar',
          cita: mensajes[mensajes.length - 1]?.slice(0, 90) || cita,
          justificacion:
            solucionCount > 0 ? 'Entregó pasos claros alineados con la ficha.' : 'Faltaron pasos concretos.',
        },
      ],
      metricas_lenguaje_claro: metricasCodigo,
      satisfaccion_simulada_final: satisfaccionSimulada,
      feedback: {
        fortaleza:
          empatiaCount > 0
            ? `Mantuviste trato respetuoso desde el inicio ("${cita}").`
            : 'Atendiste con prontitud el primer mensaje de la persona.',
        mejora: metricasCodigo.tope_aplicado
          ? metricasCodigo.razones_tope[0]
          : 'Confirma siempre al cierre que la persona entendió el siguiente paso.',
        frase_alternativa:
          'Entiendo su molestia. El paso concreto ahora es: [paso 1 y paso 2]. ¿Me confirma si quedó claro?',
        microtarea: `En tu próxima práctica aplica el cierre con resumen según ${ficha.fuente}.`,
        fuente_wiki_id: ficha.fuente_wiki_id,
        fuente_texto: ficha.fuente,
      },
      rubrica_version: 'rubrica-v1.0',
      prompt_version: 'demo-v1.0',
    };
  }

  async responder(pregunta: string, docsAprobados: WikiDoc[]): Promise<RespuestaAsistente> {
    const tokens = pregunta
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/\W+/)
      .filter((w) => w.length >= 4);

    const scored = docsAprobados
      .filter((d) => d.estado === 'aprobado')
      .map((doc) => {
        const corpus = `${doc.titulo} ${doc.contenido} ${doc.etiquetas.join(' ')}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        return { doc, hits: tokens.filter((t) => corpus.includes(t)).length };
      })
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits);

    if (scored.length === 0) {
      return {
        respuesta:
          'No encuentro esta información en los documentos aprobados del wiki. Por favor consulta a tu enlace de entidad.',
        fuentes: [],
        sin_cobertura: true,
      };
    }

    const top = scored.slice(0, 2);
    return {
      respuesta: top.map((t) => `Según ${t.doc.titulo}: ${t.doc.contenido}`).join('\n\n'),
      fuentes: top.map((t) => ({ doc_id: t.doc.id, titulo: t.doc.titulo, fuente: t.doc.fuente })),
      sin_cobertura: false,
    };
  }
}
