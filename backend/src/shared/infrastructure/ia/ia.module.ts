import { Global, Logger, Module } from '@nestjs/common';
import { config } from '../config';
import { ClaudeCliente } from './claude.cliente';

/** null cuando IA_PROVEEDOR=demo: los módulos usan entonces sus adaptadores deterministas. */
export const CLAUDE = Symbol('CLAUDE');

@Global()
@Module({
  providers: [
    {
      provide: CLAUDE,
      useFactory: (): ClaudeCliente | null => {
        const log = new Logger('IA');
        if (config.ia.proveedor !== 'claude') {
          log.log('Proveedor de IA: demo (reglas deterministas, sin red)');
          return null;
        }
        log.log(`Proveedor de IA: Claude (${config.ia.modelo}) con respaldo demo`);
        return new ClaudeCliente(config.ia.modelo, config.ia.anthropicApiKey);
      },
    },
  ],
  exports: [CLAUDE],
})
export class IaModule {}
