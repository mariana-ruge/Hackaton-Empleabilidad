import { Logger } from '@nestjs/common';
import { z } from 'zod';
import { ClienteIA, conRespaldo } from '../../shared/infrastructure/ia/claude.cliente';
import { Consejo, ConsejeroPort } from '../domain/consejo';
import { WikiDoc } from '../domain/wiki';

export { ConsejeroDemo } from './consejero-demo';

const ConsejoSchema = z.object({
  resumen: z.string(),
  hacer: z.string(),
  contener: z.string(),
  solucionar: z.string(),
  reaccionar: z.string(),
  frase_sugerida: z.string(),
  evitar: z.array(z.string()),
  fuentes: z.array(z.string()),
});

export class ConsejeroClaude implements ConsejeroPort {
  readonly nombre: string;
  private readonly log = new Logger('IA');

  constructor(
    private readonly claude: ClienteIA,
    private readonly prompt: string,
    private readonly respaldo: ConsejeroPort,
  ) {
    this.nombre = claude.nombre;
  }

  aconsejar(caso: string, docs: WikiDoc[]): Promise<Consejo> {
    const documentos = docs
      .map((d) => `<documento id="${d.id}" titulo="${d.titulo}" fuente="${d.fuente}">\n${d.contenido}\n</documento>`)
      .join('\n');
    const usuario = `<documentos>\n${documentos}\n</documentos>\n\n<caso_usuario>${caso.replace(/[<>]/g, '')}</caso_usuario>`;
    return conRespaldo(
      () => this.claude.generar(this.prompt, usuario, ConsejoSchema, 'low', 3000),
      () => this.respaldo.aconsejar(caso, docs),
      (err) => this.log.warn(`Consejero: Claude falló (${(err as Error).message})`),
    );
  }
}
