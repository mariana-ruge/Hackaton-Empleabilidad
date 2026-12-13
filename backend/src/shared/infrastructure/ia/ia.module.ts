import { Global, Logger, Module } from '@nestjs/common';
import { config } from '../config';
import { ClaudeCliente, ClienteIA } from './claude.cliente';
import { GeminiCliente } from './gemini.cliente';

/** null cuando IA_PROVEEDOR=demo: los módulos usan entonces sus adaptadores deterministas. */
export const CLAUDE = Symbol('CLAUDE');

@Global()
@Module({
  providers: [
    {
      provide: CLAUDE,
      useFactory: (): ClienteIA | null => {
        const log = new Logger('IA');
        if (config.ia.proveedor === 'claude') {
          log.log(`Proveedor de IA: Claude (${config.ia.modelo}) con respaldo demo`);
          return new ClaudeCliente(config.ia.modelo, config.ia.anthropicApiKey);
        }
        if (config.ia.proveedor === 'gemini' && config.ia.geminiApiKey) {
          log.log(`Proveedor de IA: Gemini (${config.ia.geminiModelo}) con respaldo demo`);
          return new GeminiCliente(config.ia.geminiModelo, config.ia.geminiApiKey);
        }
        log.log('Proveedor de IA: demo (reglas deterministas, sin red)');
        return null;
      },
    },
  ],
  exports: [CLAUDE],
})
export class IaModule {}
