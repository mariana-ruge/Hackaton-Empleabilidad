import { describe, expect, it } from 'vitest';
import { validarConsejo } from '../src/wiki/domain/consejo';
import { WikiDoc } from '../src/wiki/domain/wiki';
import { ConsejeroDemo } from '../src/wiki/infrastructure/consejero.adapters';

const doc: WikiDoc = {
  id: 'requisitos-tramite',
  titulo: 'Requisitos del trámite',
  contenido: 'Lista de requisitos del trámite.',
  fuente: 'Manual',
  etiquetas: [],
  estado: 'aprobado',
  revisado_el: null,
};

describe('Consejero de casos difíciles', () => {
  it('detecta riesgo y pide apoyo antes que nada', async () => {
    const c = await new ConsejeroDemo().aconsejar('Un señor me amenazó y empezó a gritar en la ventanilla', []);
    expect(c.reaccionar).toMatch(/seguridad/i);
    expect(c.contener).toMatch(/cálmese/);
    expect(c.solucionar).toMatch(/enlace de entidad/);
    expect(c.fuentes).toEqual([]);
  });

  it('cita el documento del wiki y reconoce las vueltas', async () => {
    const c = await new ConsejeroDemo().aconsejar('La señora vino dos veces porque le faltaba un documento', [doc]);
    expect(c.contener).toMatch(/vueltas/);
    expect(c.solucionar).toContain('Requisitos del trámite');
    expect(c.fuentes).toEqual(['requisitos-tramite']);
  });

  it('descarta fuentes que no se entregaron a la IA', () => {
    const c = validarConsejo(
      { resumen: '', hacer: '', contener: '', solucionar: '', reaccionar: '', frase_sugerida: '', evitar: [], fuentes: ['inventado', 'requisitos-tramite'] },
      [doc],
    );
    expect(c.fuentes).toEqual(['requisitos-tramite']);
  });
});
