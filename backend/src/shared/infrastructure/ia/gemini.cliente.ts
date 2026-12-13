import { z } from 'zod';
import { ClienteIA, Esfuerzo, RespuestaIAInvalida } from './claude.cliente';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

/** Quita ```json … ``` si el modelo lo agrega; si no parsea, toma el primer objeto JSON. */
function extraerJSON(texto: string): unknown {
  const limpio = texto.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(limpio);
  } catch {
    const inicio = limpio.indexOf('{');
    const fin = limpio.lastIndexOf('}');
    if (inicio === -1 || fin <= inicio) throw new RespuestaIAInvalida('Gemini no devolvió JSON válido.');
    return JSON.parse(limpio.slice(inicio, fin + 1));
  }
}

/**
 * Cliente hacia Google Gemini (Generative Language API v1beta) con la misma forma que ClaudeCliente:
 * salida JSON validada estrictamente contra el esquema Zod recibido y failover automático ante 503/429.
 * La clave va en la cabecera x-goog-api-key, no en la URL, para que no quede en logs ni en mensajes de error.
 */
export class GeminiCliente implements ClienteIA {
  readonly nombre: string;

  constructor(
    readonly modelo: string,
    private readonly apiKey: string,
    private readonly timeoutMs = process.env.VERCEL ? 9000 : 20000,
  ) {
    this.nombre = `gemini:${modelo}`;
  }

  async generar<S extends z.ZodType>(
    sistema: string,
    usuario: string,
    esquema: S,
    esfuerzo: Esfuerzo,
    maxTokens = 4000,
  ): Promise<z.infer<S>> {
    const jsonSchema = z.toJSONSchema(esquema) as Record<string, unknown>;
    delete jsonSchema.$schema;

    const sistemaConEsquema = [
      sistema,
      '',
      'REGLA DE FORMATO ESTRICTA:',
      'Responde EXCLUSIVAMENTE con un objeto JSON válido (sin texto adicional ni bloques markdown) que cumpla exactamente este JSON Schema:',
      JSON.stringify(jsonSchema),
    ].join('\n');

    const modelos = Array.from(new Set([this.modelo, 'gemini-3.5-flash', 'gemini-2.5-flash-lite']));
    let ultimoError: unknown;

    for (const modeloActual of modelos) {
      try {
        const res = await fetch(`${GEMINI_BASE}/${encodeURIComponent(modeloActual)}:generateContent`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey },
          signal: AbortSignal.timeout(this.timeoutMs),
          body: JSON.stringify({
            system_instruction: { parts: [{ text: sistemaConEsquema }] },
            contents: [{ role: 'user', parts: [{ text: usuario }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: esfuerzo === 'low' ? 0.5 : 0.3,
              maxOutputTokens: maxTokens,
            },
          }),
        });

        if (!res.ok) {
          const detalle = (await res.text()).slice(0, 200);
          ultimoError = new RespuestaIAInvalida(`Gemini (${modeloActual}) HTTP ${res.status}: ${detalle}`);
          if (res.status === 503 || res.status === 429 || res.status === 404) {
            await new Promise((r) => setTimeout(r, 400));
            continue;
          }
          throw ultimoError;
        }

        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
        };
        const candidato = data.candidates?.[0];
        if (candidato?.finishReason === 'MAX_TOKENS') {
          ultimoError = new RespuestaIAInvalida('La respuesta se cortó por longitud.');
          continue;
        }
        if (candidato?.finishReason === 'SAFETY') {
          ultimoError = new RespuestaIAInvalida('Gemini bloqueó la respuesta por seguridad.');
          continue;
        }

        const texto = candidato?.content?.parts?.map((p) => p.text ?? '').join('').trim();
        if (!texto) {
          ultimoError = new RespuestaIAInvalida(`Gemini (${modeloActual}) devolvió una respuesta vacía.`);
          continue;
        }

        const validado = esquema.safeParse(extraerJSON(texto));
        if (!validado.success) {
          ultimoError = new RespuestaIAInvalida(
            `JSON fuera de esquema: ${validado.error.issues[0]?.message ?? 'inválido'}`,
          );
          continue;
        }
        return validado.data as z.infer<S>;
      } catch (err) {
        ultimoError = err;
      }
    }

    throw ultimoError instanceof Error ? ultimoError : new RespuestaIAInvalida('Gemini no disponible.');
  }
}
