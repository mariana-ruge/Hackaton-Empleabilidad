import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, RouterModule } from '@nestjs/core';
import { CasosAdminModule } from './casos-admin/casos-admin.module';
import { ImportacionModule } from './importacion/importacion.module';
import { PracticaModule } from './practica/practica.module';
import { RecordacionModule } from './recordacion/recordacion.module';
import { AuthGuard } from './shared/infrastructure/auth/auth';
import { CuidaModule } from './cuida/cuida.module';
import { ContenidoModule } from './shared/infrastructure/contenido/contenido.module';
import { DatabaseModule } from './shared/infrastructure/database/database.module';
import { PrepararBase } from './shared/infrastructure/database/preparar-base';
import { FiltroErrores } from './shared/infrastructure/http/filtro-errores';
import { SistemaController } from './shared/infrastructure/http/sistema.controller';
import { IaModule } from './shared/infrastructure/ia/ia.module';
import { TableroModule } from './tablero/tablero.module';
import { TrayectoriaModule } from './trayectoria/trayectoria.module';
import { SimuladorVozModule } from './simulador-voz/simulador-voz.module';
import { WikiModule } from './wiki/wiki.module';

/**
 * Monolito modular. Cada módulo de negocio sigue la arquitectura hexagonal
 * (domain / application / infrastructure) y cablea sus puertos con adaptadores en su *.module.ts.
 */
@Module({
  imports: [
    DatabaseModule,
    ContenidoModule,
    IaModule,
    PracticaModule,
    TrayectoriaModule,
    TableroModule,
    WikiModule,
    RecordacionModule,
    CasosAdminModule,
    ImportacionModule,
    CuidaModule,
    SimuladorVozModule,
    RouterModule.register([{ path: 'voz', module: SimuladorVozModule }]),
  ],
  controllers: [SistemaController],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: FiltroErrores },
    PrepararBase, // crea el esquema y carga los datos si la base está vacía
  ],
})
export class AppModule {}
