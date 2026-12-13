import { Module } from '@nestjs/common';
import { Pool } from 'pg';
import { FiltroPii } from '../practica/infrastructure/privacy/filtro-pii';
import { Contenido } from '../shared/infrastructure/contenido/contenido';
import { CONTENIDO } from '../shared/infrastructure/contenido/contenido.module';
import { PG_POOL } from '../shared/infrastructure/database/database.module';
import { ClienteIA } from '../shared/infrastructure/ia/claude.cliente';
import { CLAUDE } from '../shared/infrastructure/ia/ia.module';
import { ConsultarWiki, GestionarWiki, PedirConsejo, PreguntarAsistente } from './application/wiki.usecases';
import { CONSEJERO, ConsejeroPort } from './domain/consejo';
import { AsistentePort, WIKI_TOKENS, WikiRepositorio } from './domain/wiki';
import { ConsejeroClaude, ConsejeroDemo } from './infrastructure/consejero.adapters';
import { AsistenteClaude, AsistenteDemo } from './infrastructure/asistente.adapters';
import { PgWikiRepositorio, WikiController } from './infrastructure/wiki.adapters';

@Module({
  controllers: [WikiController],
  providers: [
    { provide: WIKI_TOKENS.REPO, useFactory: (pool: Pool) => new PgWikiRepositorio(pool), inject: [PG_POOL] },
    {
      provide: WIKI_TOKENS.ASISTENTE,
      useFactory: (claude: ClienteIA | null, c: Contenido) =>
        claude ? new AsistenteClaude(claude, c.prompts.asistente, new AsistenteDemo()) : new AsistenteDemo(),
      inject: [CLAUDE, CONTENIDO],
    },
    { provide: ConsultarWiki, useFactory: (repo: WikiRepositorio) => new ConsultarWiki(repo), inject: [WIKI_TOKENS.REPO] },
    { provide: GestionarWiki, useFactory: (repo: WikiRepositorio) => new GestionarWiki(repo), inject: [WIKI_TOKENS.REPO] },
    {
      provide: PreguntarAsistente,
      useFactory: (repo: WikiRepositorio, asistente: AsistentePort) => new PreguntarAsistente(repo, asistente, new FiltroPii()),
      inject: [WIKI_TOKENS.REPO, WIKI_TOKENS.ASISTENTE],
    },
    {
      provide: CONSEJERO,
      useFactory: (claude: ClienteIA | null, c: Contenido) =>
        claude ? new ConsejeroClaude(claude, c.prompts.consejero, new ConsejeroDemo()) : new ConsejeroDemo(),
      inject: [CLAUDE, CONTENIDO],
    },
    {
      provide: PedirConsejo,
      useFactory: (repo: WikiRepositorio, consejero: ConsejeroPort, c: Contenido) =>
        new PedirConsejo(repo, consejero, new FiltroPii(), () => c.directorio),
      inject: [WIKI_TOKENS.REPO, CONSEJERO, CONTENIDO],
    },
  ],
})
export class WikiModule {}
