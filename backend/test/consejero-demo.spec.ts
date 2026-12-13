import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { Contenido } from '../src/shared/infrastructure/contenido/contenido';
import { ConsejeroDemo } from '../src/wiki/infrastructure/consejero-demo';

const docs = new Contenido(path.resolve(__dirname, '../../content')).wiki().map((d) => ({ ...d, revisado_el: d.revisado_el ?? null }));
const aconsejar = (caso: string) => new ConsejeroDemo().aconsejar(caso, docs);

describe('Consejero demo: el consejo responde al caso descrito', () => {
  it('casos distintos reciben consejos distintos', async () => {
    const casos = [
      'Una señora llegó llorando porque su hijo desapareció y no sabe qué hacer',
      'Un ciudadano trans pidió que lo llamara por su nombre identitario y mi compañero se burló',
      'Llegó una persona habitante de calle a pedir su cédula y los demás usuarios se quejaron',
      'Una persona sorda llegó sin intérprete a radicar una queja',
      'Se cayó el sistema y hay 40 personas esperando muy enojadas',
    ];
    const respuestas = await Promise.all(casos.map(aconsejar));
    expect(new Set(respuestas.map((r) => r.hacer)).size).toBe(casos.length);
    expect(new Set(respuestas.map((r) => r.frase_sugerida)).size).toBe(casos.length);
  });

  it('cita el protocolo que de verdad aplica', async () => {
    expect((await aconsejar('Se cayó el sistema y la gente está esperando')).fuentes).toEqual(['wiki-animales-emergencias-embriaguez-v3']);
    expect((await aconsejar('Una persona sorda llegó sin intérprete')).fuentes).toEqual(['wiki-discapacidad-v3']);
    expect((await aconsejar('Un señor habitante de calle pidió su cédula')).fuentes).toEqual(['wiki-habitante-calle-v3']);
  });

  it('una urgencia va antes que el trámite y nunca sugiere "tranquilo"', async () => {
    const c = await aconsejar('Una señora llegó llorando porque su hijo desapareció');
    expect(c.hacer).toMatch(/123/);
    expect(c.frase_sugerida.toLowerCase()).not.toContain('tranquil');
  });

  it('si no reconoce la situación lo dice en vez de inventar', async () => {
    const c = await aconsejar('Hoy tuve un día raro en la ventanilla con un usuario');
    expect(c.resumen).toMatch(/No reconozco/);
  });
});
