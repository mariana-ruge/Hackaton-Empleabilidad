import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CuidaStore, fechaCorta, iniciales } from '../../core/cuida.store';
import { CursoResumen, NOMBRE_CANAL } from '../../core/models';
import { ApiService } from '../../core/api.service';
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

      <div class="cifras">
        <a class="tarjeta stat enlace" routerLink="/progreso" title="Ver mi progreso"><span class="caja azul"><pc-icono nombre="birrete" [tam]="24" /></span><div><p class="cifra">{{ r.progreso.practicasAnio }} {{ r.progreso.practicasAnio === 1 ? 'práctica' : 'prácticas' }}</p><p class="pequeno suave">En el Simulador IA en {{ anio }}</p></div><pc-icono class="flecha" nombre="derecha" [tam]="18" /></a>
        <a class="tarjeta stat enlace" routerLink="/ruta" title="Ver mi ruta hacia la certificación"><span class="caja verde"><pc-icono nombre="sello" [tam]="24" /></span><div><p class="cifra">{{ r.progreso.certificadoAnio ? 'Certificado' : sesionesHechas() + ' de 3 sesiones' }}</p><p class="pequeno suave">{{ r.progreso.certificadoAnio ? 'Cuidador de la Confianza ' + anio : 'Certificación ' + anio + ' · ' + (3 - sesionesHechas() === 1 ? 'te falta 1' : 'te faltan ' + (3 - sesionesHechas())) }}</p></div><pc-icono class="flecha" nombre="derecha" [tam]="18" /></a>
        <a class="tarjeta stat enlace" routerLink="/logros" title="Ver mis logros"><span class="caja rosa"><pc-icono nombre="medalla" [tam]="24" /></span><div><p class="cifra">{{ totalInsignias() }} {{ totalInsignias() === 1 ? 'insignia' : 'insignias' }}</p><p class="pequeno suave">de {{ r.logros.insignias.length }} · ganadas practicando</p></div><pc-icono class="flecha" nombre="derecha" [tam]="18" /></a>
        <a class="tarjeta stat enlace" routerLink="/ruta" title="Ver mi ruta"><span class="caja amarilla"><pc-icono nombre="cerebro" [tam]="24" /></span><div><p class="cifra">{{ desarrolladas() }} habilidades</p><p class="pequeno suave">Desarrolladas en tu ruta</p></div><pc-icono class="flecha" nombre="derecha" [tam]="18" /></a>
      </div>

      <div class="rejilla-perfil">
        <section class="tarjeta">
          <div class="tarjeta-titulo"><h2>Línea de tiempo de aprendizaje</h2><span class="chip">Trayectoria {{ anio }}</span></div>
          <ol class="linea">
            @for (h of r.lineaDeTiempo; track $index) {
              <li>
                <span class="hito" [class]="'hito ' + colorHito(h.tipo)" aria-hidden="true"></span>
                <a class="hito-enlace" [routerLink]="h.enlace?.ruta ?? '/progreso'" [queryParams]="h.enlace?.query" [fragment]="h.enlace?.ancla">
                  <p class="mono">{{ fecha(h.fecha) }}</p>
                  <p class="titulo-hito">{{ h.titulo }}</p>
                  <p class="pequeno suave">{{ h.detalle }}</p>
                  <span class="accion">{{ accion(h) }} <pc-icono nombre="derecha" [tam]="14" /></span>
                </a>
              </li>
            } @empty {
              <li class="vacio">Aún no hay actividad. <a routerLink="/diagnostico">Empieza con el diagnóstico →</a></li>
            }
          </ol>
        </section>

        <div>
          <section class="tarjeta">
            <div class="tarjeta-titulo"><h2>Certificación {{ anio }}</h2><span class="chip" [class.verde]="r.progreso.certificadoAnio">{{ r.progreso.certificadoAnio ? 'Obtenida' : sesionesHechas() + ' de 3 sesiones' }}</span></div>
            <p class="mini suave">Cuidador de la Confianza: 3 sesiones de formación de 90 min (4,5 h) en el año.</p>
            <ol class="sesiones">
              @for (ses of sesiones(); track ses.numero) {
                <li [class.hecha]="ses.fecha">
                  <span class="marca" aria-hidden="true">@if (ses.fecha) { <pc-icono nombre="check" [tam]="14" /> } @else { {{ ses.numero }} }</span>
                  <div>
                    <p class="negrita">Sesión {{ ses.numero }} · {{ ses.fecha ? 'Hecha' : 'Pendiente' }}</p>
                    <p class="mini suave">{{ ses.fecha ? (ses.curso ? ses.curso + ' · ' : '') + fecha(ses.fecha) : 'La agenda tu líder; se registra al asistir.' }}</p>
                  </div>
                </li>
              }
            </ol>
            @if (!r.progreso.certificadoAnio) {
              <a class="pequeno negrita" routerLink="/ruta">{{ 3 - sesionesHechas() === 1 ? 'Te falta 1 sesión' : 'Te faltan ' + (3 - sesionesHechas()) + ' sesiones' }} · Ver mi ruta →</a>
            }
          </section>
          <section class="tarjeta">
            <div class="tarjeta-titulo"><h2>Insignias</h2><a class="pequeno negrita" routerLink="/logros">{{ totalInsignias() }} ganadas · Ver todas →</a></div>
            @for (c of r.certificaciones; track c.titulo; let i = $index) {
              <a class="certificado" [class]="'certificado ' + colorBorde(i)" [routerLink]="c.enlace?.ruta ?? '/logros'" [fragment]="c.enlace?.ancla" [attr.title]="'Ver ' + c.titulo">
                <div><p class="negrita">{{ c.titulo }}</p><p class="mini suave">{{ c.fecha ? 'Emitida ' + fecha(c.fecha) : c.detalle }}</p></div>
                <span class="check"><pc-icono nombre="sello" [tam]="20" /></span>
              </a>
            }
            @if (totalInsignias() === 0) {
              <p class="suave pequeno">Aún no tienes insignias. Se ganan practicando. <a routerLink="/practicar">Ir al simulador →</a></p>
            }
          </section>
          <section class="tarjeta">
            <div class="tarjeta-titulo"><h2>Cursos aprobados</h2><a class="pequeno negrita" routerLink="/cursos">{{ cursosAprobados().length }} de {{ totalCursos() }} · Ver cursos →</a></div>
            @for (cu of cursosAprobados(); track cu.id; let i = $index) {
              <a class="certificado" [class]="'certificado ' + colorBorde(i + 1)" [routerLink]="'/cursos/' + cu.id" [attr.title]="'Ver ' + cu.nombre">
                <div><p class="negrita">{{ cu.nombre }}</p><p class="mini suave">Test aprobado · {{ cu.mejor }}%{{ cu.fechaInsignia ? ' · ' + fecha(cu.fechaInsignia) : '' }}</p></div>
                <span class="check"><pc-icono nombre="checkCirculo" [tam]="20" /></span>
              </a>
            } @empty {
              <p class="suave pequeno">Aún no apruebas cursos. <a routerLink="/cursos">Empieza uno →</a></p>
            }
          </section>
          <section class="tarjeta">
            <div class="tarjeta-titulo"><h2>Habilidades desarrolladas</h2><a class="pequeno negrita" routerLink="/ruta">Practicar en mi ruta →</a></div>
            <div class="fila">
              @for (h of r.habilidades; track h.nombre; let i = $index) {
                <a class="chip habilidad" [class]="'chip habilidad ' + (h.desarrollada ? colorChip(i) : '')" routerLink="/ruta" [attr.title]="h.porcentaje + '% · Practicar en mi ruta'">
                  @if (h.desarrollada) { <pc-icono nombre="check" [tam]="14" /> } {{ h.nombre }}
                </a>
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
    a.enlace, a.certificado, a.hito-enlace, a.habilidad { text-decoration: none; color: inherit; }
    a.enlace { transition: border-color 0.15s, transform 0.15s; }
    a.enlace:hover, a.certificado:hover { border-color: var(--color-azul); transform: translateY(-2px); }
    .stat > div { flex: 1; }
    .flecha { color: var(--color-texto-suave); }
    .hito-enlace { display: block; margin: -0.4rem -0.6rem; padding: 0.4rem 0.6rem; border-radius: 10px; }
    .hito-enlace:hover { background: var(--color-superficie-alt); }
    .hito-enlace:hover .titulo-hito { text-decoration: underline; }
    .accion { display: inline-flex; align-items: center; gap: 0.25rem; font-size: 0.82rem; font-weight: 600; color: var(--color-azul); margin-top: 0.15rem; }
    a.certificado { transition: border-color 0.15s, transform 0.15s; }
    a.habilidad:hover { border-color: var(--color-azul); }
    .stat .cifra { font-size: 1.45rem; }
    .caja { width: 48px; height: 48px; border-radius: 12px; display: grid; place-items: center; flex-shrink: 0; }
    .caja.azul { background: var(--fondo-azul); color: var(--color-primario); }
    .caja.rosa { background: var(--fondo-rojo); color: var(--color-rojo); }
    .cifras { display: grid; gap: var(--espacio); grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); }
    .cifras .stat { gap: 0.75rem; padding: 1rem 1.1rem; }
    .cifras .stat .cifra { font-size: 1.25rem; line-height: 1.2; white-space: nowrap; }
    .cifras .caja { width: 42px; height: 42px; }
    .cifras .flecha { flex-shrink: 0; }
    .caja.verde { background: var(--fondo-verde); color: var(--color-verde); }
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
    .sesiones { list-style: none; margin: 0.75rem 0; padding: 0; display: grid; gap: 0.5rem; }
    .sesiones li { display: flex; gap: 0.75rem; align-items: center; padding: 0.6rem 0.75rem; border: 1px dashed var(--color-borde); border-radius: 10px; }
    .sesiones li.hecha { border-style: solid; background: var(--color-superficie-alt); }
    .sesiones p { margin: 0; }
    .marca { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; flex-shrink: 0; font-weight: 700; font-size: 0.85rem; border: 2px solid var(--color-borde); color: var(--color-texto-suave); }
    .hecha .marca { background: var(--fondo-verde); border-color: var(--color-verde); color: var(--color-verde); }
    .check { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--fondo-verde); color: var(--color-verde); flex-shrink: 0; }
    .habilidad { padding: 0.45rem 0.85rem; font-size: 0.85rem; font-weight: 500; border: 1px solid var(--color-borde); color: var(--color-texto-suave); }
    @media (max-width: 860px) { .rejilla-perfil { grid-template-columns: 1fr; } }
    @media (max-width: 560px) { .identidad { flex-direction: column; } .avatar-grande { width: 72px; height: 72px; font-size: 1.5rem; } }
  `,
})
export class PerfilComponent implements OnInit {
  readonly store = inject(CuidaStore);
  private readonly api = inject(ApiService);
  private readonly cursos = signal<CursoResumen[]>([]);
  readonly cursosAprobados = computed(() => this.cursos().filter((c) => c.aprobado));
  readonly totalCursos = computed(() => this.cursos().length || 12);
  /** Insignias = las que se ganan practicando (las mismas de Mis logros). Los cursos se cuentan aparte. */
  readonly totalInsignias = computed(() => this.store.resumen()?.logros.obtenidas ?? 0);
  readonly sesiones = computed(() => {
    const p = this.store.resumen()?.progreso;
    return p?.sesionesPrograma ?? [1, 2, 3].map((numero) => ({ numero, fecha: numero <= (p?.sesionesAnio ?? 0) ? '' : null, curso: null }));
  });
  readonly sesionesHechas = computed(() => Math.min(3, this.store.resumen()?.progreso.sesionesAnio ?? 0));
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
    this.api.cursos().subscribe({ next: (c) => this.cursos.set(c) });
  }

  canal(c: string) {
    return NOMBRE_CANAL[c] ?? c;
  }
  /** Qué puede hacer el servidor desde cada hito para seguir avanzando. */
  accion(h: { tipo: string; detalle: string }) {
    switch (h.tipo) {
      case 'practica': return 'Practicar de nuevo';
      case 'curso': return h.detalle.startsWith('Test') ? 'Repetir el test' : 'Ver el curso';
      case 'capsula': return 'Repasar la cápsula';
      case 'reto': return 'Ir a los retos';
      case 'diagnostico': return 'Ver mi diagnóstico';
      case 'certificacion': return 'Ver mis logros';
      case 'nivel': return 'Ver mi progreso';
      default: return 'Ver mi ruta';
    }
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
