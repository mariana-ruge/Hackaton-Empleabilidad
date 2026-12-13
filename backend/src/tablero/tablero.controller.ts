import { Controller, ForbiddenException, Get, Headers, Inject, Query } from '@nestjs/common';
import { Eje } from '../shared/domain/types';
import { DatosSinteticosStore } from '../shared/infrastructure/datos-sinteticos.store';

@Controller('tablero')
export class TableroController {
  constructor(@Inject(DatosSinteticosStore) private readonly store: DatosSinteticosStore) {}

  @Get()
  obtenerTablero(@Headers('x-demo-user') demoUser?: string, @Query('entidad') entidad?: string) {
    const user = this.store.resolverUsuario(demoUser);
    if (user.rol === 'cuidador') {
      throw new ForbiddenException(
        'El tablero institucional solo está disponible para líderes de entidad y Dirección de Calidad.',
      );
    }

    const filtroEfectivo = user.rol === 'lider_entidad' ? user.entidadId : entidad;
    const entidadesEval = filtroEfectivo
      ? this.store.entidades.filter((e) => e.id === filtroEfectivo)
      : this.store.entidades;

    const porEntidad = entidadesEval.map((ent) => {
      const miembros = this.store.cuidadores.filter((c) => c.entidadId === ent.id);
      if (miembros.length < 5) {
        return {
          entidadId: ent.id,
          nombre: ent.nombre,
          suprimidoPorPrivacidad: true as const,
          mensaje: 'Grupo menor a 5 personas: oculto por privacidad (Ley 1581).',
        };
      }

      const ids = new Set(miembros.map((m) => m.id));
      const practicasEnt = this.store.practicas.filter((p) => ids.has(p.cuidadorId));
      const pulsosAntes = this.store.pulsos.filter((p) => ids.has(p.cuidadorId) && p.momento === 'antes');
      const pulsosDespues = this.store.pulsos.filter((p) => ids.has(p.cuidadorId) && p.momento === 'despues');
      const recsResp = this.store.recordaciones.filter(
        (r) => ids.has(r.cuidadorId) && typeof r.acerto === 'boolean',
      );

      const promAntes = pulsosAntes.reduce((s, p) => s + p.valor, 0) / Math.max(1, pulsosAntes.length);
      const promDespues = pulsosDespues.reduce((s, p) => s + p.valor, 0) / Math.max(1, pulsosDespues.length);
      const cambioSatisfaccionServidoresPct = Number(
        (((promDespues - promAntes) / Math.max(0.1, promAntes)) * 100).toFixed(1),
      );

      const certEsteAnio = miembros.filter((m) => m.certificadoEsteAnio);
      const recurrentes = certEsteAnio.filter((m) => m.certificacionesPrevias >= 1);
      const cuidadoresRecurrentesPct = Number(
        ((recurrentes.length / Math.max(1, certEsteAnio.length)) * 100).toFixed(1),
      );

      const aciertos = recsResp.filter((r) => r.acerto).length;
      const recordacion3MesesPct = Number(((aciertos / Math.max(1, recsResp.length)) * 100).toFixed(1));
      const usoActivoPct = Number(
        ((miembros.filter((m) => m.activoUltimoMes).length / miembros.length) * 100).toFixed(1),
      );

      const promediosEje: Record<Eje, number> = {
        hacer: Number((practicasEnt.reduce((s, p) => s + p.hacer, 0) / Math.max(1, practicasEnt.length)).toFixed(2)),
        contener: Number((practicasEnt.reduce((s, p) => s + p.contener, 0) / Math.max(1, practicasEnt.length)).toFixed(2)),
        solucionar: Number((practicasEnt.reduce((s, p) => s + p.solucionar, 0) / Math.max(1, practicasEnt.length)).toFixed(2)),
        reaccionar: Number((practicasEnt.reduce((s, p) => s + p.reaccionar, 0) / Math.max(1, practicasEnt.length)).toFixed(2)),
      };

      const ejeMasDebil = Object.entries(promediosEje).sort((a, b) => a[1] - b[1])[0][0] as Eje;
      const satisfaccionSimuladaPct = Number(
        (
          practicasEnt.reduce((s, p) => s + (10 - p.emocionFinal) * 10, 0) /
          Math.max(1, practicasEnt.length)
        ).toFixed(1),
      );

      const modulosOficiales: Record<Eje, string> = {
        hacer: 'Protocolos del Servicio a la Ciudadanía (Virtual Sincrónica)',
        contener: 'Explorando mis Emociones en el Servicio (Taller vivencial / Presencial selectiva)',
        solucionar: 'Rutas de Servicio a la Ciudadanía y Expertos del Servicio (Mixta)',
        reaccionar: 'Conoce y conecta con la ciudadanía (Virtual Sincrónica activa)',
      };

      return {
        entidadId: ent.id,
        nombre: ent.nombre,
        suprimidoPorPrivacidad: false as const,
        totalServidores: miembros.length,
        avanceCertificacionPct: Number(((certEsteAnio.length / miembros.length) * 100).toFixed(1)),
        umbralCertificacionPct: ent.umbralCertificacion * 100,
        indicadoresOficiales: {
          cambioSatisfaccionServidoresPct,
          cuidadoresRecurrentesPct,
          recordacion3MesesPct,
          usoActivoPct,
        },
        seguimientoCalidad: {
          promediosEje,
          ejeMasDebil,
          satisfaccionSimuladaCiudadanoPct: satisfaccionSimuladaPct,
          referenciaSatisfaccionCiudadanaOficialPct: ent.satisfaccionCiudadanaOficial,
          notaMetodologica:
            'Correlación descriptiva con la encuesta oficial del Modelo 2.0 (sin afirmar causalidad directa).',
        },
        recomendacionProximaSesion: `Priorizar taller "${modulosOficiales[ejeMasDebil]}" para fortalecer el eje "${ejeMasDebil}" (promedio ${promediosEje[ejeMasDebil]}/4) en ${ent.nombre}.`,
      };
    });

    const rankingEntidades = porEntidad
      .filter((e): e is Exclude<typeof e, { suprimidoPorPrivacidad: true }> => !e.suprimidoPorPrivacidad)
      .sort((a, b) => b.indicadoresOficiales.usoActivoPct - a.indicadoresOficiales.usoActivoPct)
      .map((e, idx) => ({
        posicion: idx + 1,
        entidadId: e.entidadId,
        nombre: e.nombre,
        usoActivoPct: e.indicadoresOficiales.usoActivoPct,
      }));

    return { generadoEl: new Date().toISOString(), entidades: porEntidad, rankingEntidades };
  }
}
