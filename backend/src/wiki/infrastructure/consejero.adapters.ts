import { Logger } from '@nestjs/common';
import { z } from 'zod';
import { normalizar } from '../../shared/domain/tipos';
import { ClienteIA, conRespaldo } from '../../shared/infrastructure/ia/claude.cliente';
import { Consejo, ConsejeroPort, SIN_FUENTE_TRAMITE } from '../domain/consejo';
import { WikiDoc } from '../domain/wiki';

type Senal = 'riesgo' | 'enojo' | 'angustia' | 'vueltas' | 'eps' | 'victima' | 'documentos' | 'remision' | 'espera' | 'preferencial';

const SENALES: Record<Senal, RegExp> = {
  riesgo: /amenaz|golpe|agred|agresi|arma|violen|empuj/,
  enojo: /grit|furios|brav|molest|enoj|insult|groser|ofend|alterad|rabia|burl/,
  angustia: /llor|angusti|desesper|triste|nervios|asustad|crisis/,
  vueltas: /otra vez|segunda vez|tercera vez|dos veces|tres veces|varias veces|volvi|devuelt|vueltas|de nuevo/,
  eps: /\beps\b|adres|bdua|afiliacion|regimen subsidiado|regimen contributivo|seguro medico/,
  victima: /victima|conflicto armado|desplazad/,
  documentos: /document|papel|requisit|falt|certificad|formulario|soporte/,
  remision: /otra entidad|no es aqui|no es aca|remit|competencia|no nos corresponde/,
  espera: /demor|espera|tarde|cita|turno|fila|horas/,
  preferencial: /discapacidad|silla de ruedas|sord|ciego|invident|adulto mayor|anciano|abuel|embarazad|nino|menor de edad/,
};

/** Consejo por reglas, sin IA: detecta señales del caso y arma recomendaciones por eje. */
export class ConsejeroDemo implements ConsejeroPort {
  readonly nombre = 'demo';

  async aconsejar(caso: string, docs: WikiDoc[]): Promise<Consejo> {
    const t = normalizar(caso);
    const hay = (s: Senal) => SENALES[s].test(t);
    const doc = docs[0];

    const hacer = hay('victima')
      ? 'Atiéndele con prioridad y privacidad. No preguntes por hechos victimizantes ni pidas relatos innecesarios.'
      : hay('preferencial')
        ? 'Dale atención preferencial. Háblale directo a la persona, no a su acompañante. Pregunta qué apoyo necesita.'
        : 'Saluda por el nombre y preséntate. Pregunta qué necesita resolver hoy. Verifica los datos clave antes de responder.';

    const contener = hay('vueltas')
      ? 'Reconoce las vueltas que ha dado: no es su culpa. Discúlpate por la experiencia, sin culpar a compañeros.'
      : hay('angustia')
        ? 'Haz una pausa. Ofrécele un momento o agua. Nombra lo que ves: "Veo que esto le preocupa mucho".'
        : hay('enojo')
          ? 'Baja el tono y el ritmo. Valida la emoción antes de explicar. No le digas "cálmese".'
          : 'Escucha sin interrumpir. Muestra que entiendes por qué el caso es importante para la persona.';

    const pasosTramite = hay('eps')
      ? 'Oriéntalo a consultar gratis su EPS en el portal oficial de la ADRES (www.adres.gov.co/consulte-su-eps) con su tipo y número de documento; allí ve su EPS, régimen, estado y descarga el certificado. Si no aparece activo, oriéntalo a afiliación en Régimen Subsidiado (Secretaría de Salud / SuperCADE).'
      : hay('remision')
        ? 'No digas solo "no es aquí". Indica a qué entidad ir, dirección, canal y qué llevar.'
        : hay('documentos')
          ? 'Entrega la lista completa de requisitos de una vez, por escrito si puedes. Así no vuelve a perder el viaje.'
          : hay('espera')
            ? 'Explica el tiempo real de espera y el siguiente paso concreto. No prometas lo que no depende de ti.'
            : 'Explica los pasos en orden, con frases cortas. Al final pide que te repita qué va a hacer.';
    const solucionar = doc
      ? `${pasosTramite} Revisa "${doc.titulo}" en el wiki para dar el dato exacto.`
      : `${pasosTramite} ${SIN_FUENTE_TRAMITE}`;

    const reaccionar = hay('riesgo')
      ? 'Tu seguridad primero: si hay amenaza o agresión, pide apoyo al supervisor o a seguridad de inmediato.'
      : 'Si la persona se altera o cuenta algo nuevo, respira y vuelve a validar. Si sube la tensión, pide apoyo a tu líder.';

    const frase = hay('vueltas')
      ? 'Entiendo su molestia; ha venido varias veces. Hoy le explico todo completo para que no vuelva a pasar.'
      : hay('angustia')
        ? 'Tranquilo, estoy aquí para ayudarle. Vamos paso a paso.'
        : hay('enojo')
          ? 'Entiendo que esté molesto, y tiene razón en querer una respuesta. Déjeme ayudarle a resolverlo.'
          : hay('remision')
            ? 'Este trámite lo resuelve otra entidad. Le explico exactamente a dónde ir y qué llevar.'
            : 'Gracias por contarme. Vamos a revisar juntos cómo resolverlo.';

    const evitar = [
      'Discutir o decir "cálmese".',
      'Culpar al ciudadano o a otro compañero.',
      hay('preferencial') ? 'Usar palabras como "discapacitado" o apelativos como "abuelito".' : 'Usar jerga técnica sin explicarla.',
    ];

    const temas = (Object.keys(SENALES) as Senal[]).filter(hay);
    const resumen = temas.length
      ? `Caso con ${temas.map((s) => ETIQUETA[s]).join(', ')}. Primero contén la emoción; después resuelve.`
      : 'Primero escucha y valida; después explica los pasos y confirma que se entendió.';

    return { resumen, hacer, contener, solucionar, reaccionar, frase_sugerida: frase, evitar, fuentes: doc ? [doc.id] : [] };
  }
}

const ETIQUETA: Record<Senal, string> = {
  riesgo: 'riesgo de agresión',
  enojo: 'ciudadano molesto',
  angustia: 'angustia',
  vueltas: 'varias vueltas',
  eps: 'consulta de EPS en ADRES',
  victima: 'atención a víctima del conflicto',
  documentos: 'documentos o requisitos',
  remision: 'remisión a otra entidad',
  espera: 'tiempos de espera',
  preferencial: 'atención preferencial',
};

const ConsejoSchema = z.object({
  resumen: z.string(),
  hacer: z.string(),
  contener: z.string(),
  solucionar: z.string(),
  reaccionar: z.string(),
  frase_sugerida: z.string(),
  evitar: z.array(z.string()),
  fuentes: z.array(z.string()),
});

export class ConsejeroClaude implements ConsejeroPort {
  readonly nombre: string;
  private readonly log = new Logger('IA');

  constructor(
    private readonly claude: ClienteIA,
    private readonly prompt: string,
    private readonly respaldo: ConsejeroPort,
  ) {
    this.nombre = `ia:${claude.modelo}`;
  }

  aconsejar(caso: string, docs: WikiDoc[]): Promise<Consejo> {
    const documentos = docs
      .map((d) => `<documento id="${d.id}" titulo="${d.titulo}" fuente="${d.fuente}">\n${d.contenido}\n</documento>`)
      .join('\n');
    const usuario = `<documentos>\n${documentos}\n</documentos>\n\n<caso_usuario>${caso.replace(/[<>]/g, '')}</caso_usuario>`;
    return conRespaldo(
      () => this.claude.generar(this.prompt, usuario, ConsejoSchema, 'low', 3000),
      () => this.respaldo.aconsejar(caso, docs),
      (err) => this.log.warn(`Consejero: Claude falló (${(err as Error).message})`),
    );
  }
}
