import { describe, expect, it } from 'vitest';
import { agregar } from '../src/cuida/application/gestion.usecases';
import { puedeVerServidor } from '../src/cuida/application/servidor.usecases';
import {
  capacidadesDePuntajes,
  combinar,
  estadoEntidad,
  insignias,
  nivelCapacidad,
  puntuarDiagnostico,
  rutaAprendizaje,
} from '../src/cuida/domain/capacidades';
import { FilaServidor } from '../src/cuida/infrastructure/pg-cuida.repositorio';
import { Usuario } from '../src/shared/domain/tipos';

const usuario = (o: Partial<Usuario>): Usuario => ({ id: 1, alias: 'x', rol: 'cuidador', entidadId: 1, canal: 'chat', consentimiento: true, ...o });

describe('CUIDA · capacidades', () => {
  it('deriva las 3 dimensiones de los 4 ejes', () => {
    expect(capacidadesDePuntajes({ hacer: 4, contener: 2, solucionar: 2, reaccionar: 3 })).toEqual({
      tecnicas: 75, socioemocionales: 50, estrategicas: 75,
    });
  });

  it('usa los rangos de nivel del diseño', () => {
    expect([40, 41, 69, 70, 85, 86].map(nivelCapacidad)).toEqual(['Inicial', 'En desarrollo', 'En desarrollo', 'Competente', 'Competente', 'Avanzado']);
  });

  it('combina diagnóstico (40 %) y práctica (60 %)', () => {
    const dx = { tecnicas: 50, socioemocionales: 50, estrategicas: 50 };
    const pr = { tecnicas: 100, socioemocionales: 0, estrategicas: 50 };
    expect(combinar(dx, pr)).toEqual({ tecnicas: 80, socioemocionales: 20, estrategicas: 50 });
    expect(combinar(null, pr)).toBe(pr);
    expect(combinar(dx, null)).toBe(dx);
  });

  it('puntúa el diagnóstico sobre el máximo de cada dimensión', () => {
    const op = [{ puntos: 0 }, { puntos: 2 }, { puntos: 1 }];
    const preguntas = [
      { id: 'a', dimension: 'tecnicas' as const, opciones: op },
      { id: 'b', dimension: 'tecnicas' as const, opciones: op },
      { id: 'c', dimension: 'socioemocionales' as const, opciones: op },
      { id: 'd', dimension: 'estrategicas' as const, opciones: op },
    ];
    expect(puntuarDiagnostico(preguntas, { a: 1, b: 2, c: 0, d: 1 })).toEqual({ tecnicas: 75, socioemocionales: 0, estrategicas: 100 });
  });
});

describe('CUIDA · ruta e insignias', () => {
  it('marca la primera etapa incompleta como "En curso"', () => {
    const { etapas, avance } = rutaAprendizaje({
      tieneDiagnostico: true, capsulasCompletadas: 6, capsulasTotal: 6, sesionesAnio: 3, certificado: false, practicasMes: 2, retosMes: 0,
    });
    expect(etapas.map((e) => e.estado)).toEqual(['Completada', 'Completada', 'Completada', 'En curso', 'Pendiente']);
    expect(etapas[3].avance).toBe(67);
    expect(avance).toBe(73);
  });

  it('otorga insignias por umbral y limita el avance a la meta', () => {
    const p = { casoId: 'x', fecha: new Date(), enfoqueDiferencial: true, puntajes: { hacer: 4, contener: 4, solucionar: 4, reaccionar: 4 } };
    const lista = insignias({ practicas: Array(6).fill(p), retosCorrectos: 1, capacidades: { tecnicas: 90, socioemocionales: 90, estrategicas: 43 } });
    const por = Object.fromEntries(lista.map((i) => [i.id, i]));
    expect(por.corazon.obtenida).toBe(true);
    expect(por.corazon.avance).toBe(5);
    expect(por.guardian.obtenida).toBe(false);
    expect(por.gran.avance).toBe(83);
  });

  it('clasifica entidades frente al umbral de certificación', () => {
    expect(estadoEntidad(13, 10)).toBe('Óptimo');
    expect(estadoEntidad(10, 10)).toBe('En meta');
    expect(estadoEntidad(9.9, 10)).toBe('Acompañamiento');
  });
});

describe('CUIDA · privacidad', () => {
  const objetivo = { id: 7, entidadId: 1, consentimiento: true, rol: 'cuidador' };

  it('el líder ve solo servidores de su entidad que aceptaron el consentimiento', () => {
    const lider = usuario({ id: 201, rol: 'lider_entidad', entidadId: 1 });
    expect(puedeVerServidor(lider, objetivo)).toBe(true);
    expect(puedeVerServidor(lider, { ...objetivo, entidadId: 2 })).toBe(false);
    expect(puedeVerServidor(lider, { ...objetivo, consentimiento: false })).toBe(false);
  });

  it('un cuidador no ve a otro cuidador', () => {
    expect(puedeVerServidor(usuario({ id: 8 }), objetivo)).toBe(false);
    expect(puedeVerServidor(usuario({ id: 7 }), objetivo)).toBe(true);
  });

  it('no publica el avance de grupos menores a k', () => {
    const fila = (id: number): FilaServidor => ({
      id, alias: `a${id}`, cargo: '', canal: 'chat', entidadId: 1, entidad: 'A', consentimiento: true,
      diagnostico: { tecnicas: 50, socioemocionales: 50, estrategicas: 50 }, promedios: null,
      practicasMes: 1, practicas90: 1, certificado: id === 1, pendientes: 0,
    });
    expect(agregar([1, 2, 3].map(fila), 5)).toMatchObject({ total: 3, avance: null, suprimido: true });
    expect(agregar([1, 2, 3, 4, 5].map(fila), 5)).toMatchObject({ avance: 50, porcentajeCertificacion: 20, suprimido: false });
  });
});
