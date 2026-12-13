import { WikiDoc } from './wiki';

export interface EnlaceInstitucion {
  entidad: string;
  url: string;
}

/** Consejo para un caso difícil, organizado por los 4 ejes del Modelo de Servicio. */
export interface Consejo {
  resumen: string;
  hacer: string;
  contener: string;
  solucionar: string;
  reaccionar: string;
  frase_sugerida: string;
  evitar: string[];
  /** ids de documentos del wiki usados. */
  fuentes: string[];
  enlaces?: EnlaceInstitucion[];
}

export interface ConsejeroPort {
  readonly nombre: string;
  aconsejar(caso: string, docs: WikiDoc[]): Promise<Consejo>;
}

export const CONSEJERO = Symbol('CONSEJERO');

export const SIN_FUENTE_TRAMITE =
  'Confirma el procedimiento exacto con tu enlace de entidad antes de dar requisitos o plazos.';

/** Directorio oficial verificado (solo portales institucionales reales, cero URLs inventadas). */
const DIRECTORIO_INSTITUCIONES: Array<{ patron: RegExp; entidad: string; url: string }> = [
  { patron: /\b(adres|bdua|eps|afiliaci[oó]n)\b/i, entidad: 'ADRES — Consulta tu EPS (BDUA)', url: 'https://www.adres.gov.co/consulte-su-eps' },
  { patron: /\b(secretar[ií]a.{0,15}salud|salud capital|r[eé]gimen subsidiado)\b/i, entidad: 'Secretaría Distrital de Salud', url: 'https://www.saludcapital.gov.co' },
  { patron: /\b(integraci[oó]n social|sdis|habitante de calle|refugio)\b/i, entidad: 'Secretaría Distrital de Integración Social', url: 'https://www.integracionsocial.gov.co' },
  { patron: /\b(movilidad|comparendo|comparendos|tr[aá]nsito)\b/i, entidad: 'Secretaría Distrital de Movilidad', url: 'https://www.movilidadbogota.gov.co' },
  { patron: /\b(hacienda|predial|impuesto|impuestos)\b/i, entidad: 'Secretaría Distrital de Hacienda', url: 'https://www.haciendabogota.gov.co' },
  { patron: /\b(secretar[ií]a.{0,15}educaci[oó]n|matr[ií]cula|colegio p[uú]blico)\b/i, entidad: 'Secretaría de Educación del Distrito', url: 'https://www.educacionbogota.edu.co' },
  { patron: /\b(secretar[ií]a.{0,15}mujer|l[ií]nea p[uú]rpura|violencia de g[eé]nero)\b/i, entidad: 'Secretaría Distrital de la Mujer', url: 'https://www.sdmujer.gov.co' },
  { patron: /\b(supercade|red cade|\bcade\b|l[ií]nea 195)\b/i, entidad: 'Red CADE / Guía de Trámites Bogotá', url: 'https://guiatramitesyservicios.bogota.gov.co' },
  { patron: /\b(bogot[aá] te escucha|sdqs|pqrsd|pqrs)\b/i, entidad: 'Bogotá Te Escucha (SDQS / PQRSD)', url: 'https://bogota.gov.co/sdqs/' },
  { patron: /\b(registradur[ií]a|c[eé]dula|duplicado|registro civil)\b/i, entidad: 'Registraduría Nacional del Estado Civil', url: 'https://www.registraduria.gov.co' },
  { patron: /\b(v[ií]ctima|v[ií]ctimas|unidad para las v[ií]ctimas|ruv|conflicto armado)\b/i, entidad: 'Unidad para las Víctimas', url: 'https://www.unidadvictimas.gov.co' },
  { patron: /\b(migraci[oó]n colombia|migrante|ppt|permiso por protecci[oó]n temporal)\b/i, entidad: 'Migración Colombia', url: 'https://www.migracioncolombia.gov.co' },
  { patron: /\b(sisb[eé]n|encuesta sisb[eé]n)\b/i, entidad: 'Sisbén — Consulta y Trámites', url: 'https://www.sisben.gov.co' },
  { patron: /\b(icbf|bienestar familiar)\b/i, entidad: 'ICBF — Instituto Colombiano de Bienestar Familiar', url: 'https://www.icbf.gov.co' },
  { patron: /\b(personer[ií]a)\b/i, entidad: 'Personería de Bogotá', url: 'https://www.personeriabogota.gov.co' },
  { patron: /\b(defensor[ií]a del pueblo)\b/i, entidad: 'Defensoría del Pueblo', url: 'https://www.defensoria.gov.co' },
  { patron: /\b(fiscal[ií]a)\b/i, entidad: 'Fiscalía General de la Nación', url: 'https://www.fiscalia.gov.co' },
  { patron: /\b(polic[ií]a|l[ií]nea 123|\b123\b)\b/i, entidad: 'Policía Nacional de Colombia (Línea 123)', url: 'https://www.policia.gov.co' },
];

/** Extrae enlaces oficiales verificados según las instituciones mencionadas en el caso o consejo. */
export function extraerEnlacesInstituciones(texto: string): EnlaceInstitucion[] {
  const encontrados: EnlaceInstitucion[] = [];
  const vistos = new Set<string>();
  for (const item of DIRECTORIO_INSTITUCIONES) {
    if (item.patron.test(texto) && !vistos.has(item.url)) {
      vistos.add(item.url);
      encontrados.push({ entidad: item.entidad, url: item.url });
    }
  }
  return encontrados.slice(0, 6);
}

/** La IA solo puede citar documentos que se le entregaron. */
export function validarConsejo(c: Consejo, docs: WikiDoc[]): Consejo {
  const ids = new Set(docs.map((d) => d.id));
  return { ...c, fuentes: [...new Set(c.fuentes.filter((f) => ids.has(f)))], evitar: c.evitar.slice(0, 4) };
}
