import { describe, expect, it } from 'vitest';
import { calificarCurso } from '../src/cuida/domain/cursos';
import { contenido } from './soporte';

describe('Cursos de formación e insignias', () => {
  it('carga los 12 cursos, cada uno con al menos 5 preguntas e id único', () => {
    expect(contenido.cursos).toHaveLength(12);
    expect(new Set(contenido.cursos.map((c) => c.id)).size).toBe(12);
    for (const c of contenido.cursos) expect(c.preguntas.length).toBeGreaterThanOrEqual(5);
  });

  it('aprueba con 4 de 5 (80 %) y reprueba con 3 de 5', () => {
    const curso = contenido.cursos[0];
    const correctas = curso.preguntas.map((p) => p.correcta);
    const otra = (i: number) => (correctas[i] + 1) % curso.preguntas[i].opciones.length;

    const todas = calificarCurso(curso, correctas);
    expect(todas).toMatchObject({ aciertos: 5, porcentaje: 100, aprobado: true });

    const cuatro = calificarCurso(curso, correctas.map((c, i) => (i === 0 ? otra(0) : c)));
    expect(cuatro).toMatchObject({ aciertos: 4, aprobado: true });
    expect(cuatro.detalle[0]).toMatchObject({ correcta: false, correctaIndice: correctas[0], elegida: otra(0) });

    const tres = calificarCurso(curso, correctas.map((c, i) => (i < 2 ? otra(i) : c)));
    expect(tres).toMatchObject({ aciertos: 3, aprobado: false });
  });

  it('una pregunta sin responder cuenta como incorrecta', () => {
    const curso = contenido.cursos[1];
    const r = calificarCurso(curso, curso.preguntas.map(() => null));
    expect(r).toMatchObject({ aciertos: 0, aprobado: false });
  });
});
