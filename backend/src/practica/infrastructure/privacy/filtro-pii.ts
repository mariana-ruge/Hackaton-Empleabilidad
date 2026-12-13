import { FiltroPiiPort } from '../../domain/ports/out';

/**
 * Filtro de datos personales (Ley 1581) que se aplica ANTES de enviar texto a la IA:
 * correos, celulares, teléfonos fijos, cédulas y nombres presentados ("me llamo ...").
 * Los números de radicado (2026-44812) no se tocan: no son datos personales.
 */
const REGLAS: Array<{ tipo: string; patron: RegExp; reemplazo: string | ((...m: string[]) => string) }> = [
  { tipo: 'correo', patron: /[\w.+-]+@[\w-]+\.[\w.-]+/g, reemplazo: '[CORREO]' },
  { tipo: 'celular', patron: /(\+?57[\s-]?)?\b3\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/g, reemplazo: '[TELÉFONO]' },
  { tipo: 'telefono', patron: /\b(601|60\d)[\s-]?\d{3}[\s-]?\d{4}\b/g, reemplazo: '[TELÉFONO]' },
  { tipo: 'cedula', patron: /\b(c\.?\s?c\.?|cédula|cedula|documento)?\s*(n[o°º.]*\s*)?\d{1,3}(\.\d{3}){2,3}\b|\b\d{7,10}\b/gi, reemplazo: '[DOCUMENTO]' },
  {
    tipo: 'nombre',
    patron: /\b([Mm]e llamo|[Mm]i nombre es|[Ss]oy(?: el señor| la señora)?|[Ss]e llama|[Ss]eñora|[Ss]eñor|[Dd]on|[Dd]oña)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)(\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?/g,
    reemplazo: (_m: string, intro: string) => `${intro} [NOMBRE]`,
  },
];

export class FiltroPii implements FiltroPiiPort {
  filtrar(texto: string): { texto: string; hallazgos: string[] } {
    const hallazgos: string[] = [];
    let limpio = texto;
    for (const r of REGLAS) {
      limpio = limpio.replace(r.patron, (...m: string[]) => {
        hallazgos.push(r.tipo);
        return typeof r.reemplazo === 'string' ? r.reemplazo : r.reemplazo(...m);
      });
    }
    return { texto: limpio, hallazgos };
  }
}
