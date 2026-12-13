import { BadRequestException, Body, Controller, Get, Inject, Logger, Post } from '@nestjs/common';
import { PiiFilterPort, ProveedorIAPort, TOKENS } from '../practica/domain/ports';
import { DatosSinteticosStore } from '../shared/infrastructure/datos-sinteticos.store';

@Controller('wiki')
export class WikiController {
  private readonly logger = new Logger(WikiController.name);

  constructor(
    @Inject(DatosSinteticosStore) private readonly store: DatosSinteticosStore,
    @Inject(TOKENS.PII_FILTER) private readonly piiFilter: PiiFilterPort,
    @Inject(TOKENS.PROVEEDOR_IA) private readonly proveedorIA: ProveedorIAPort,
    @Inject(TOKENS.PROVEEDOR_RESPALDO) private readonly respaldo: ProveedorIAPort,
  ) {}

  @Get()
  listarAprobados() {
    return this.store.wikiDocs.filter((d) => d.estado === 'aprobado');
  }

  @Post('preguntar')
  async preguntar(@Body() body: { pregunta: string }) {
    if (!body?.pregunta || !body.pregunta.trim()) {
      throw new BadRequestException('Debes escribir una pregunta.');
    }
    const { textoLimpio } = this.piiFilter.filtrar(body.pregunta);
    const aprobados = this.store.wikiDocs.filter((d) => d.estado === 'aprobado');
    try {
      return await this.proveedorIA.responder(textoLimpio, aprobados);
    } catch (err) {
      this.logger.warn(`Fallback en wiki/preguntar: ${(err as Error).message}`);
      return this.respaldo.responder(textoLimpio, aprobados);
    }
  }
}
