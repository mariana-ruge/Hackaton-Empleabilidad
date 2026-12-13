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

const SENALES_INDAGACION = [
  '?',
  'cuénteme',
  'cuenteme',
  'qué',
  'que ',
  'cuál',
  'cual',
  'radicado',
  'firma',
  'documento',
  'horario',
  'cédula',
  'cedula',
  'identificaci',
  'número',
  'numero',
  'datos',
  'nombre',
];

const SENALES_DATOS = ['cédula', 'cedula', 'identificaci', 'número', 'numero', 'datos', 'nombre', 'radicado'];
const SENALES_INSEGURIDAD = ['no sé', 'no se', 'tal vez', 'creo que', 'no estoy seguro', 'no estoy segura', 'no tengo idea'];
const SENALES_SEGURIDAD = ['con seguridad', 'con certeza', 'ruta exacta', 'le confirmo', 'le aseguro', 'tenga la tranquilidad', 'son los mismos'];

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

const GUION_CONTEXTUAL_POR_CASO: Record<string, string[]> = {
  'pres-discapacidad-01': [
    'Gracias por acercarse. Le aclaro que quien hace el trámite soy yo directamente, no mi acompañante, y ese mostrador está muy alto para mi silla de ruedas. ¿Me puede atender en un módulo accesible o a mi altura?',
    'Qué alivio, muchas gracias. Traigo el formulario del subsidio casi listo, pero me falta firmarlo en la última página y necesito una superficie baja o una tabla para apoyar. ¿Me podría facilitar una?',
    'Listo, ya firmé el formulario. ¿Me confirma en resumen si quedó radicado hoy y cuál es el siguiente paso para no tener que volver innecesariamente?',
  ],
  'tel-docs-faltantes-01': [
    'Es que nadie me dice claramente qué papel me falta. Yo casi no manejo internet; ¿me puede decir el nombre exacto del certificado y dónde lo saco presencialmente?',
    'Anoto lo del certificado de residencia. Lo único es que el viernes en la mañana tengo cita médica y no puedo ir. ¿En qué otro horario o punto cercano me lo reciben?',
    'Ah bueno, así sí le entiendo bien. ¿Me repite por favor los dos pasos en orden para anotarlos con calma?',
  ],
  'tel-remision-entidad-02': [
    'El comparendo me lo pusieron hace 3 días hábiles y no quiero que se me venza el plazo. Si esto no es aquí, ¿me puede dar el canal exacto de la Secretaría de Movilidad?',
    'Gracias por no colgarme. ¿Cuántos días hábiles tengo exactamente para impugnarlo y en qué línea o página debo agendar?',
    'Perfecto, ya anoté el canal y el plazo de 5 días hábiles. ¿Necesito llevar algún otro soporte?',
  ],
  'chat-info-incompleta-01': [
    'Aquí encontré el número de radicado en mi correo: es el 2026-44812. ¿Ya está vencido el plazo o cuánto se demoran en responderme?',
    'Entiendo lo de los 15 días hábiles. ¿Cómo puedo revisar el avance sin tener que volver a escribir otra queja?',
    'Gracias por explicarlo sin enredos. ¿Me confirma entonces la fecha aproximada de respuesta?',
  ],
  'chat-contencion-cambio-02': [
    '¡Cómo así que falta un soporte si yo ya pagué el espacio de la feria! Me preocupa perder ese dinero. Yo subí la foto del documento, ¿por qué no sirve?',
    'Entiendo que salió borrosa. Si la escaneo bien hoy, ¿hasta qué día y hora exacta tengo plazo para enviarla y por qué medio?',
    'Qué tranquilidad saber que sí alcanzo antes del jueves a las 4 p.m. ¿Me confirma si apenas la envíe me llega notificación?',
  ],
  'pres-enfoque-lgbti-06': [
    'Le agradezco que me escuche sin prejuicios. Aquí tengo en el celular el registro de unión marital de hecho con mi pareja. ¿Me confirma con seguridad si este soporte sirve igual que para cualquier familia?',
    'Me tranquiliza escucharlo tan seguro. Tengo solo 30 minutos antes de volver al trabajo; ¿alcanzamos a dejarlo radicado hoy mismo paso a paso?',
    'Muchísimas gracias por el trato respetuoso y claro. ¿Me confirma cuál es el comprobante que debo llevarme hoy?',
  ],
};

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
    const tieneInseguridad = SENALES_INSEGURIDAD.some((s) => texto.includes(s));
    const tieneSeguridad = SENALES_SEGURIDAD.some((s) => texto.includes(s));
    const indaga = SENALES_INDAGACION.some((s) => texto.includes(s));
    const daSolucion = SENALES_SOLUCION.some((s) => texto.includes(s));
    const muyCorto = texto.trim().length < 12;

    let nuevaEmocion = emocionActual;
    if (tieneHostilidad || muyCorto) {
      nuevaEmocion = Math.min(10, emocionActual + 2);
    } else if (tieneInseguridad) {
      nuevaEmocion = Math.min(10, emocionActual + 1);
    } else {
      if (tieneEmpatia) nuevaEmocion -= 2;
      if (tieneSeguridad) nuevaEmocion -= 2;
      if (daSolucion) nuevaEmocion -= 1;
      nuevaEmocion = Math.max(1, Math.min(10, nuevaEmocion));
    }

    const pideDatos = SENALES_DATOS.some((s) => texto.includes(s));
    const mensajesPreviosCiudadano = turnos
      .filter((t) => t.rol === 'ciudadano')
      .map((t) => t.mensaje);

    const hechosNoRevelados = ficha.hechos_ocultos.filter(
      (h) => !mensajesPreviosCiudadano.some((m) => m.includes(h)),
    );

    const hechosRevelados: string[] = [];
    if ((indaga || pideDatos) && hechosNoRevelados.length > 0) {
      hechosRevelados.push(hechosNoRevelados[0]);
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

    if (tieneInseguridad) {
      return {
        mensaje:
          'Si usted tampoco está seguro de cómo funciona, me preocupa aún más. Necesito que alguien me confirme con claridad qué debo hacer.',
        emocion: nuevaEmocion,
        hechos_revelados: [],
        termino: false,
      };
    }

    if (pideDatos) {
      const extraHecho =
        hechosRevelados.length > 0 ? ` Además le cuento que: ${hechosRevelados[0]}.` : '';
      const mensajeDatos =
        turnosServidor === 1
          ? `Claro, mi número ficticio de documento es 1020-3040.${extraHecho} ¿Qué paso debo seguir ahora con mi trámite?`
          : `Ya le compartí mis datos de verificación (doc. 1020-3040).${extraHecho} ¿Me puede indicar exactamente cómo resolvemos esto hoy?`;
      return {
        mensaje: mensajeDatos,
        emocion: Math.max(1, nuevaEmocion - 1),
        hechos_revelados: hechosRevelados,
        termino: false,
      };
    }

    const preguntaNombre = /c[oó]mo\s+(desea|quiere|prefiere)\s+ser\s+llamad|su\s+nombre|tu\s+nombre|c[oó]mo\s+te\s+llamas|c[oó]mo\s+le\s+llamo/i.test(
      texto,
    );
    if (preguntaNombre) {
      const nombresCaso: Record<string, string> = {
        'pres-discapacidad-01': 'Marta',
        'tel-docs-faltantes-01': 'Hernando',
        'tel-remision-entidad-02': 'Diana',
        'chat-info-incompleta-01': 'Andrés',
        'chat-contencion-cambio-02': 'Sofía',
        'pres-enfoque-lgbti-06': 'Camilo',
      };
      const miNombre = nombresCaso[ficha.id] ?? 'Camilo';
      return {
        mensaje: `Muchas gracias por preguntar con respeto. Puede llamarme ${miNombre}. Ahora sí, ¿me confirma con seguridad cómo podemos adelantar mi trámite hoy?`,
        emocion: Math.max(1, nuevaEmocion - 2),
        hechos_revelados: [],
        termino: false,
      };
    }

    const guionCaso = GUION_CONTEXTUAL_POR_CASO[ficha.id];
    if (guionCaso && guionCaso.length > 0) {
      const idx = Math.min(turnosServidor - 1, guionCaso.length - 1);
      return {
        mensaje: guionCaso[idx],
        emocion: nuevaEmocion,
        hechos_revelados: hechosRevelados,
        termino: false,
      };
    }

    if (hechosRevelados.length > 0) {
      return {
        mensaje: `Gracias por preguntar. Le cuento en primera persona que ${hechosRevelados[0].toLowerCase()}. ¿Qué paso debo seguir ahora?`,
        emocion: nuevaEmocion,
        hechos_revelados: hechosRevelados,
        termino: false,
      };
    }

    const respuestasProgresivas = [
      `Gracias por responderme. Sobre mi caso (${ficha.necesidad_real.toLowerCase()}), ¿me puede explicar paso a paso qué debo hacer exactamente sin tecnicismos?`,
      ficha.hechos_ocultos[0]
        ? `Entiendo, pero le cuento que en mi situación pasa algo importante: ${ficha.hechos_ocultos[0].toLowerCase()}. ¿Cómo procedemos con eso?`
        : 'Tomo nota de lo que me indica. ¿Hay algún horario, espacio preferente o requisito adicional que deba tener en cuenta?',
      'Perfecto, ya me siento más tranquilo. ¿Me confirma en un breve resumen el siguiente paso para asegurarme de que entendí bien?',
    ];
    const mensajeVariado = respuestasProgresivas[(turnosServidor - 1) % respuestasProgresivas.length];

    return {
      mensaje: mensajeVariado,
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
          mensajes.length === 0
            ? 'Aún no registraste respuestas en esta sesión; inicia la conversación para recibir retroalimentación real.'
            : empatiaCount > 0
              ? `Mantuviste trato respetuoso desde el inicio ("${cita}").`
              : 'Iniciaste la interacción con la persona usuaria.',
        mejora:
          mensajes.length === 0
            ? 'Responde al menos 2 turnos escuchando al ciudadano y entregando pasos claros antes de finalizar.'
            : metricasCodigo.tope_aplicado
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
      const aprobados = docsAprobados.filter((d) => d.estado === 'aprobado');
      if (aprobados.length > 0 && aprobados.length <= 3) {
        const doc = aprobados[0];
        return {
          respuesta: `Según ${doc.titulo}: ${doc.contenido}`,
          fuentes: [{ doc_id: doc.id, titulo: doc.titulo, fuente: doc.fuente }],
          sin_cobertura: false,
        };
      }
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
