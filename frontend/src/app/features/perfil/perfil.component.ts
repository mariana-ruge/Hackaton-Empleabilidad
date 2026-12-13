import { Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CuidaStore, fechaCorta, iniciales } from '../../core/cuida.store';
import { NOMBRE_CANAL } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

const COLOR_HITO: Record<string, string> = {
  practica: 'verde', certificacion: 'rojo', diagnostico: 'amarillo', capsula: 'azul', reto: 'azul', nivel: 'verde', sesion_programa: 'rojo',
};
const COLORES_BORDE = ['rojo', 'azul', 'amarillo', 'verde'];
const COLORES_CHIP = ['azul', 'rojo', 'amarillo', 'azul', 'verde'];

/** 2. Mi perfil y trayectoria (mockup). */
@Component({
  selector: 'pc-perfil',
  imports: [RouterLink, IconoComponent],
  template: `
    @if (store.resumen(); as r) {
      <section class="tarjeta cabecera-pagina perfil">
        <div class="fila identidad">
          <span class="avatar-grande" aria-hidden="true">{{ ini() }}</span>
          <div>
            <div class="fila">
              <h1>{{ r.perfil.alias }}</h1>
              @if (r.capacidades.nivel) { <span class="chip amarillo"><pc-icono nombre="sello" [tam]="15" /> Cuidador Nivel {{ r.capacidades.nivel }}</span> }
            </div>
            <p class="cargo">{{ r.perfil.cargo }}</p>
            <p class="fila datos">
              <span><pc-icono nombre="institucion" [tam]="16" /> {{ r.perfil.entidad }}</span>
              <span><pc-icono nombre="edificio" [tam]="16" /> {{ canal(r.perfil.canal) }}</span>
            </p>
            <p class="fila datos"><span><pc-icono nombre="reloj" [tam]="16" /> {{ antiguedad() }} en la institución</span></p>
          </div>
        </div>
        <a class="boton" routerLink="/diagnostico"><pc-icono nombre="diana" [tam]="18" /> Ver diagnóstico</a>
      </section>

      <div class="rejilla-3">
        <div class="tarjeta stat"><span class="caja azul"><pc-icono nombre="birrete" [tam]="24" /></span><div><p class="cifra">{{ r.progreso.practicasAnio }} sesiones</p><p class="pequeno suave">Prácticas realizadas en {{ anio }}</p></div></div>
        <div class="tarjeta stat"><span class="caja rosa"><pc-icono nombre="medalla" [tam]="24" /></span><div><p class="cifra">{{ r.logros.certificaciones }} {{ r.logros.certificaciones === 1 ? 'certificación' : 'certificaciones' }}</p><p class="pequeno suave">y {{ r.logros.obtenidas }} {{ r.logros.obtenidas === 1 ? 'insignia obtenida' : 'insignias obtenidas' }}</p></div></div>
        <div class="tarjeta stat"><span class="caja amarilla"><pc-icono nombre="cerebro" [tam]="24" /></span><div><p class="cifra">{{ desarrolladas() }} habilidades</p><p class="pequeno suave">Desarrolladas en tu ruta</p></div></div>
      </div>

      <div class="rejilla-perfil">
        <section class="tarjeta">
          <div class="tarjeta-titulo"><h2>Línea de tiempo de aprendizaje</h2><span class="chip">Trayectoria {{ anio }}</span></div>
          <ol class="linea">
            @for (h of r.lineaDeTiempo; track $index) {
              <li>
                <span class="hito" [class]="'hito ' + colorHito(h.tipo)" aria-hidden="true"></span>
                <p class="mono">{{ fecha(h.fecha) }}</p>
                <p class="titulo-hito">{{ h.titulo }}</p>
                <p class="pequeno suave">{{ h.detalle }}</p>
              </li>
            } @empty {
              <li class="vacio">Aún no hay actividad. Empieza con el diagnóstico.</li>
            }
          </ol>
        </section>

        <div>
          <section class="tarjeta">
            <div class="tarjeta-titulo"><h2>Certificaciones e insignias</h2><span class="mono">{{ r.certificaciones.length }} vigentes</span></div>
            @for (c of r.certificaciones; track c.titulo; let i = $index) {
              <div class="certificado" [class]="'certificado ' + colorBorde(i)">
                <div><p class="negrita">{{ c.titulo }}</p><p class="mini suave">{{ c.fecha ? 'Emitida ' + fecha(c.fecha) : c.detalle }}</p></div>
                <span class="check"><pc-icono nombre="sello" [tam]="20" /></span>
              </div>
            } @empty {
              <p class="suave pequeno">Completa 3 sesiones de 90 min (4,5 h en total) para obtener tu certificado. Llevas {{ r.progreso.sesionesAnio }}.</p>
            }
          </section>
          <section class="tarjeta">
            <div class="tarjeta-titulo"><h2>Habilidades desarrolladas</h2></div>
            <div class="fila">
              @for (h of r.habilidades; track h.nombre; let i = $index) {
                <span class="chip habilidad" [class]="'chip habilidad ' + (h.desarrollada ? colorChip(i) : '')" [attr.title]="h.porcentaje + '%'">
                  @if (h.desarrollada) { <pc-icono nombre="check" [tam]="14" /> } {{ h.nombre }}
                </span>
              }
            </div>
            <p class="mini suave">Con color: habilidades con promedio de 75 % o más en tus 5 prácticas más recientes.</p>
          </section>
        </div>
      </div>
    } @else if (store.error()) {
      <p class="error" role="alert">{{ store.error() }}</p>
    } @else {
      <p class="suave">Cargando tu perfil…</p>
    }
  `,
  styles: `
    .perfil { align-items: center; }
    .identidad { align-items: flex-start; gap: 1.25rem; flex-wrap: nowrap; }
    .avatar-grande {
      width: 96px; height: 96px; border-radius: 18px; display: grid; place-items: center; flex-shrink: 0;
      background: var(--fondo-azul); color: var(--color-primario); font-size: 2rem; font-weight: 700; border: 4px solid var(--color-superficie); box-shadow: 0 0 0 1px var(--color-borde);
    }
    .perfil h1 { margin: 0; }
    .cargo { color: var(--color-rojo) !important; font-size: 1.1rem; margin: 0.35rem 0 0.5rem !important; }
    .datos { gap: 1.25rem; font-size: 0.875rem; margin: 0.15rem 0 !important; }
    .datos span { display: inline-flex; align-items: center; gap: 0.35rem; }
    .stat { display: flex; align-items: center; gap: 1rem; margin: 0; }
    .stat p { margin: 0; }
    .stat .cifra { font-size: 1.45rem; }
    .caja { width: 48px; height: 48px; border-radius: 12px; display: grid; place-items: center; flex-shrink: 0; }
    .caja.azul { background: var(--fondo-azul); color: var(--color-primario); }
    .caja.rosa { background: var(--fondo-rojo); color: var(--color-rojo); }
    .caja.amarilla { background: var(--fondo-amarillo); color: var(--texto-amarillo); }
    .rejilla-perfil { display: grid; gap: var(--espacio); grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); margin-top: var(--espacio); align-items: start; }
    .linea { list-style: none; margin: 0; padding: 0 0 0 1.75rem; position: relative; }
    .linea::before { content: ''; position: absolute; left: 6px; top: 6px; bottom: 6px; border-left: 2px solid var(--color-borde); }
    .linea li { position: relative; padding-bottom: 1.4rem; }
    .linea p { margin: 0 0 0.2rem; }
    .hito { position: absolute; left: -1.75rem; top: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--color-azul); }
    .hito.verde { background: var(--color-verde); }
    .hito.rojo { background: var(--color-rojo-vivo); }
    .hito.amarillo { background: var(--color-amarillo); }
    .titulo-hito { color: var(--color-primario); font-size: 1.02rem; }
    .certificado { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.9rem 1rem; margin-bottom: 0.75rem; border: 1px solid var(--color-borde); border-left: 4px solid var(--color-azul); border-radius: 10px; background: var(--color-superficie-alt); }
    .certificado p { margin: 0; }
    .certificado.rojo { border-left-color: var(--color-rojo-vivo); }
    .certificado.amarillo { border-left-color: var(--color-amarillo); }
    .certificado.verde { border-left-color: var(--color-verde); }
    .check { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--fondo-verde); color: var(--color-verde); flex-shrink: 0; }
    .habilidad { padding: 0.45rem 0.85rem; font-size: 0.85rem; font-weight: 500; border: 1px solid var(--color-borde); color: var(--color-texto-suave); }
    @media (max-width: 860px) { .rejilla-perfil { grid-template-columns: 1fr; } }
    @media (max-width: 560px) { .identidad { flex-direction: column; } .avatar-grande { width: 72px; height: 72px; font-size: 1.5rem; } }
  `,
})
export class PerfilComponent implements OnInit {
  readonly store = inject(CuidaStore);
  readonly anio = new Date().getFullYear();
  readonly fecha = fechaCorta;
  readonly ini = computed(() => iniciales(this.store.resumen()?.perfil.alias));
  readonly desarrolladas = computed(() => this.store.resumen()?.habilidades.filter((h) => h.desarrollada).length ?? 0);
  readonly antiguedad = computed(() => {
    const a = this.store.resumen()?.perfil.antiguedad;
    if (!a) return '';
    const partes = [];
    if (a.anios) partes.push(`${a.anios} ${a.anios === 1 ? 'año' : 'años'}`);
    partes.push(`${a.meses} ${a.meses === 1 ? 'mes' : 'meses'}`);
    return partes.join(', ');
  });

  ngOnInit() {
    this.store.cargar();
  }

  canal(c: string) {
    return NOMBRE_CANAL[c] ?? c;
  }
  colorHito(t: string) {
    return COLOR_HITO[t] ?? 'azul';
  }
  colorBorde(i: number) {
    return COLORES_BORDE[i % COLORES_BORDE.length];
  }
  colorChip(i: number) {
    return COLORES_CHIP[i % COLORES_CHIP.length];
  }
}
