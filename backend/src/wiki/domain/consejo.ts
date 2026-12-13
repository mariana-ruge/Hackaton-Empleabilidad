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


/** Portal oficial de una institución (tabla contenido_item, tipo 'institucion'). */
export interface InstitucionDirectorio {
  entidad: string;
  url: string;
  patron: string;
  banderas: string;
}

/**
 * Extrae enlaces oficiales verificados según las instituciones mencionadas en el caso o consejo.
 * El directorio (solo portales institucionales reales) viene de la base, no del código.
 */
export function extraerEnlacesInstituciones(texto: string, directorio: InstitucionDirectorio[]): EnlaceInstitucion[] {
  const encontrados: EnlaceInstitucion[] = [];
  const vistos = new Set<string>();
  for (const item of directorio) {
    if (new RegExp(item.patron, item.banderas).test(texto) && !vistos.has(item.url)) {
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
