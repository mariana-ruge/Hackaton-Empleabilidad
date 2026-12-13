import { WikiDoc } from './wiki';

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
}

export interface ConsejeroPort {
  readonly nombre: string;
  aconsejar(caso: string, docs: WikiDoc[]): Promise<Consejo>;
}

export const CONSEJERO = Symbol('CONSEJERO');

export const SIN_FUENTE_TRAMITE =
  'Confirma el procedimiento exacto con tu enlace de entidad antes de dar requisitos o plazos.';

/** La IA solo puede citar documentos que se le entregaron. */
export function validarConsejo(c: Consejo, docs: WikiDoc[]): Consejo {
  const ids = new Set(docs.map((d) => d.id));
  return { ...c, fuentes: [...new Set(c.fuentes.filter((f) => ids.has(f)))], evitar: c.evitar.slice(0, 4) };
}
