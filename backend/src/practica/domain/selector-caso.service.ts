import { Canal, Eje, FichaCaso } from '../../shared/domain/types';

export interface HistorialResumen {
  casoId: string;
  hacer: number;
  contener: number;
  solucionar: number;
  reaccionar: number;
}

export function seleccionarCasoDelDia(
  canalCuidador: Canal,
  historial: HistorialResumen[],
  casos: FichaCaso[],
  excluirIds: string[] = [],
): { caso: FichaCaso; ejeMasDebil: Eje; razon: string } {
  const aprobados = casos.filter((c) => c.estado === 'aprobado');
  const excluidos = new Set([...historial.slice(-3).map((h) => h.casoId), ...excluirIds]);

  const candidatos = aprobados.filter((c) => !excluidos.has(c.id));
  const ultimoExcluido = excluirIds[excluirIds.length - 1];
  const sinUltimo = ultimoExcluido ? aprobados.filter((c) => c.id !== ultimoExcluido) : aprobados;
  const pool = candidatos.length > 0 ? candidatos : sinUltimo.length > 0 ? sinUltimo : aprobados;

  if (historial.length === 0) {
    const porCanal = pool.find((c) => c.canal === canalCuidador) ?? pool[0];
    return {
      caso: porCanal,
      ejeMasDebil: porCanal.ejes[0],
      razon: 'Caso inicial recomendado según tu canal de atención.',
    };
  }

  const ultimos5 = historial.slice(-5);
  const promedios: Record<Eje, number> = {
    hacer: ultimos5.reduce((s, h) => s + h.hacer, 0) / ultimos5.length,
    contener: ultimos5.reduce((s, h) => s + h.contener, 0) / ultimos5.length,
    solucionar: ultimos5.reduce((s, h) => s + h.solucionar, 0) / ultimos5.length,
    reaccionar: ultimos5.reduce((s, h) => s + h.reaccionar, 0) / ultimos5.length,
  };

  const ejeMasDebil = Object.entries(promedios).sort((a, b) => a[1] - b[1])[0][0] as Eje;
  const exacto = pool.find((c) => c.canal === canalCuidador && c.ejes.includes(ejeMasDebil));
  const porEje = pool.find((c) => c.ejes.includes(ejeMasDebil));
  const elegido = exacto ?? porEje ?? pool[0];

  return {
    caso: elegido,
    ejeMasDebil,
    razon: `Recomendado para fortalecer "${ejeMasDebil}" (promedio reciente: ${promedios[ejeMasDebil].toFixed(1)}/4).`,
  };
}
