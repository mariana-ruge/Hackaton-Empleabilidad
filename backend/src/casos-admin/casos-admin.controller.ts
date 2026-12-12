import { Controller, Get } from '@nestjs/common';
import { DatosSinteticosStore } from '../shared/infrastructure/datos-sinteticos.store';

@Controller('casos')
export class CasosAdminController {
  constructor(private readonly store: DatosSinteticosStore) {}

  @Get()
  listarCasos() {
    return this.store.casos;
  }
}
