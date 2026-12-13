import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { Contenido } from '../src/shared/infrastructure/contenido/contenido';

describe('Contenido después de integrar el simulador por voz', () => {
  const c = new Contenido(path.resolve(__dirname, '../../content'));

  it('el simulador puntuado ignora casos.json (lista del simulador por voz)', () => {
    const ids = c.casos().map((x) => x.id);
    expect(ids).toContain('pres-discapacidad-01');
    expect(ids).not.toContain('pres-gestante-1-1');
  });

  it('cada caso puntuado apunta a una entrada de wiki existente', () => {
    const wiki = new Set(c.wiki().map((w) => w.id));
    expect(c.casos().filter((x) => !wiki.has(x.fuente_wiki_id)).map((x) => x.id)).toEqual([]);
  });
});
