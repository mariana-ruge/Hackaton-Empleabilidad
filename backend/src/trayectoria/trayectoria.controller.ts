import { Controller, Get, Inject, NotFoundException, Param } from '@nestjs/common';
import { seleccionarCasoDelDia } from '../practica/domain/selector-caso.service';
import { DatosSinteticosStore } from '../shared/infrastructure/datos-sinteticos.store';

@Controller('cuidadores')
export class TrayectoriaController {
  constructor(@Inject(DatosSinteticosStore) private readonly store: DatosSinteticosStore) {}

  @Get(':id/trayectoria')
  obtenerTrayectoria(@Param('id') cuidadorId: string) {
    const cuidador = this.store.cuidadores.find((c) => c.id === cuidadorId);
    if (!cuidador) throw new NotFoundException('Cuidador no encontrado.');

    const practicas = this.store.practicas.filter((p) => p.cuidadorId === cuidadorId);
    const promedioPorEje = {
      hacer: Number((practicas.reduce((s, p) => s + p.hacer, 0) / Math.max(1, practicas.length)).toFixed(2)),
      contener: Number((practicas.reduce((s, p) => s + p.contener, 0) / Math.max(1, practicas.length)).toFixed(2)),
      solucionar: Number((practicas.reduce((s, p) => s + p.solucionar, 0) / Math.max(1, practicas.length)).toFixed(2)),
      reaccionar: Number((practicas.reduce((s, p) => s + p.reaccionar, 0) / Math.max(1, practicas.length)).toFixed(2)),
    };

    const companeros = this.store.cuidadores.filter((c) => c.entidadId === cuidador.entidadId);
    const miProm =
      (promedioPorEje.hacer + promedioPorEje.contener + promedioPorEje.solucionar + promedioPorEje.reaccionar) / 4;
    const menoresOIguales = companeros.filter((comp) => {
      const ps = this.store.practicas.filter((p) => p.cuidadorId === comp.id);
      if (ps.length === 0) return true;
      const prom = ps.reduce((s, p) => s + (p.hacer + p.contener + p.solucionar + p.reaccionar) / 4, 0) / ps.length;
      return prom <= miProm;
    }).length;

    const lineaDeTiempo = this.store.eventos
      .filter((e) => e.cuidadorId === cuidadorId)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));

    return {
      cuidador: {
        id: cuidador.id,
        nombreDemo: cuidador.nombreDemo,
        canal: cuidador.canal,
        sesionesPrograma: cuidador.sesionesPrograma,
        sesionesParaCertificar: 3,
        nivelTrayectoria: this.store.obtenerNivelTrayectoria(cuidador),
      },
      promedioPorEje,
      percentilPrivadoEntidad: Math.round((menoresOIguales / Math.max(1, companeros.length)) * 100),
      constanciaSemanal: Math.min(3, practicas.length),
      metaSemanal: 3,
      lineaDeTiempo,
    };
  }

  @Get(':id/pendientes')
  obtenerPendientes(@Param('id') cuidadorId: string) {
    const cuidador = this.store.cuidadores.find((c) => c.id === cuidadorId);
    if (!cuidador) throw new NotFoundException('Cuidador no encontrado.');

    const historial = this.store.practicas
      .filter((p) => p.cuidadorId === cuidadorId)
      .map((p) => ({
        casoId: p.casoId,
        hacer: p.hacer,
        contener: p.contener,
        solucionar: p.solucionar,
        reaccionar: p.reaccionar,
      }));

    const casoDelDia = seleccionarCasoDelDia(cuidador.canal, historial, this.store.casos);
    const recPendiente = this.store.recordaciones.find(
      (r) => r.cuidadorId === cuidadorId && !r.respondidaEl,
    );

    return {
      casoDelDia: {
        id: casoDelDia.caso.id,
        titulo: casoDelDia.caso.titulo,
        canal: casoDelDia.caso.canal,
        ejeMasDebil: casoDelDia.ejeMasDebil,
        razon: casoDelDia.razon,
      },
      recordacion90dPendiente: recPendiente
        ? { id: recPendiente.id, pregunta: recPendiente.pregunta, opciones: recPendiente.opciones }
        : null,
    };
  }
}
