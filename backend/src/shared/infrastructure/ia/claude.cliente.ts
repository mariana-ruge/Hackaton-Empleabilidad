import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';

export type Esfuerzo = 'low' | 'medium' | 'high';

export class RespuestaIAInvalida extends Error {}

/** Lo que necesitan los adaptadores: Claude o Gemini, misma forma. */
export interface ClienteIA {
  readonly modelo: string;
  readonly nombre: string;
  generar<S extends z.ZodType>(sistema: string, usuario: string, esquema: S, esfuerzo: Esfuerzo, maxTokens?: number): Promise<z.infer<S>>;
}

/**
 * Cliente único hacia Claude (Messages API).
 * - Salida estructurada validada con Zod (output_config.format): no hay que extraer JSON del texto.
 * - Fallback del lado del servidor si el modelo declina la solicitud (fallbacks: "default").
 * - Los reintentos por red/429 los hace el SDK; aquí no se reintenta.
 */
export class ClaudeCliente implements ClienteIA {
  private readonly client: Anthropic;
  readonly nombre: string;

  constructor(
    readonly modelo: string,
    apiKey?: string,
  ) {
    // Sin apiKey, el SDK toma ANTHROPIC_API_KEY o el perfil de `ant auth login`.
    this.client = apiKey ? new Anthropic({ apiKey }) : new Anthropic();
    this.nombre = `claude:${modelo}`;
  }

  async generar<S extends z.ZodType>(
    sistema: string,
    usuario: string,
    esquema: S,
    esfuerzo: Esfuerzo,
    maxTokens = 4000,
  ): Promise<z.infer<S>> {
    const res = await this.client.beta.messages.parse({
      model: this.modelo,
      max_tokens: maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: sistema,
      messages: [{ role: 'user', content: usuario }],
      output_config: { format: betaZodOutputFormat(esquema), effort: esfuerzo },
    });
    if (res.stop_reason === 'refusal') {
      throw new RespuestaIAInvalida('El modelo declinó la solicitud.');
    }
    if (res.stop_reason === 'max_tokens') {
      throw new RespuestaIAInvalida('La respuesta se cortó por max_tokens.');
    }
    if (res.parsed_output == null) {
      throw new RespuestaIAInvalida('La respuesta no cumple el esquema.');
    }
    return res.parsed_output as z.infer<S>;
  }
}

/** Ejecuta la llamada principal con un reintento; si ambas fallan, usa el respaldo determinista. */
export async function conRespaldo<T>(
  principal: () => Promise<T>,
  respaldo: () => Promise<T>,
  alFallar: (err: unknown) => void,
): Promise<T> {
  for (let intento = 0; intento < 2; intento++) {
    try {
      return await principal();
    } catch (err) {
      alFallar(err);
    }
  }
  return respaldo();
}
