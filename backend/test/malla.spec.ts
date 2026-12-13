import { describe, expect, it } from 'vitest';
import { calcularAvanceModulo, calificarModuloMalla, porcentajeDimensionRuta } from '../src/cuida/domain/malla';
import { contenido } from './soporte';

describe('Malla curricular y aprendizaje por modalidades (Etapa 2)', () => {
  it('carga las 3 dimensiones, 6 sesiones sincrónicas y 6 módulos oficiales de la malla', () => {
    const malla = contenido.malla;
    expect(malla.dimensiones.map((d) => d.id)).toEqual(['tecnicas', 'socioemocionales', 'estrategicas']);
    expect(malla.sesionesSincronicas).toHaveLength(6);
    expect(malla.modulos).toHaveLength(6);
    expect(new Set(malla.modulos.map((m) => m.id)).size).toBe(6);

    for (const m of malla.modulos) {
      expect(m.microlecciones.length).toBeGreaterThanOrEqual(3);
      expect(m.preguntas.length).toBe(5);
    }
  });

  it('distingue los estados por_iniciar, visto, practicado y demostrado', () => {
    expect(calcularAvanceModulo({ microleccionesCompletadas: 0, totalMicrolecciones: 5, aprobado: false, intentos: 0 })).toMatchObject({
      avance: 0,
      estadoDominio: 'por_iniciar',
    });
    expect(calcularAvanceModulo({ microleccionesCompletadas: 2, totalMicrolecciones: 5, aprobado: false, intentos: 0 })).toMatchObject({
      avance: 30,
      estadoDominio: 'visto',
    });
    expect(calcularAvanceModulo({ microleccionesCompletadas: 5, totalMicrolecciones: 5, aprobado: false, intentos: 0 })).toMatchObject({
      avance: 75,
      estadoDominio: 'practicado',
    });
    expect(calcularAvanceModulo({ microleccionesCompletadas: 5, totalMicrolecciones: 5, aprobado: true, intentos: 1 })).toMatchObject({
      avance: 100,
      estadoDominio: 'demostrado',
    });
  });

  it('califica la evaluación del módulo con 80 % y retroalimentación explicativa', () => {
    const modulo = contenido.malla.modulos[0];
    const correctas = modulo.preguntas.map((p) => p.correcta);
    const ok = calificarModuloMalla(modulo, correctas);
    expect(ok).toMatchObject({ aciertos: 5, total: 5, porcentaje: 100, aprobado: true });

    const fallo = calificarModuloMalla(modulo, correctas.map(() => null));
    expect(fallo).toMatchObject({ aciertos: 0, aprobado: false });
    expect(fallo.detalle[0].explicacion.length).toBeGreaterThan(10);
  });

  it('calcula el porcentaje de la dimensión combinando capacidad y avance formativo', () => {
    expect(porcentajeDimensionRuta({ capacidadActual: 78, avancesModulos: [0, 0], sesionesInscritas: 0, totalSesiones: 2 })).toBe(78);
    expect(porcentajeDimensionRuta({ capacidadActual: null, avancesModulos: [100, 60], sesionesInscritas: 2, totalSesiones: 2 })).toBe(85);
  });
});
