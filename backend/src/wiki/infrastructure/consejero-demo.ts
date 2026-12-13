import { Consejo, ConsejeroPort, SIN_FUENTE_TRAMITE } from '../domain/consejo';
import { WikiDoc } from '../domain/wiki';

/**
 * Consejero sin IA (IA_PROVEEDOR=demo o respaldo si Claude falla).
 * Detecta las situaciones del caso, elige el protocolo del wiki que de verdad aplica
 * y arma el consejo con los pasos y frases de ese protocolo. No inventa requisitos ni plazos.
 */

/** Minúsculas y sin tildes, para que "aquí" y "aqui" cuenten igual. */
export function plano(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}

interface Situacion {
  id: string;
  etiqueta: string;
  patron: RegExp;
  /** Protocolo del wiki que aplica, si existe. */
  wiki?: string;
  /** Palabras para elegir el paso del protocolo más pertinente. */
  claves?: string[];
  hacer?: string;
  contener?: string;
  solucionar?: string;
  reaccionar?: string;
  frase?: string;
  evitar?: string;
}

/** En orden de prioridad: la primera que aparezca define el foco del consejo. */
const SITUACIONES: Situacion[] = [
  {
    id: 'riesgo', etiqueta: 'riesgo de agresión', patron: /amenaz|golpe|agred|agresi|arma|cuchill|empuj|pegar|pego/,
    wiki: 'wiki-personas-alteradas-v3', claves: ['agresion', 'amenaza', 'seguridad', 'coordinador'],
    hacer: 'Pon distancia y ubícate cerca de una salida o de un compañero. No te quedes a solas con la persona.',
    reaccionar: 'Tu seguridad primero: si hay amenaza o agresión, pide apoyo al coordinador o a seguridad de inmediato. No respondas a la provocación.',
    frase: 'Quiero ayudarle, y para hacerlo bien voy a pedir apoyo a mi coordinador.',
    evitar: 'Encarar, tocar o retener a la persona.',
  },
  {
    id: 'emergencia', etiqueta: 'emergencia o urgencia de salud', patron: /desmay|infarto|convuls|sangr|herid|accidente|incendio|evacu|temblor|se murio|fallec|desaparec|perdio a su hij|perdido|secuestr/,
    wiki: 'wiki-animales-emergencias-embriaguez-v3', claves: ['emergencia', '123', 'evacuacion', 'enfermedad'],
    hacer: 'Atiende la urgencia antes que el trámite. Si hay riesgo para la vida o una persona desaparecida, llama o indica la línea 123.',
    contener: 'Mantén la calma y habla despacio. Quédate con la persona o asigna a alguien que la acompañe.',
    solucionar: 'Da un solo paso claro a la vez: a quién llamar (123), qué datos tener a mano y dónde esperar apoyo. El trámite puede esperar.',
    frase: 'Lo más importante ahora es esto. Vamos a llamar a la línea 123 y no la voy a dejar sola mientras tanto.',
    evitar: 'Pedirle que haga fila o que vuelva otro día.',
  },
  {
    id: 'violencia', etiqueta: 'posible violencia de género o intrafamiliar', patron: /maltrat|violencia|abus|me pega|le pega|acos|agresor|pareja la|esposo la|marido/,
    wiki: 'wiki-violencia-genero-v3', claves: ['linea', 'purpura', 'comisaria', '155', 'separar'],
    hacer: 'Llévala a un lugar privado, sin la presencia del posible agresor. Créele y no la juzgues.',
    contener: 'Escucha sin preguntar detalles que no necesitas. Dile que no es su culpa y que hay ayuda.',
    frase: 'Gracias por confiar en mí. Lo que me cuenta es importante y aquí la vamos a orientar.',
    evitar: 'Preguntar "¿y por qué no lo deja?" o pedirle que lo cuente frente a otros.',
  },
  {
    id: 'discriminacion', etiqueta: 'trato discriminatorio de un compañero', patron: /companer[oa]s? se (burlo|rio|reia|burlaban)|se burlo|se burlaron|burla|se rieron|comentario (ofensivo|discrimin)|discrimin/,
    hacer: 'Atiende tú a la persona y ofrécele una disculpa en nombre de la entidad, sin justificar lo que pasó.',
    contener: 'Reconoce que el trato no fue correcto: "Lo que pasó no está bien y lo siento".',
    reaccionar: 'Después, en privado, informa a tu líder lo ocurrido. No confrontes al compañero delante del ciudadano.',
    frase: 'Lamento mucho lo que pasó; no es el trato que usted merece. Yo le atiendo ahora mismo.',
    evitar: 'Restarle importancia ("era un chiste") o discutir con el compañero en público.',
  },
  {
    id: 'sistema', etiqueta: 'caída del sistema', patron: /se cayo el sistema|cayo el sistema|sistema (caido|se cayo|no funciona|no sirve|fallando|lento)|sin sistema|no hay sistema|se cayo la (pagina|plataforma)|falla (del|de) sistema|no carga/,
    wiki: 'wiki-animales-emergencias-embriaguez-v3', claves: ['sistema', 'caida', 'reprogramar', 'correo'],
    hacer: 'Informa a la sala de una vez, en voz clara, que hay una falla temporal. No esperes a que cada persona pregunte.',
    contener: 'Valida la molestia sin culpar a nadie: es una falla de la entidad, no de ellos.',
    solucionar: 'Ofrece opciones concretas: esperar con un tiempo estimado real, reprogramar la cita o recibir la respuesta por correo o WhatsApp. Avisa a tu líder del punto.',
    frase: 'Tenemos una falla temporal en el sistema. Le ofrezco tres opciones: esperar, reprogramar su cita o recibir la respuesta por correo.',
    evitar: 'Decir "esto siempre falla" o dar tiempos que no conoces.',
  },
  {
    id: 'lgbti', etiqueta: 'persona de los sectores LGBTI', patron: /trans\b|transgener|gay|lesbian|bisexual|lgbt|nombre identitario|identidad de genero|no binari/,
    wiki: 'wiki-lgbti-manual-v3', claves: ['nombre', 'identitario', 'genero', 'pregunta'],
    hacer: 'Pregunta cómo desea que la llames y usa ese nombre y ese género en toda la atención, aunque el documento diga otro.',
    frase: '¿Cómo prefiere que me dirija a usted? Así lo registro para esta atención.',
    evitar: 'Asumir el género por la voz o la apariencia, o usar el nombre del documento cuando te pidió otro.',
  },
  {
    id: 'calle', etiqueta: 'persona habitante de calle', patron: /habitante de calle|indigente|vive en la calle|duerme en la calle|desechable|gamin/,
    wiki: 'wiki-habitante-calle-v3', claves: ['prejuicio', 'saludo', 'nombre', 'orienta'],
    hacer: 'Salúdala como a cualquier ciudadano y llámala por su nombre o "señor/señora". Atiéndela en el mismo turno, sin apartarla.',
    contener: 'Si otros usuarios se quejan, no les des la razón frente a ella: la atención es un derecho de todos.',
    frase: 'Buenos días, ¿cómo se llama? Con gusto le ayudo con su trámite.',
    evitar: 'Usar palabras como "indigente" o "desechable", o juzgar por la apariencia.',
  },
  {
    id: 'discapacidad', etiqueta: 'persona con discapacidad', patron: /discapacidad|silla de ruedas|sord|ciego|invident|baja vision|muleta|bastón|baston|interprete|lengua de senas|autis|sindrome de down/,
    wiki: 'wiki-discapacidad-v3', claves: ['sorda', 'auditiva', 'visual', 'silla', 'interprete', 'altura'],
    hacer: 'Dale atención prioritaria y dirígete directamente a la persona, no a su acompañante ni al intérprete. Pregunta qué apoyo necesita antes de ayudar.',
    frase: 'Con gusto le atiendo de inmediato. ¿Cómo prefiere que nos comuniquemos: hablando, por escrito o con el celular?',
    evitar: 'Usar "discapacitado", "minusválido" o "sordomudo", o hablarle al acompañante en lugar de a ella.',
  },
  {
    id: 'mayor', etiqueta: 'persona mayor', patron: /adulto mayor|persona mayor|anciano|abuel|tercera edad|\b(6|7|8|9)\d anos/,
    wiki: 'wiki-personas-mayores-v3', claves: ['mayor', 'prioritaria', 'ritmo'],
    hacer: 'Dale atención prioritaria y habla a su ritmo, de frente y con frases cortas.',
    frase: 'Siga, por favor, le atiendo de inmediato. Vamos con calma y me dice si algo no queda claro.',
    evitar: 'Usar apelativos como "abuelito" o "mi viejo", o hablarle como a un niño.',
  },
  {
    id: 'gestante', etiqueta: 'gestante, lactante o con niños', patron: /embarazad|gestante|lactan|bebe|con su hij|con un nino|con una nina|menor de edad|adolescente/,
    wiki: 'wiki-gestantes-nna-v3', claves: ['prioritario', 'lactancia', 'preferente'],
    hacer: 'Dale turno prioritario y ofrécele un lugar cómodo para esperar o la sala de lactancia si existe.',
    frase: 'Siga por la fila preferencial; le atendemos de inmediato. Si necesita un lugar cómodo, se lo indico.',
  },
  {
    id: 'eps', etiqueta: 'consulta de EPS en ADRES', patron: /\beps\b|adres|bdua|afiliacion|regimen subsidiado|regimen contributivo|seguro medico/,
    wiki: 'wiki-consulta-eps-adres', claves: ['adres', 'eps', 'bdua', 'subsidiado'],
    solucionar: 'Oriéntalo a consultar gratis su EPS en el portal oficial de la ADRES (www.adres.gov.co/consulte-su-eps) con su tipo y número de documento; allí ve su EPS, régimen, estado y descarga el certificado en PDF. Si aparece sin afiliación activa, oriéntalo hacia el Régimen Subsidiado en la Secretaría Distrital de Salud o el SuperCADE.',
    frase: 'Con gusto revisamos de una vez el estado de su EPS en el portal oficial de la ADRES usando solo su documento.',
    evitar: 'Enviar al ciudadano a otra entidad sin verificar primero su afiliación en ADRES.',
  },
  {
    id: 'migrante', etiqueta: 'persona migrante, de un grupo étnico o víctima', patron: /migrante|venezolan|extranjer|refugiad|indigena|wayuu|afro|etnic|victima del conflicto|desplazad|campesin/,
    wiki: 'wiki-etnico-victimas-migrantes-v3', claves: ['documento', 'interprete', 'lengua', 'victima', 'migrante'],
    hacer: 'Atiéndela con el mismo trato que a cualquier ciudadano. Si no domina el español, busca apoyo de intérprete o habla más despacio y confirma.',
    frase: 'Con gusto le ayudo. Le voy a explicar despacio; dígame si algo no se entiende.',
    evitar: 'Pedirle documentos que el trámite no exige o hacer comentarios sobre su origen.',
  },
  {
    id: 'embriaguez', etiqueta: 'persona en estado de embriaguez', patron: /borrach|embriag|tomad[oa]|alcohol|ebri/,
    wiki: 'wiki-animales-emergencias-embriaguez-v3', claves: ['embriaguez', 'riesgo', 'salida'],
    hacer: 'Evalúa el riesgo: si está tranquila, habla con tono bajo y lenguaje directo; si está agresiva, aléjate y avisa a seguridad.',
    frase: 'Le voy a ayudar con lo que necesita. Hablemos un momento con calma.',
  },
  { id: 'angustia', etiqueta: 'angustia o llanto', patron: /llor|angusti|desesper|triste|nervios|asustad|crisis|ansied|panico/, wiki: 'wiki-personas-alteradas-v3', claves: ['crisis', 'llanto', 'respiracion', 'privado'] },
  { id: 'enojo', etiqueta: 'ciudadano molesto', patron: /grit|furios|brav|molest|enoj|insult|groser|ofend|alterad|rabia|grosero/, wiki: 'wiki-personas-alteradas-v3', claves: ['tono', 'gritando', 'frases', 'escucha'] },
  { id: 'vueltas', etiqueta: 'varias vueltas', patron: /otra vez|segunda vez|tercera vez|dos veces|tres veces|varias veces|volvio|devuelt|vueltas|de nuevo/ },
  {
    id: 'remision', etiqueta: 'trámite de otra entidad', patron: /otra entidad|no es aqui|no es aca|remit|no nos corresponde|no es de aqui|otra oficina/,
    wiki: 'wiki-docs-faltantes-v3', claves: ['otra entidad', 'remision', 'direccion'],
    solucionar: 'No digas solo "no es aquí". Indica la entidad exacta, dirección o canal, horario y qué debe llevar, y anótaselo.',
  },
  {
    id: 'documentos', etiqueta: 'documentos o requisitos', patron: /document|papel|requisit|falt|certificad|formulario|soporte|cedula/,
    wiki: 'wiki-docs-faltantes-v3', claves: ['requisit', 'document', 'faltante'],
    solucionar: 'Entrega la lista completa de requisitos de una vez, por escrito si puedes, para que no vuelva a perder el viaje.',
  },
  {
    id: 'espera', etiqueta: 'tiempos de espera', patron: /demor|espera|tarde|cita|turno|fila|horas|congestion|lleno/,
    solucionar: 'Explica el tiempo real de espera y el siguiente paso concreto. No prometas lo que no depende de ti.',
  },
];

const CONTENER_EMOCION: Record<string, { contener: string; frase: string }> = {
  angustia: {
    contener: 'Haz una pausa y ofrécele un espacio más privado o agua. Nombra lo que ves: "Veo que esto le preocupa mucho". Si ayuda, respiren juntos: inhalar 4, sostener 4, exhalar 6.',
    frase: 'Veo que esto le preocupa mucho. Estoy aquí para ayudarle; vamos paso a paso.',
  },
  enojo: {
    contener: 'Baja el tono y el ritmo, y escucha sin interrumpir. Valida la emoción antes de explicar. No le digas "cálmese".',
    frase: 'Entiendo su molestia y tiene razón en querer una respuesta. Le estoy escuchando y vamos a resolverlo.',
  },
  vueltas: {
    contener: 'Reconoce las vueltas que ha dado: no es su culpa. Discúlpate por la experiencia, sin culpar a compañeros.',
    frase: 'Entiendo su molestia; ha venido varias veces. Hoy le explico todo completo para que no le vuelva a pasar.',
  },
};

const ORDEN_EMOCION = ['angustia', 'enojo', 'vueltas'];

/** Pasos numerados "1) … 2) …" del contenido de un protocolo. */
function pasos(doc: WikiDoc): string[] {
  const partes = doc.contenido.split(/\s(?=\d+\)\s)/).map((p) => p.replace(/^\d+\)\s*/, '').trim());
  return partes.length > 1 ? partes.slice(1) : [doc.contenido.trim()];
}

function pasoPertinente(doc: WikiDoc, principales: string[], claves: string[], t: string): string | null {
  const lista = pasos(doc);
  let mejor: string | null = null;
  let puntos = 0;
  for (const p of lista) {
    const pp = plano(p);
    const s = principales.filter((k) => pp.includes(k)).length * 3 + claves.filter((k) => pp.includes(k)).length + t.split(' ').filter((w) => w.length > 4 && pp.includes(w)).length;
    if (s > puntos) { puntos = s; mejor = p; }
  }
  return mejor;
}

function recortar(texto: string, max = 260): string {
  if (texto.length <= max) return texto.replace(/\.?$/, '.');
  const corte = texto.slice(0, max);
  return corte.slice(0, corte.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…';
}

/** Un documento solo se cita si de verdad trata el caso: el protocolo de la situación o etiquetas que coinciden. */
function elegirDoc(docs: WikiDoc[], detectadas: Situacion[], t: string): WikiDoc | null {
  for (const s of detectadas) {
    const d = s.wiki && docs.find((x) => x.id === s.wiki);
    if (d) return d;
  }
  let mejor: WikiDoc | null = null;
  let puntos = 0;
  for (const d of docs) {
    const porEtiqueta = d.etiquetas.filter((e) => t.includes(plano(e))).length * 2;
    const texto = plano(`${d.titulo} ${d.contenido}`);
    const porClave = detectadas.flatMap((s) => s.claves ?? []).filter((k) => texto.includes(k)).length;
    const s = porEtiqueta + porClave;
    if (s > puntos) { puntos = s; mejor = d; }
  }
  return mejor;
}

export class ConsejeroDemo implements ConsejeroPort {
  readonly nombre = 'demo';

  async aconsejar(caso: string, docs: WikiDoc[]): Promise<Consejo> {
    const t = plano(caso);
    const detectadas = SITUACIONES.filter((s) => s.patron.test(t));
    const foco = detectadas.find((s) => !ORDEN_EMOCION.includes(s.id));
    const emocion = ORDEN_EMOCION.find((id) => detectadas.some((s) => s.id === id));
    const doc = elegirDoc(docs, detectadas, t);
    const primero = <K extends keyof Situacion>(campo: K) => detectadas.find((s) => s[campo])?.[campo] as string | undefined;

    const hacer =
      primero('hacer') ??
      'Escucha primero qué necesita resolver hoy y verifica los datos clave antes de responder. Si no tienes la respuesta, dilo y busca quién la tiene.';

    const contener =
      (foco?.contener && !emocion ? foco.contener : undefined) ??
      (emocion ? CONTENER_EMOCION[emocion].contener : undefined) ??
      foco?.contener ??
      'Escucha sin interrumpir y resume lo que entendiste antes de responder: así la persona siente que la oíste.';

    const base =
      primero('solucionar') ??
      'Explica los pasos en orden y con frases cortas. Al final pide que te repita qué va a hacer.';
    const paso = doc ? pasoPertinente(doc, (foco ?? detectadas[0])?.claves ?? [], detectadas.flatMap((s) => s.claves ?? []), t) : null;
    const solucionar = doc
      ? `${base} Según "${doc.titulo}": ${recortar(paso ?? pasos(doc)[0])}`
      : `${base} ${SIN_FUENTE_TRAMITE}`;

    const reaccionar =
      primero('reaccionar') ??
      (emocion === 'enojo'
        ? 'Si sube la tensión o empieza a gritar, no la subas tú: haz una pausa y, si sigue, pide apoyo a tu líder.'
        : 'Si la persona cuenta algo nuevo o cambia de ánimo, respira, vuelve a validar y ajusta el plan. Si no puedes resolverlo, escala sin transferir de ventanilla en ventanilla.');

    const frase =
      (foco?.frase && (foco.id === 'riesgo' || foco.id === 'emergencia' || foco.id === 'discriminacion' || !emocion) ? foco.frase : undefined) ??
      (emocion ? CONTENER_EMOCION[emocion].frase : undefined) ??
      foco?.frase ??
      'Gracias por contarme. Vamos a revisar juntos cómo resolverlo.';

    const evitar = [
      ...detectadas.map((s) => s.evitar).filter((e): e is string => !!e),
      emocion ? 'Decir "cálmese", "tranquilo" o "no grite": escalan el conflicto.' : 'Usar jerga técnica sin explicarla.',
      'Culpar al ciudadano o a otro compañero.',
    ].slice(0, 4);

    const resumen = detectadas.length
      ? `Caso con ${detectadas.map((s) => s.etiqueta).join(', ')}. ${
          foco?.id === 'riesgo' || foco?.id === 'emergencia'
            ? 'Primero la seguridad y la urgencia; el trámite después.'
            : emocion
              ? 'Primero contén la emoción; después resuelve.'
              : 'Aplica el protocolo de atención diferencial desde el saludo.'
        }`
      : 'No reconozco una situación específica: escucha, valida y explica los pasos confirmando que se entendió. Si puedes, cuéntame más detalles del caso.';

    return { resumen, hacer, contener, solucionar, reaccionar, frase_sugerida: frase, evitar, fuentes: doc ? [doc.id] : [] };
  }
}
