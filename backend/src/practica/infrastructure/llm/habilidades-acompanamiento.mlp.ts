import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import { resolverRutaContent } from '../../../shared/infrastructure/datos-sinteticos.store';
import { detectarTratoHostil } from '../../domain/lenguaje-claro.service';

export interface HabilidadesAcompanamiento {
  escucha_activa: number;          // 0..100
  paciencia_y_calma: number;       // 0..100
  tolerancia_y_contencion: number; // 0..100
  acompanamiento_empatico: number; // 0..100
  comprension_profunda: number;    // 0..100
  calma_sin_prisa: number;         // 0..100 (inverso de ansiedad por soluciones rápidas)
  seguridad_y_control: number;     // 0..100 (seguridad en lo que sabe + control emocional)
}

export interface EvaluacionHabilidadesDesarrolladas {
  habilidades: HabilidadesAcompanamiento;
  perfilAcompanamiento:
    | 'Referente en seguridad serena, escucha y acompañamiento'
    | 'En desarrollo de paciencia y seguridad emocional'
    | 'Reforzar seguridad y control emocional (evitar duda o prisa)';
  habilidadesFortalecidas: string[];
  habilidadesPorDesarrollar: string[];
  alertaAnsiedadSolucionRapida: boolean;
  alertaInseguridad: boolean;
  recomendacionDesarrollo: string;
  entrenamiento: {
    muestras: number;
    epocas: number;
    lossFinal: number;
  };
}

interface MuestraDataset {
  texto: string;
  etiquetas: Record<keyof HabilidadesAcompanamiento, number>;
}

const CLAVES: Array<keyof HabilidadesAcompanamiento> = [
  'escucha_activa',
  'paciencia_y_calma',
  'tolerancia_y_contencion',
  'acompanamiento_empatico',
  'comprension_profunda',
  'calma_sin_prisa',
  'seguridad_y_control',
];

const ETIQUETAS_LEGIBLES: Record<keyof HabilidadesAcompanamiento, string> = {
  escucha_activa: 'Escucha activa',
  paciencia_y_calma: 'Paciencia y calma',
  tolerancia_y_contencion: 'Tolerancia y contención',
  acompanamiento_empatico: 'Acompañamiento empático',
  comprension_profunda: 'Comprensión profunda',
  calma_sin_prisa: 'Calma sin prisa',
  seguridad_y_control: 'Seguridad en el conocimiento y control emocional',
};

const LEX_CALMA = [
  'calma', 'tranquil', 'despacio', 'tómese su tiempo', 'tomese su tiempo',
  'sin afán', 'sin afan', 'no hay afán', 'no hay afan', 'paciencia', 'respire', 'paso a paso',
];
const LEX_ESCUCHA = [
  'escucho', 'escuchar', 'cuénteme', 'cuenteme', 'entiendo que', 'entendí bien',
  'entendi bien', 'permítame confirmar', 'permitame confirmar', 'qué ocurrió', 'que ocurrio', 'atención', 'atencion',
];
const LEX_ACOMPANAMIENTO = [
  'juntos', 'acompaño', 'acompano', 'estoy aquí', 'estoy aqui', 'estoy con usted',
  'no se preocupe', 'con gusto', 'directamente a usted', 'revisemos juntos', 'respeto plenamente',
];
const LEX_TOLERANCIA = [
  'lamento', 'comprendo', 'entiendo perfectamente', 'tiene toda la razón', 'tiene razon',
  'frustración', 'frustracion', 'molesto', 'estrés', 'estres', 'disculpe', 'agradezco', 'sin prejuicios',
];
const LEX_COMPRENSION = [
  'necesidad', 'preocupa', 'detalle', 'confirmar', 'horario', 'cómodo', 'comodo',
  'entiende', 'quedó claro', 'quedo claro', 'antes de darle', 'asegurarme',
];
const LEX_PRISA = [
  'rápido', 'rapido', 'de una vez', 'siguiente turno', 'siguiente por favor',
  'mucha gente', 'otros chats', 'para acabar', 'no hace falta', 'listo,', 'vuelva otro día', 'vuelva otro dia',
];
const LEX_DEFENSIVO = [
  'no es mi culpa', 'no es aquí', 'no es aqui', 'no insista', 'no puedo hacer nada',
  'no se altere', 'no es mi problema', 'de malas', 'cállese', 'callese', 'me pone nervioso',
  'lárguese', 'larguese', 'váyase', 'vayase', 'no me importa', 'no joda', 'idiota', 'estúpido', 'estupido', 'bobo', 'tonto', 'inútil', 'inutil', 'fastidioso', 'cansón', 'canson',
];
const LEX_SEGURIDAD = [
  'con seguridad', 'total seguridad', 'con certeza', 'ruta exacta', 'paso exacto',
  'le aseguro', 'le garantizo', 'conozco bien', 'tenga la seguridad', 'mantengo el control',
  'solución clara', 'solucion clara', 'total claridad', 'son exactamente los mismos',
];
const LEX_INSEGURIDAD = [
  'no sé', 'no se', 'no estoy seguro', 'no estoy segura', 'no tengo idea',
  'creo que', 'tal vez', 'supongo que', 'me toca preguntar', 'en otra oficina',
];

function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-Math.max(-15, Math.min(15, x))));
}

function crearMatriz(filas: number, cols: number, semilla: number): number[][] {
  let s = semilla >>> 0;
  const esc = Math.sqrt(2 / (filas + cols));
  return Array.from({ length: filas }, () =>
    Array.from({ length: cols }, () => {
      s = (1664525 * s + 1013904223) >>> 0;
      return ((s / 0xffffffff) * 2 - 1) * esc;
    }),
  );
}

/**
 * Red Neuronal Supervisada (12 -> 20 -> 7 Sigmoid) entrenada con Backpropagation real
 * sobre `content/datasets/acompanamiento-empatico.json` (v2.0 con validación psicológica:
 * seguridad en lo que sabe + control emocional que tranquiliza al ciudadano + enfoque diferencial).
 */
@Injectable()
export class ModeloHabilidadesAcompanamiento {
  private readonly logger = new Logger(ModeloHabilidadesAcompanamiento.name);
  private readonly w1: number[][] = crearMatriz(20, 12, 911);
  private readonly b1: number[] = new Array<number>(20).fill(0);
  private readonly w2: number[][] = crearMatriz(7, 20, 912);
  private readonly b2: number[] = new Array<number>(7).fill(0);

  muestrasEntrenadas: number;
  versionModelo = 'v2.0';
  readonly epocas = 200;
  lossFinal: number;
  private readonly muestrasBase: MuestraDataset[];

  constructor() {
    const raw = JSON.parse(
      fs.readFileSync(resolverRutaContent('datasets', 'acompanamiento-empatico.json'), 'utf8'),
    );
    this.muestrasBase = [...raw.muestras];
    this.muestrasEntrenadas = this.muestrasBase.length;
    this.lossFinal = this.entrenarBackprop(this.muestrasBase, this.epocas, 0.25);
    this.logger.log(
      `ModeloHabilidadesAcompanamiento ${this.versionModelo} entrenado (${this.muestrasEntrenadas} muestras, ${this.epocas} épocas, MSE loss=${this.lossFinal})`,
    );
  }

  /**
   * Reentrena el modelo neuronal en caliente (Backpropagation SGD) incorporando nuevas muestras
   * validadas por la Dirección de Calidad, psicólogos o líderes de entidad.
   */
  reentrenar(nuevasMuestras: Array<{ texto: string; perfil: 'referente' | 'ansioso' | 'inseguro' }>, epocas = 120) {
    const inicio = performance.now();
    const lossAnterior = this.lossFinal;

    const plantillas: Record<'referente' | 'ansioso' | 'inseguro', MuestraDataset['etiquetas']> = {
      referente: {
        escucha_activa: 0.94,
        paciencia_y_calma: 0.95,
        tolerancia_y_contencion: 0.95,
        acompanamiento_empatico: 0.94,
        comprension_profunda: 0.93,
        calma_sin_prisa: 0.95,
        seguridad_y_control: 0.96,
      },
      ansioso: {
        escucha_activa: 0.15,
        paciencia_y_calma: 0.12,
        tolerancia_y_contencion: 0.18,
        acompanamiento_empatico: 0.12,
        comprension_profunda: 0.16,
        calma_sin_prisa: 0.08,
        seguridad_y_control: 0.22,
      },
      inseguro: {
        escucha_activa: 0.25,
        paciencia_y_calma: 0.3,
        tolerancia_y_contencion: 0.28,
        acompanamiento_empatico: 0.22,
        comprension_profunda: 0.2,
        calma_sin_prisa: 0.3,
        seguridad_y_control: 0.06,
      },
    };

    for (const nm of nuevasMuestras) {
      if (nm.texto.trim().length >= 8) {
        this.muestrasBase.push({ texto: nm.texto.trim(), etiquetas: plantillas[nm.perfil] });
      }
    }

    this.muestrasEntrenadas = this.muestrasBase.length;
    this.lossFinal = this.entrenarBackprop(this.muestrasBase, epocas, 0.2);

    const minor = Number(this.versionModelo.split('.')[1] ?? '0') + 1;
    this.versionModelo = `v2.${minor}`;

    return {
      versionModelo: this.versionModelo,
      muestrasTotales: this.muestrasEntrenadas,
      epocasEjecutadas: epocas,
      lossAnterior,
      lossNuevo: this.lossFinal,
      tiempoMs: Number((performance.now() - inicio).toFixed(2)),
    };
  }

  extraerFeatures(texto: string, turnosServidor = 2, puntajeProsodia?: number): number[] {
    const lower = texto.toLowerCase();
    const contar = (lista: string[]) => lista.filter((k) => lower.includes(k)).length;
    const preguntas = (texto.match(/\?/g) ?? []).length;
    const palabras = texto.trim().split(/\s+/).filter(Boolean).length;

    return [
      Math.min(1, contar(LEX_CALMA) / 2),
      Math.min(1, contar(LEX_ESCUCHA) / 2),
      Math.min(1, contar(LEX_ACOMPANAMIENTO) / 2),
      Math.min(1, contar(LEX_TOLERANCIA) / 2),
      Math.min(1, contar(LEX_COMPRENSION) / 2),
      Math.min(1, contar(LEX_PRISA) / 1.5),
      Math.min(1, contar(LEX_DEFENSIVO) / 1.5),
      Math.min(1, contar(LEX_SEGURIDAD) / 1.5),
      Math.min(1, contar(LEX_INSEGURIDAD) / 1.5),
      Math.min(1, preguntas / 2),
      Math.min(1, palabras / 35),
      typeof puntajeProsodia === 'number'
        ? puntajeProsodia / 4
        : Math.min(1, turnosServidor / 3),
    ];
  }

  private forward(x: number[]): { h: number[]; y: number[] } {
    const h = this.w1.map((fila, i) => {
      let z = this.b1[i];
      for (let j = 0; j < x.length; j++) z += fila[j] * x[j];
      return sigmoid(z);
    });
    const y = this.w2.map((fila, i) => {
      let z = this.b2[i];
      for (let j = 0; j < h.length; j++) z += fila[j] * h[j];
      return sigmoid(z);
    });
    return { h, y };
  }

  private entrenarBackprop(muestras: MuestraDataset[], epocas: number, lr: number): number {
    let mse = 0;
    for (let ep = 0; ep < epocas; ep++) {
      let sumErr = 0;
      for (const m of muestras) {
        const x = this.extraerFeatures(m.texto, 2);
        const target = CLAVES.map((k) => m.etiquetas[k]);
        const { h, y } = this.forward(x);

        const deltaOut = y.map((yi, k) => {
          const err = yi - target[k];
          sumErr += err * err;
          return err * yi * (1 - yi);
        });

        const deltaH = h.map((hi, i) => {
          let s = 0;
          for (let k = 0; k < 7; k++) s += deltaOut[k] * this.w2[k][i];
          return s * hi * (1 - hi);
        });

        for (let k = 0; k < 7; k++) {
          this.b2[k] -= lr * deltaOut[k];
          for (let i = 0; i < 20; i++) {
            this.w2[k][i] -= lr * deltaOut[k] * h[i];
          }
        }
        for (let i = 0; i < 20; i++) {
          this.b1[i] -= lr * deltaH[i];
          for (let j = 0; j < 12; j++) {
            this.w1[i][j] -= lr * deltaH[i] * x[j];
          }
        }
      }
      mse = sumErr / (muestras.length * 7);
    }
    return Number(mse.toFixed(5));
  }

  evaluarConversacion(
    mensajesServidor: string[],
    puntajeProsodiaPromedio?: number,
    opciones?: { tratoHostil?: boolean; satisfaccionFinal?: number },
  ): EvaluacionHabilidadesDesarrolladas {
    const textoTotal = mensajesServidor.join(' ').trim();

    if (mensajesServidor.length === 0 || textoTotal.length < 10) {
      return {
        habilidades: {
          escucha_activa: 0,
          paciencia_y_calma: 0,
          tolerancia_y_contencion: 0,
          acompanamiento_empatico: 0,
          comprension_profunda: 0,
          calma_sin_prisa: 0,
          seguridad_y_control: 0,
        },
        perfilAcompanamiento: 'Reforzar seguridad y control emocional (evitar duda o prisa)',
        habilidadesFortalecidas: [],
        habilidadesPorDesarrollar: CLAVES.map((k) => ETIQUETAS_LEGIBLES[k]),
        alertaAnsiedadSolucionRapida: true,
        alertaInseguridad: true,
        recomendacionDesarrollo:
          'No hubo intervenciones suficientes en la conversación. Responde al menos 2 turnos al ciudadano para medir tus habilidades con precisión.',
        entrenamiento: {
          muestras: this.muestrasEntrenadas,
          epocas: this.epocas,
          lossFinal: this.lossFinal,
        },
      };
    }

    const tratoHostil = Boolean(opciones?.tratoHostil) || detectarTratoHostil(mensajesServidor).hostil;
    const x = this.extraerFeatures(textoTotal, mensajesServidor.length, puntajeProsodiaPromedio);
    const { y } = this.forward(x);

    const factorSatisfaccion =
      !tratoHostil && typeof opciones?.satisfaccionFinal === 'number' && opciones.satisfaccionFinal <= 25
        ? 0.35 + (Math.max(0, opciones.satisfaccionFinal) / 100) * 0.65
        : 1;

    const escalar = (v: number, topeHostil: number) => {
      const base = Math.round(v * 100 * factorSatisfaccion);
      return tratoHostil ? Math.min(base, topeHostil) : base;
    };

    const habilidades: HabilidadesAcompanamiento = {
      escucha_activa: escalar(y[0], 18),
      paciencia_y_calma: escalar(y[1], 15),
      tolerancia_y_contencion: escalar(y[2], 10),
      acompanamiento_empatico: escalar(y[3], 10),
      comprension_profunda: escalar(y[4], 18),
      calma_sin_prisa: escalar(y[5], 20),
      seguridad_y_control: escalar(y[6], 15),
    };

    const entradas = CLAVES.map((k) => ({ clave: k, valor: habilidades[k] }));
    const habilidadesFortalecidas = entradas
      .filter((e) => e.valor >= 65)
      .sort((a, b) => b.valor - a.valor)
      .map((e) => ETIQUETAS_LEGIBLES[e.clave]);

    const habilidadesPorDesarrollar = entradas
      .filter((e) => e.valor < 65)
      .sort((a, b) => a.valor - b.valor)
      .map((e) => ETIQUETAS_LEGIBLES[e.clave]);

    const alertaAnsiedadSolucionRapida =
      tratoHostil ||
      habilidades.calma_sin_prisa < 50 ||
      (mensajesServidor.length <= 1 && habilidades.escucha_activa < 55);
    const alertaInseguridad = tratoHostil || habilidades.seguridad_y_control < 50;

    const promedio = entradas.reduce((s, e) => s + e.valor, 0) / entradas.length;
    const perfilAcompanamiento =
      promedio >= 75 && !alertaAnsiedadSolucionRapida && !alertaInseguridad
        ? 'Referente en seguridad serena, escucha y acompañamiento'
        : alertaInseguridad || alertaAnsiedadSolucionRapida
          ? 'Reforzar seguridad y control emocional (evitar duda o prisa)'
          : 'En desarrollo de paciencia y seguridad emocional';

    const recomendacionDesarrollo = tratoHostil
      ? 'Se detectó lenguaje hostil o irrespetuoso. En atención ciudadana el trato digno y el control emocional son obligatorios: escucha sin descalificar, valida la emoción y orienta con respeto.'
      : alertaInseguridad
        ? 'Muestra mayor seguridad en lo que sabes y control emocional: evita frases de duda ("no sé", "tal vez") porque esa seguridad es lo que tranquiliza al ciudadano.'
        : alertaAnsiedadSolucionRapida
          ? 'Antes de buscar una solución rápida, haz una pausa, escucha y confirma que entendiste su necesidad real.'
          : habilidadesPorDesarrollar.length > 0
            ? `Sigue fortaleciendo: ${habilidadesPorDesarrollar.slice(0, 2).join(' y ')}.`
            : 'Excelente balance: tu seguridad, control emocional y paciencia tranquilizan al ciudadano.';

    return {
      habilidades,
      perfilAcompanamiento,
      habilidadesFortalecidas,
      habilidadesPorDesarrollar,
      alertaAnsiedadSolucionRapida,
      alertaInseguridad,
      recomendacionDesarrollo,
      entrenamiento: {
        muestras: this.muestrasEntrenadas,
        epocas: this.epocas,
        lossFinal: this.lossFinal,
      },
    };
  }
}
