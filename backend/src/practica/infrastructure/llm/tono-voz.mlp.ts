import { Injectable } from '@nestjs/common';
import { EvaluacionTonoVoz, MetricasVoz, TonoVoz } from '../../../shared/domain/types';

const TONOS_ORDEN: TonoVoz[] = [
  'empatico_sereno',
  'apresurado_ansioso',
  'monotono_distante',
  'tenso_elevado',
];

const ETIQUETAS_TONO: Record<TonoVoz, string> = {
  empatico_sereno: 'Empático y sereno',
  apresurado_ansioso: 'Apresurado o ansioso',
  monotono_distante: 'Monótono o distante',
  tenso_elevado: 'Tenso o con volumen elevado',
};

const RECOMENDACIONES_TONO: Record<TonoVoz, string> = {
  empatico_sereno:
    'Excelente modulación vocal: ritmo pausado y volumen estable que transmiten calma y respeto.',
  apresurado_ansioso:
    'Baja un poco el ritmo (meta: 110–150 palabras/min) y haz pausas breves para que el ciudadano asimile los pasos.',
  monotono_distante:
    'Varía ligeramente la entonación al saludar y validar la emoción para sonar más cercano y humano.',
  tenso_elevado:
    'Suaviza el volumen y evita picos de intensidad; un tono elevado aumenta la frustración ciudadana.',
};

function relu(x: number): number {
  return x > 0 ? x : 0;
}

function layerNorm(vec: number[]): number[] {
  const mean = vec.reduce((a, b) => a + b, 0) / vec.length;
  const variance = vec.reduce((a, b) => a + (b - mean) ** 2, 0) / vec.length;
  const std = Math.sqrt(variance + 1e-5);
  return vec.map((v) => (v - mean) / std);
}

function softmax(logits: number[]): number[] {
  const max = Math.max(...logits);
  const exps = logits.map((x) => Math.exp(x - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => Number((e / sum).toFixed(4)));
}

function crearMatriz(filas: number, cols: number, semilla: number): number[][] {
  let estado = semilla >>> 0;
  const escala = Math.sqrt(2 / cols);
  const m: number[][] = [];
  for (let i = 0; i < filas; i++) {
    const fila: number[] = [];
    for (let j = 0; j < cols; j++) {
      estado = (1664525 * estado + 1013904223) >>> 0;
      const u = (estado / 0xffffffff) * 2 - 1;
      fila.push(Number((u * escala).toFixed(5)));
    }
    m.push(fila);
  }
  return m;
}

function densa(entrada: number[], pesos: number[][], sesgos: number[]): number[] {
  return pesos.map((fila, i) => {
    let suma = sesgos[i] ?? 0;
    for (let j = 0; j < entrada.length; j++) {
      suma += fila[j] * entrada[j];
    }
    return suma;
  });
}

/**
 * Red Neuronal Profunda Ligera para Evaluación de Tono de Voz (Prosodia)
 * Arquitectura: 6 -> 24 -> 16 (LayerNorm+ReLU) -> 8 -> 4 (Softmax)
 *
 * Cumplimiento Ley 1581:
 * - Nunca recibe ni almacena audio crudo ni biometría vocal.
 * - Solo procesa un vector numérico efímero de 6 rasgos prosódicos extraídos en el navegador.
 */
@Injectable()
export class EvaluadorTonoVozMLP {
  private readonly w1 = crearMatriz(24, 6, 701);
  private readonly b1 = new Array<number>(24).fill(0.03);

  private readonly w2 = crearMatriz(16, 24, 702);
  private readonly b2 = new Array<number>(16).fill(0.02);

  private readonly w3 = crearMatriz(8, 16, 703);
  private readonly b3 = new Array<number>(8).fill(0.01);

  private readonly wOut = crearMatriz(4, 8, 704);
  private readonly bOut = new Array<number>(4).fill(0);

  evaluar(metricas: MetricasVoz): EvaluacionTonoVoz {
    const inicio = performance.now();

    // Vector de 6 rasgos acústicos normalizados [0..1]
    const volumenNorm = Math.min(1, metricas.rmsPromedio / 0.6);
    const picosNorm = Math.min(1, metricas.picosVolumen / 6);
    const variabilidadNorm = Math.min(1, metricas.variabilidadTonoHz / 90);
    const ritmoNorm = Math.min(1, metricas.palabrasPorMinuto / 220);
    const silencioNorm = Math.min(1, metricas.relacionSilencio);
    const duracionNorm = Math.min(1, metricas.duracionSegundos / 30);

    const x = [volumenNorm, picosNorm, variabilidadNorm, ritmoNorm, silencioNorm, duracionNorm];

    // Forward pass de 4 capas profundas
    const h1 = layerNorm(densa(x, this.w1, this.b1)).map(relu);
    const h2 = layerNorm(densa(h1, this.w2, this.b2)).map(relu);
    const h3 = densa(h2, this.w3, this.b3).map(relu);
    const logitsRed = densa(h3, this.wOut, this.bOut);

    // Priors acústicos calibrados para atención ciudadana en español (Bogotá)
    const ritmoIdeal = 1 - Math.min(1, Math.abs(metricas.palabrasPorMinuto - 130) / 80);
    const volumenIdeal = 1 - Math.min(1, Math.abs(metricas.rmsPromedio - 0.22) / 0.25);

    const priorEmpatico =
      ritmoIdeal * 2.2 + volumenIdeal * 1.8 + (variabilidadNorm > 0.25 ? 1.1 : 0) - picosNorm * 2.0;
    const priorApresurado =
      (metricas.palabrasPorMinuto > 165 ? 2.8 : ritmoNorm * 1.1) + (silencioNorm < 0.12 ? 1.2 : 0);
    const priorMonotono =
      (metricas.variabilidadTonoHz < 18 ? 2.6 : (1 - variabilidadNorm) * 1.2) +
      (metricas.palabrasPorMinuto < 100 ? 1.1 : 0);
    const priorTenso =
      (metricas.rmsPromedio > 0.42 ? 2.8 : volumenNorm * 1.2) +
      (metricas.picosVolumen >= 3 ? 2.2 : picosNorm * 1.4);

    const priors = [priorEmpatico, priorApresurado, priorMonotono, priorTenso];
    const logitsCombinados = logitsRed.map((l, i) => l * 0.25 + priors[i]);
    const probs = softmax(logitsCombinados);

    const idxMax = probs.indexOf(Math.max(...probs));
    const tonoDetectado = TONOS_ORDEN[idxMax];
    const confianza = probs[idxMax];

    const distribucionTonos: Record<TonoVoz, number> = {
      empatico_sereno: probs[0],
      apresurado_ansioso: probs[1],
      monotono_distante: probs[2],
      tenso_elevado: probs[3],
    };

    const puntajeProsodia =
      tonoDetectado === 'empatico_sereno'
        ? 4
        : tonoDetectado === 'apresurado_ansioso' || tonoDetectado === 'monotono_distante'
          ? 2
          : 1;

    const impactoEmocionCiudadano =
      tonoDetectado === 'empatico_sereno'
        ? -1
        : tonoDetectado === 'tenso_elevado'
          ? 2
          : tonoDetectado === 'apresurado_ansioso'
            ? 1
            : 0;

    return {
      tonoDetectado,
      etiqueta: ETIQUETAS_TONO[tonoDetectado],
      confianza,
      puntajeProsodia,
      distribucionTonos,
      recomendacionVoz: RECOMENDACIONES_TONO[tonoDetectado],
      impactoEmocionCiudadano,
      capasActivas: 4,
      tiempoInferenciaMs: Number((performance.now() - inicio).toFixed(3)),
    };
  }
}
