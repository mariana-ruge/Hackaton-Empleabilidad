import { z } from 'zod';
import { ClienteIA, Esfuerzo, RespuestaIAInvalida } from './claude.cliente';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Cliente hacia Google Gemini (Generative Language API v1beta) con salida JSON
 * validada estrictamente contra el esquema Zod recibido.
 */
export class GeminiCliente implements ClienteIA {
  constructor(
    readonly modelo: string,
    private readonly apiKey: string,
    private readonly timeoutMs = 20000,
  ) {}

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
      const url = `${GEMINI_BASE}/${encodeURIComponent(modeloActual)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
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
        const texto = data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim();

        if (!texto) {
          ultimoError = new RespuestaIAInvalida(`Gemini (${modeloActual}) devolvió una respuesta vacía.`);
          continue;
        }

        const limpio = texto.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        let json: unknown;
        try {
          json = JSON.parse(limpio);
        } catch {
          const inicio = limpio.indexOf('{');
          const fin = limpio.lastIndexOf('}');
          if (inicio === -1 || fin <= inicio) {
            ultimoError = new RespuestaIAInvalida('Gemini no devolvió JSON válido.');
            continue;
          }
          json = JSON.parse(limpio.slice(inicio, fin + 1));
        }

        const validado = esquema.safeParse(json);
        if (!validado.success) {
          ultimoError = new RespuestaIAInvalida(
            `JSON fuera de esquema: ${validado.error.issues[0]?.message ?? 'inválido'}`,
          );
          continue;
        }
        return validado.data;
      } catch (err) {
        ultimoError = err;
      } finally {
        clearTimeout(timer);
      }
    }

    throw ultimoError instanceof Error ? ultimoError : new RespuestaIAInvalida('Gemini no disponible.');
  }
}
