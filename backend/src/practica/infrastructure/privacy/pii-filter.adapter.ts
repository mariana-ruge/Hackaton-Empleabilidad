import { Injectable } from '@nestjs/common';
import { PiiFilterPort } from '../../domain/ports';

const REGEX_CORREO = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const REGEX_CEDULA =
  /\b(?:c\.?c\.?|c[eé]dula|documento|n[uú]mero)\s*(?:no\.?|n[uú]mero|#|:)?\s*\d{6,11}\b/gi;
const REGEX_TELEFONO = /(?:\+57\s*)?(?:3\d{2}[\s-]?\d{3}[\s-]?\d{4}|\b\d{7,10}\b)/g;
const REGEX_NOMBRE =
  /\b(?:me llamo|mi nombre es|soy el se[ñn]or|soy la se[ñn]ora)\s+([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/g;

@Injectable()
export class PiiFilterAdapter implements PiiFilterPort {
  filtrar(texto: string): { textoLimpio: string; hallazgos: string[] } {
    const hallazgos: string[] = [];
    let limpio = texto;

    if (REGEX_CORREO.test(limpio)) {
      hallazgos.push('correo');
      limpio = limpio.replace(REGEX_CORREO, '[CORREO_REDACTADO]');
    }
    if (REGEX_CEDULA.test(limpio)) {
      hallazgos.push('documento');
      limpio = limpio.replace(REGEX_CEDULA, '[DOCUMENTO_REDACTADO]');
    }
    if (REGEX_TELEFONO.test(limpio)) {
      hallazgos.push('telefono_o_numero');
      limpio = limpio.replace(REGEX_TELEFONO, '[NUMERO_REDACTADO]');
    }
    if (REGEX_NOMBRE.test(limpio)) {
      hallazgos.push('nombre');
      limpio = limpio.replace(REGEX_NOMBRE, (match, nombre) =>
        match.replace(nombre, '[NOMBRE_REDACTADO]'),
      );
    }
    return { textoLimpio: limpio, hallazgos };
  }
}
