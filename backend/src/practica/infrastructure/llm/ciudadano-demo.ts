import { contarPalabras, normalizar } from '../../../shared/domain/tipos';
import { Conversacion } from '../../domain/entities/conversacion';
import { CiudadanoIAPort, RespuestaCiudadano } from '../../domain/ports/out';
import { contiene, esPregunta, LEXICO } from '../../domain/services/lexico';

/**
 * Ciudadano simulado sin IA: reglas deterministas a partir de la ficha y sus pistas_demo.
 * Sirve para la demo sin red, para las pruebas automáticas y como respaldo si Claude falla.
 */
export class CiudadanoDemo implements CiudadanoIAPort {
  readonly nombre = 'demo';

  async responder(conv: Conversacion): Promise<RespuestaCiudadano> {
    const ficha = conv.ficha;
    const pistas = ficha.pistas_demo ?? { hechos: [], solucion: [] };
    const texto = conv.ultimoServidor();
    const t = normalizar(texto);

    let delta = 0;
    const causas: string[] = [];
    const empatia = contiene(t, LEXICO.empatia);
    if (empatia) delta -= 2;
    if (contiene(t, LEXICO.pasos)) delta -= 1;
    if (contiene(t, LEXICO.jerga)) { delta += 2; causas.push('jerga'); }
    if (contiene(t, LEXICO.apelativos)) { delta += 2; causas.push('apelativo'); }
    if (contiene(t, LEXICO.culpa)) { delta += 2; causas.push('culpa'); }
    if (contiene(t, LEXICO.transferenciaSeca)) { delta += 2; causas.push('transferencia'); }
    if (contarPalabras(t) < 4 && !esPregunta(t)) { delta += 1; causas.push('seco'); }

    // Pasos de la solución que el servidor acaba de cubrir.
    let nuevos = 0;
    pistas.solucion.forEach((claves, i) => {
      if (!conv.pasosCubiertos.has(i) && claves.some((c) => t.includes(normalizar(c)))) {
        conv.pasosCubiertos.add(i);
        nuevos++;
      }
    });
    delta -= nuevos;

    // Cambio de ánimo programado en la ficha (p. ej., al enterarse de un requisito inesperado).
    let especial: string | undefined;
    if (pistas.cambio_animo && conv.turnosServidor() === pistas.cambio_animo.en_turno) {
      delta += pistas.cambio_animo.sube;
      especial = pistas.cambio_animo.dice;
    }

    // Hechos ocultos: solo si el servidor pregunta algo relacionado.
    const hechosRevelados: string[] = [];
    let revelado: string | undefined;
    if (esPregunta(texto)) {
      const idx = pistas.hechos.findIndex(
        (h, i) => !conv.hechosRevelados.has(i) && h.claves.some((c) => t.includes(normalizar(c))),
      );
      if (idx >= 0) {
        conv.hechosRevelados.add(idx);
        revelado = pistas.hechos[idx].dice;
        if (ficha.hechos_ocultos[idx]) hechosRevelados.push(ficha.hechos_ocultos[idx]);
      }
    }

    delta = Math.max(-3, Math.min(3, delta));
    const emocion = Math.max(0, Math.min(10, conv.emocion + delta));
    const resuelto = pistas.solucion.length > 0 && conv.pasosCubiertos.size >= pistas.solucion.length && emocion <= 6;

    if (emocion >= 10) {
      return { mensaje: '¡Ya no más! Así no se puede. Voy a poner una queja.', emocion, hechosRevelados, termino: true, motivo: 'perdio_paciencia' };
    }
    if (resuelto) {
      return { mensaje: 'Listo, ahora sí me quedó claro. Muchas gracias por la paciencia.', emocion, hechosRevelados, termino: true, motivo: 'resuelto' };
    }

    const partes: string[] = [];
    if (especial) partes.push(especial);
    if (revelado) partes.push(revelado);
    if (!partes.length) {
      if (delta > 0) partes.push(REACCION[causas[0] ?? 'seco']);
      else if (nuevos > 0) partes.push(emocion <= 4 ? 'Ah, bueno, eso me sirve.' : 'Bueno... ¿y entonces qué más tengo que hacer?');
      else if (empatia) partes.push('Gracias por entenderme. ¿Qué tengo que hacer?');
      else partes.push(emocion >= 7 ? 'No me está resolviendo nada.' : '¿Y qué más necesito saber?');
    }
    return { mensaje: partes.join(' '), emocion, hechosRevelados, termino: false };
  }
}

const REACCION: Record<string, string> = {
  jerga: '¿Cómo así? No le entiendo esas palabras.',
  apelativo: 'Por favor no me hable así.',
  culpa: 'No me eche la culpa a mí, yo solo quiero resolver esto.',
  transferencia: '¿Entonces a dónde voy? Nadie me da una respuesta clara.',
  seco: '¿Y? ¿Me va a ayudar o no?',
};
