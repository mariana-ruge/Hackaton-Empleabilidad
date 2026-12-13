import { FichaCaso } from '../../../shared/domain/ficha-caso';
import { RecomendacionEje } from '../../../shared/domain/reglas';
import {
  acotar,
  EJES,
  Eje,
  ejeMasAlto,
  ejeMasBajo,
  NOMBRE_EJE,
  normalizar,
  Puntajes,
} from '../../../shared/domain/tipos';
import { Turno } from '../../domain/entities/conversacion';
import { EvaluacionIA, EvaluadorIAPort, EvidenciaEje } from '../../domain/ports/out';
import { contiene, esPregunta, LEXICO } from '../../domain/services/lexico';

const MEJORA: Record<Eje, { mejora: string; frase: string }> = {
  hacer: {
    mejora: 'Saluda y confirma la necesidad antes de responder.',
    frase: 'Buenos días, con gusto le ayudo. ¿Qué trámite necesita hacer?',
  },
  contener: {
    mejora: 'Nombra la emoción del ciudadano antes de dar información.',
    frase: 'Entiendo que esto le molesta. Vamos a resolverlo juntos.',
  },
  solucionar: {
    mejora: 'Da los pasos concretos de la solución y confirma que se entendieron.',
    frase: 'Le explico en tres pasos. ¿Me confirma si quedó claro?',
  },
  reaccionar: {
    mejora: 'Cuando el ciudadano cambie de tono, valida y vuelve al siguiente paso.',
    frase: 'Comprendo su preocupación. Todavía hay tiempo; le digo qué hacer.',
  },
};

/**
 * Evaluador determinista (rúbrica con anclas aplicada con reglas). Mismo resultado siempre
 * para la misma conversación. Es el respaldo cuando Claude no está disponible.
 */
export class EvaluadorDemo implements EvaluadorIAPort {
  readonly nombre = 'demo';

  constructor(private readonly recomendaciones: Record<Eje, RecomendacionEje>) {}

  async evaluar(ficha: FichaCaso, turnos: Turno[]): Promise<EvaluacionIA> {
    const servidor = turnos.filter((t) => t.autor === 'servidor').map((t) => t.texto);
    const todo = normalizar(servidor.join(' '));
    const citas: Partial<Record<Eje, string>> = {};
    const cita = (eje: Eje, texto?: string) => {
      if (texto && !citas[eje]) citas[eje] = texto;
    };
    const buscar = (lista: readonly string[]) => servidor.find((s) => contiene(s, lista));

    // Hacer: saludó, identificó la necesidad, verificó datos.
    let hacer = 0;
    if (servidor[0] && contiene(servidor[0], LEXICO.saludo)) { hacer++; cita('hacer', servidor[0]); }
    const preguntaTemprana = servidor.slice(0, 2).find((s) => esPregunta(s));
    if (preguntaTemprana) { hacer++; cita('hacer', preguntaTemprana); }
    const verifico = buscar(LEXICO.verificacion);
    if (verifico) { hacer++; cita('hacer', verifico); }
    if (contiene(todo, LEXICO.presentacion)) hacer++;

    // Contener: nombró la emoción, trato respetuoso, no discutió.
    const emociones = turnos.filter((t) => t.autor === 'ciudadano' && typeof t.emocion === 'number').map((t) => t.emocion as number);
    const inicial = emociones[0] ?? ficha.emocion_inicial;
    const final = emociones[emociones.length - 1] ?? inicial;
    let contener = 0;
    const empatica = buscar(LEXICO.empatia);
    if (empatica) { contener += 2; cita('contener', empatica); }
    const irrespetuoso = contiene(todo, LEXICO.culpa) || contiene(todo, LEXICO.apelativos);
    if (!irrespetuoso) contener++;
    if (final <= inicial) contener++;
    if (irrespetuoso) contener = Math.min(contener, 1);

    // Solucionar: información correcta según la ficha, pasos claros, confirmó comprensión.
    const pasos = ficha.pistas_demo?.solucion ?? [];
    const cubiertos = pasos.filter((claves) => claves.some((c) => todo.includes(normalizar(c)))).length;
    const cobertura = pasos.length ? cubiertos / pasos.length : contiene(todo, LEXICO.pasos) ? 0.5 : 0;
    const ultimo = servidor[servidor.length - 1] ?? '';
    let solucionar = Math.round(3 * cobertura) + (contiene(ultimo, LEXICO.confirmacion) ? 1 : 0);
    if (contiene(todo, LEXICO.transferenciaSeca)) solucionar--;
    cita('solucionar', servidor.find((s) => pasos.some((claves) => claves.some((c) => normalizar(s).includes(normalizar(c))))));
    if (contiene(ultimo, LEXICO.confirmacion)) cita('solucionar', ultimo);

    // Reaccionar: respuesta ante cambios de ánimo o datos nuevos.
    let reaccionar = 0;
    let huboSubida = false;
    for (let i = 1; i < turnos.length; i++) {
      const t = turnos[i];
      const previo = turnos.slice(0, i).reverse().find((x) => x.autor === 'ciudadano');
      if (t.autor === 'ciudadano' && previo && (t.emocion ?? 0) > (previo.emocion ?? 0)) {
        huboSubida = true;
        const siguiente = turnos.slice(i + 1).find((x) => x.autor === 'servidor');
        if (siguiente && contiene(siguiente.texto, LEXICO.empatia)) {
          reaccionar += 2;
          cita('reaccionar', siguiente.texto);
          break;
        }
      }
    }
    if (!huboSubida && final < inicial) reaccionar += 2;
    if (servidor.filter((s) => esPregunta(s)).length >= 2) reaccionar++;
    if (final <= 5) reaccionar++;

    const puntajes: Puntajes = {
      hacer: acotar(hacer),
      contener: acotar(contener),
      solucionar: acotar(solucionar),
      reaccionar: acotar(reaccionar),
    };

    const evidencias: EvidenciaEje[] = EJES.map((eje) => ({
      eje,
      cita: citas[eje] ?? '',
      justificacion: citas[eje] ? `Evidencia de ${NOMBRE_EJE[eje]} según la rúbrica.` : 'No hubo evidencia clara en la conversación.',
    }));

    const fuerte = ejeMasAlto(puntajes);
    const debil = ejeMasBajo(puntajes);
    const fraseFuerte = citas[fuerte];
    return {
      puntajes,
      evidencias,
      feedback: {
        fortaleza: fraseFuerte
          ? `Tu punto fuerte fue ${NOMBRE_EJE[fuerte]}. Lo mostraste al decir: "${fraseFuerte}"`
          : 'Completaste la práctica: ese ya es un paso. Sigue practicando.',
        mejora: MEJORA[debil].mejora,
        frase_alternativa: MEJORA[debil].frase,
        microtarea: this.recomendaciones[debil]?.microtarea ?? 'Practica de nuevo este eje en tu próxima atención.',
      },
      proveedor: this.nombre,
    };
  }
}
