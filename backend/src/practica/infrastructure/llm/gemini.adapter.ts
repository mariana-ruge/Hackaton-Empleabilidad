import * as fs from 'fs';
import { z } from 'zod';
import {
  EvaluacionHibrida,
  EvaluacionHibridaSchema,
  FichaCaso,
  MetricasLenguajeClaro,
  RespuestaAsistente,
  RespuestaAsistenteSchema,
  RespuestaCiudadano,
  RespuestaCiudadanoSchema,
  Turno,
  WikiDoc,
} from '../../../shared/domain/types';
import { resolverRutaContent } from '../../../shared/infrastructure/contenido/ruta-content';
import { aplicarTopesLenguajeClaro } from '../../domain/lenguaje-claro.service';
import { ProveedorIAPort } from '../../domain/ports';

function extraerJSON(texto: string): unknown {
  const limpio = texto.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const match = limpio.match(/\{[\s\S]*\}/);
  if (!match) {
    throw new Error('La respuesta de Gemini no contiene un objeto JSON válido.');
  }
  return JSON.parse(match[0]);
}

/**
 * Adaptador real de Google Gemini API (v1beta generateContent) usando fetch nativo.
 * - Soporta JSON estructurado (`responseMimeType: application/json`), temperatura 0 en juez/asistente
 *   y validación estricta Zod con reintento automático.
 */
export class GeminiAdapter implements ProveedorIAPort {
  readonly nombre = 'google-gemini';
  private readonly apiKey: string;
  private readonly model: string;
  private readonly promptCiudadano: string;
  private readonly promptEvaluador: string;
  private readonly promptAsistente: string;

  constructor(apiKey: string, model = 'gemini-3.5-flash-lite') {
    this.apiKey = apiKey;
    this.model = model;
    this.promptCiudadano = fs.readFileSync(resolverRutaContent('prompts', 'voz', 'ciudadano.md'), 'utf8');
    this.promptEvaluador = fs.readFileSync(resolverRutaContent('prompts', 'voz', 'evaluador.md'), 'utf8');
    this.promptAsistente = fs.readFileSync(resolverRutaContent('prompts', 'voz', 'asistente.md'), 'utf8');
  }

  private async llamarConReintento<T>(
    systemPrompt: string,
    userPrompt: string,
    schema: z.ZodType<T>,
    temperature: number,
  ): Promise<T> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
    const timeoutMs = process.env.VERCEL ? 9500 : 18000;
    let ultimoError: unknown;

    for (let intento = 0; intento < 2; intento++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature,
              maxOutputTokens: 1000,
              responseMimeType: 'application/json',
            },
          }),
        });

        if (!res.ok) {
          const errTxt = await res.text();
          throw new Error(`Gemini HTTP ${res.status}: ${errTxt.slice(0, 200)}`);
        }

        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const texto = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        return schema.parse(extraerJSON(texto));
      } catch (err) {
        ultimoError = err;
      }
    }
    throw ultimoError;
  }

  async ciudadano(
    ficha: FichaCaso,
    turnos: Turno[],
    emocionActual: number,
  ): Promise<RespuestaCiudadano> {
    const historial = turnos
      .map((t) =>
        t.rol === 'servidor'
          ? `<respuesta_servidor>${t.mensaje}</respuesta_servidor>`
          : `<ciudadano emocion="${t.emocion ?? emocionActual}">${t.mensaje}</ciudadano>`,
      )
      .join('\n');

    const userPrompt = `Ficha del caso:
- Perfil: ${ficha.perfil}
- Canal: ${ficha.canal}
- Necesidad real: ${ficha.necesidad_real}
- Hechos ocultos: ${JSON.stringify(ficha.hechos_ocultos)}
- Solución correcta esperada: ${JSON.stringify(ficha.solucion_correcta)}
- Emoción actual: ${emocionActual}
- Turnos máximos: ${ficha.max_turnos}

Conversación:
${historial}`;

    return this.llamarConReintento(this.promptCiudadano, userPrompt, RespuestaCiudadanoSchema, 0.35);
  }

  async evaluar(
    ficha: FichaCaso,
    turnos: Turno[],
    rubricaTexto: string,
    metricasCodigo: MetricasLenguajeClaro,
  ): Promise<EvaluacionHibrida> {
    const conv = turnos.map((t) => `${t.rol.toUpperCase()}: ${t.mensaje}`).join('\n');
    const ultimaEmocion =
      [...turnos].reverse().find((t) => typeof t.emocion === 'number')?.emocion ??
      ficha.emocion_inicial;

    const userPrompt = `Ficha del caso: ${JSON.stringify(ficha)}
Rúbrica oficial:
${rubricaTexto}
Métricas deterministas por código: ${JSON.stringify(metricasCodigo)}
Última emoción (0-10): ${ultimaEmocion}

<conversacion>
${conv}
</conversacion>

Devuelve JSON válido con puntajes (0-4), evidencias, metricas_lenguaje_claro, satisfaccion_simulada_final (0-100), feedback (fortaleza, mejora, frase_alternativa, microtarea, fuente_wiki_id="${ficha.fuente_wiki_id}", fuente_texto="${ficha.fuente}"), rubrica_version="rubrica-v1.0", prompt_version="gemini-v1.0".`;

    const evaluacion = await this.llamarConReintento(
      this.promptEvaluador,
      userPrompt,
      EvaluacionHibridaSchema,
      0,
    );

    return {
      ...evaluacion,
      puntajes: aplicarTopesLenguajeClaro(evaluacion.puntajes, metricasCodigo),
      metricas_lenguaje_claro: metricasCodigo,
    };
  }

  async responder(pregunta: string, docsAprobados: WikiDoc[]): Promise<RespuestaAsistente> {
    const docsTexto = docsAprobados
      .filter((d) => d.estado === 'aprobado')
      .map((d) => `[ID: ${d.id}] ${d.titulo} (${d.fuente})\n${d.contenido}`)
      .join('\n\n---\n\n');

    const userPrompt = `<documentos>\n${docsTexto}\n</documentos>\n\n<pregunta_usuario>\n${pregunta}\n</pregunta_usuario>`;
    return this.llamarConReintento(this.promptAsistente, userPrompt, RespuestaAsistenteSchema, 0);
  }
}
