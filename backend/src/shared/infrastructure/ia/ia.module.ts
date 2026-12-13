import { Global, Logger, Module } from '@nestjs/common';
import { config } from '../config';
import { ClaudeCliente, ClienteIA } from './claude.cliente';
import { GeminiCliente } from './gemini.cliente';

/** null cuando no hay IA configurada: los módulos usan entonces sus adaptadores deterministas. */
export const CLAUDE = Symbol('CLAUDE');

/**
 * IA_PROVEEDOR=claude → Claude; gemini → Gemini; auto → Gemini si hay GEMINI_API_KEY, si no Claude si hay clave.
 * Si falta la clave del proveedor elegido, se queda en demo en vez de fallar en cada llamada.
 */
export function crearClienteIA(log = new Logger('IA')): ClienteIA | null {
  const { proveedor, anthropicApiKey, geminiApiKey, modelo, geminiModelo } = config.ia;
  const usarGemini = (proveedor === 'gemini' || proveedor === 'auto') && !!geminiApiKey;
  const usarClaude = proveedor === 'claude' || (proveedor === 'auto' && !geminiApiKey && !!anthropicApiKey);
  if (usarGemini) {
    log.log(`Proveedor de IA: Gemini (${geminiModelo}) con respaldo demo`);
    return new GeminiCliente(geminiModelo, geminiApiKey!);
  }
  if (usarClaude) {
    log.log(`Proveedor de IA: Claude (${modelo}) con respaldo demo`);
    return new ClaudeCliente(modelo, anthropicApiKey);
  }
  if (proveedor === 'gemini') log.warn('IA_PROVEEDOR=gemini pero falta GEMINI_API_KEY: se usa demo');
  log.log('Proveedor de IA: demo (reglas deterministas, sin red)');
  return null;
}

@Global()
@Module({
  providers: [{ provide: CLAUDE, useFactory: () => crearClienteIA() }],
  exports: [CLAUDE],
})
export class IaModule {}
