import { ReglaNegocio } from '../../../shared/domain/errores';
import { FichaCaso } from '../../../shared/domain/ficha-caso';
import { Canal, EJES, Eje, ejeMasBajo, Puntajes } from '../../../shared/domain/tipos';
import { PracticaResumen } from '../ports/out';

export interface SeleccionCaso {
  caso: FichaCaso;
  ejeObjetivo: Eje | null;
  razon: string;
}

/** Promedio por eje de las últimas `ventana` prácticas (historial ordenado del más reciente al más antiguo). */
export function promediosPorEje(historial: PracticaResumen[], ventana = 5): Puntajes | null {
  const recientes = historial.slice(0, ventana);
  if (!recientes.length) return null;
  const prom = {} as Puntajes;
  for (const eje of EJES) {
    prom[eje] = Number((recientes.reduce((acc, p) => acc + p.puntajes[eje], 0) / recientes.length).toFixed(2));
  }
  return prom;
}

/**
 * Sección 5.2 del plan:
 * 1. Promedio de los últimos 5 puntajes por eje.
 * 2. Eje más bajo + canal del cuidador.
 * 3. Excluir los 3 últimos casos.
 * 4. Sin historial: dificultad media.
 */
export function seleccionarCaso(
  casos: FichaCaso[],
  historial: PracticaResumen[],
  canal: Canal,
  opciones = { ventana: 5, excluir: 3 },
): SeleccionCaso {
  if (!casos.length) throw new ReglaNegocio('No hay casos aprobados disponibles.');

  const recientes = new Set(historial.slice(0, opciones.excluir).map((p) => p.casoId));
  const disponibles = casos.filter((c) => !recientes.has(c.id));
  const base = disponibles.length ? disponibles : casos;

  const vecesPracticado = (id: string) => historial.filter((p) => p.casoId === id).length;
  const elegir = (lista: FichaCaso[]) =>
    [...lista].sort((a, b) => vecesPracticado(a.id) - vecesPracticado(b.id) || a.id.localeCompare(b.id))[0];
  const primeraNoVacia = (...listas: FichaCaso[][]) => listas.find((l) => l.length) ?? base;

  const prom = promediosPorEje(historial, opciones.ventana);
  if (!prom) {
    const lista = primeraNoVacia(
      base.filter((c) => c.dificultad === 'media' && c.canal === canal),
      base.filter((c) => c.dificultad === 'media'),
      base.filter((c) => c.canal === canal),
    );
    return { caso: elegir(lista), ejeObjetivo: null, razon: 'Primera práctica: un caso de dificultad media de tu canal.' };
  }

  const eje = ejeMasBajo(prom);
  const lista = primeraNoVacia(
    base.filter((c) => c.canal === canal && c.ejes.includes(eje)),
    base.filter((c) => c.ejes.includes(eje)),
    base.filter((c) => c.canal === canal),
  );
  return {
    caso: elegir(lista),
    ejeObjetivo: eje,
    razon: `Tu eje más bajo en las últimas prácticas es "${eje}" (${prom[eje]} de 4). Este caso lo trabaja.`,
  };
}
