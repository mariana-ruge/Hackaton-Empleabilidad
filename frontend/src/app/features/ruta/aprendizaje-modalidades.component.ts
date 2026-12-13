import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';
import { CuidaStore } from '../../core/cuida.store';
import { EstadoDominioModulo, MallaCurricularVista, ModuloMallaResumen, SesionSincronicaVista } from '../../core/models';
import { IconoComponent } from '../../shared/ui/icono.component';

type FiltroModalidad = 'todas' | 'sincronica' | 'asincronica';
type PestanaMalla = 'matriz' | 'gamificacion' | 'fuentes';

const ETIQUETA_DOMINIO: Record<EstadoDominioModulo, string> = {
  por_iniciar: 'Pendiente',
  visto: 'Visto',
  practicado: 'Practicado',
  demostrado: 'Dominio demostrado',
};

/** 4B. Etapa 2: Aprendizaje — Ruta por modalidad y dimensión + Malla Curricular completa. */
@Component({
  selector: 'pc-aprendizaje-modalidades',
  imports: [RouterLink, IconoComponent],
  template: `
    <section class="tarjeta cabecera-pagina cabecera-modalidades">
      <div class="cabecera-izq">
        <nav class="miga-etapa" aria-label="Ruta de navegación">
          <a routerLink="/ruta">← Mi ruta de aprendizaje</a>
          <span aria-hidden="true">/</span>
          <span class="etapa-activa">Etapa 2 · Aprendizaje</span>
        </nav>
        <h1>Ruta de aprendizaje por modalidad y dimensión</h1>
        <p>Combina sesiones sincrónicas en vivo y cápsulas asincrónicas a tu ritmo en las tres dimensiones clave.</p>
      </div>

      @if (datos(); as d) {
        <div class="pastillas-filtro" role="tablist" aria-label="Filtrar por modalidad">
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="modalidad() === 'todas'"
            [class.activa]="modalidad() === 'todas'"
            (click)="modalidad.set('todas')"
          >
            Todas ({{ d.conteos.todas }})
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="modalidad() === 'sincronica'"
            [class.activa]="modalidad() === 'sincronica'"
            (click)="modalidad.set('sincronica')"
          >
            Sincrónica ({{ d.conteos.sincronicas }})
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="modalidad() === 'asincronica'"
            [class.activa]="modalidad() === 'asincronica'"
            (click)="modalidad.set('asincronica')"
          >
            Asincrónica ({{ d.conteos.asincronica || d.conteos.asincronicas }})
          </button>
        </div>
      }
    </section>

    @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    @if (aviso()) {
      <p class="tarjeta aviso-sesion" role="status">
        <pc-icono nombre="checkCirculo" [tam]="18" />
        <span>{{ aviso() }}</span>
      </p>
    }

    @if (datos(); as d) {
      <div class="columnas-dimension">
        @for (col of d.columnas; track col.id) {
          <section [class]="'columna-dim ' + col.color" [attr.aria-label]="col.titulo">
            <header class="col-cabecera">
              <span class="col-icono"><pc-icono [nombre]="col.icono" [tam]="20" /></span>
              <div class="col-titulos">
                <h2>{{ col.titulo }}</h2>
                <p>{{ col.subtitulo }}</p>
              </div>
              <span class="col-pct">{{ col.porcentaje }}%</span>
            </header>

            <div class="col-cuerpo">
              @if (modalidad() !== 'asincronica') {
                <div class="bloque-modalidad">
                  <div class="mod-encabezado">
                    <span class="mod-titulo">
                      <pc-icono nombre="video" [tam]="15" />
                      Modalidad Sincrónica
                    </span>
                    <span class="mono mod-tag">En vivo</span>
                  </div>

                  <div class="lista-tarjetas">
                    @for (s of col.sincronicas; track s.id) {
                      <article class="card-item sincronica" [class.destacada]="s.destacada">
                        <div class="card-fila-top">
                          <h3>{{ s.titulo }}</h3>
                          <span class="chip-min" [class.amarillo]="s.destacada">{{ s.minutos }} min</span>
                        </div>
                        <p class="card-meta">{{ s.horario }} · {{ s.espacio }}</p>

                        @if (s.inscrito) {
                          <button
                            type="button"
                            class="btn-accion inscrito"
                            [disabled]="procesandoId() === s.id"
                            (click)="alternarInscripcion(s)"
                          >
                            <pc-icono nombre="checkCirculo" [tam]="15" />
                            Cupo inscrito · Cancelar
                          </button>
                        } @else {
                          <button
                            type="button"
                            [class]="'btn-accion ' + (s.destacada ? 'primario-' + col.color : 'agendar')"
                            [disabled]="procesandoId() === s.id"
                            (click)="alternarInscripcion(s)"
                          >
                            {{ procesandoId() === s.id ? 'Reservando…' : s.accionTexto }}
                          </button>
                        }
                      </article>
                    }
                  </div>
                </div>
              }

              @if (modalidad() !== 'sincronica') {
                <div class="bloque-modalidad">
                  <div class="mod-encabezado">
                    <span class="mod-titulo">
                      <pc-icono nombre="playCirculo" [tam]="15" />
                      Modalidad Asincrónica
                    </span>
                    <span class="mono mod-tag">A tu ritmo</span>
                  </div>

                  <div class="lista-tarjetas">
                    @for (m of col.asincronicas; track m.id) {
                      <a
                        class="card-item asincronica"
                        [class.completada]="m.avance >= 100"
                        [routerLink]="['/ruta/aprendizaje', m.id]"
                      >
                        <div class="card-fila-top">
                          <div>
                            <span class="mini modulo-kicker">Módulo {{ m.numero }} · Insignia «{{ m.insignia }}»</span>
                            <h3>{{ m.tituloCorto }}</h3>
                          </div>
                          <span
                            class="pct-chip"
                            [class.verde]="m.avance >= 100"
                            [class.azul]="m.avance > 0 && m.avance < 100"
                          >
                            {{ m.avance }}%
                          </span>
                        </div>

                        <p class="card-meta">
                          {{ m.minutos }} min · {{ m.formato }} · {{ etiquetaDominio(m.estadoDominio) }}
                        </p>

                        @if (m.avance < 100) {
                          <div class="barra-mini" [class.activa]="m.avance > 0">
                            <span [style.width.%]="m.avance"></span>
                          </div>
                        }
                      </a>
                    }
                  </div>
                </div>
              }
            </div>
          </section>
        }
      </div>

      <!-- Malla Curricular Oficial, Gamificación y Fuentes -->
      <section class="tarjeta seccion-malla" id="matriz-curricular">
        <div class="fila entre malla-top">
          <div>
            <span class="chip azul"><pc-icono nombre="birrete" [tam]="14" /> Diseño instruccional oficial</span>
            <h2>{{ d.titulo }}</h2>
            <p class="pequeno suave">{{ d.proposito }}</p>
          </div>
          <div class="pastillas-filtro" role="tablist" aria-label="Secciones de la malla curricular">
            <button type="button" role="tab" [class.activa]="pestanaMalla() === 'matriz'" (click)="pestanaMalla.set('matriz')">
              Módulos ({{ d.conteos.asincronicas }})
            </button>
            <button type="button" role="tab" [class.activa]="pestanaMalla() === 'gamificacion'" (click)="pestanaMalla.set('gamificacion')">
              Gamificación y salvaguardas
            </button>
            <button type="button" role="tab" [class.activa]="pestanaMalla() === 'fuentes'" (click)="pestanaMalla.set('fuentes')">
              Fuentes y validaciones
            </button>
          </div>
        </div>

        @if (pestanaMalla() === 'matriz') {
          <div class="rejilla-malla">
            @for (m of todosModulos(); track m.id) {
              <article class="malla-card">
                <div class="fila entre">
                  <span class="chip" [class.azul]="m.dimension === 'tecnicas'" [class.rojo]="m.dimension === 'socioemocionales'" [class.verde]="m.dimension === 'estrategicas'">
                    Módulo {{ m.numero }} · {{ nombreDimCorto(m.dimension) }}
                  </span>
                  <span class="chip" [class.verde]="m.aprobado" [class.amarillo]="!m.aprobado && m.avance > 0">
                    {{ etiquetaDominio(m.estadoDominio) }} · {{ m.avance }}%
                  </span>
                </div>

                <h3>{{ m.titulo }}</h3>
                <p class="pequeno">{{ m.proposito }}</p>

                <div class="malla-bloques mini">
                  <div>
                    <strong>Unidades:</strong> {{ m.microleccionesCompletadas }} / {{ m.totalMicrolecciones }} microlecciones ({{ m.duracionOrientativa }})
                  </div>
                  <div>
                    <strong>Microexperiencia práctica:</strong> {{ m.microexperiencia.titulo }}
                  </div>
                  <div>
                    <strong>Evidencia e insignia:</strong> {{ m.microexperiencia.evidencia }} · Insignia <em>«{{ m.insignia }}»</em>
                  </div>
                  <div class="suave">
                    <strong>Fuente:</strong> {{ m.fuente }}
                  </div>
                </div>

                <div class="fila entre malla-card-pie">
                  <span class="mini suave">{{ m.minutos }} min · {{ m.preguntasTotal }} preguntas</span>
                  <a class="boton secundario btn-abrir" [routerLink]="['/ruta/aprendizaje', m.id]">
                    Abrir contenidos <pc-icono nombre="derecha" [tam]="15" />
                  </a>
                </div>
              </article>
            }
          </div>
        } @else if (pestanaMalla() === 'gamificacion') {
          <div class="tabla-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Elemento</th>
                  <th scope="col">Regla pedagógica</th>
                  <th scope="col">Aplicación en SAVIA</th>
                </tr>
              </thead>
              <tbody>
                @for (g of d.sistemaGamificacion; track g.elemento) {
                  <tr>
                    <td class="negrita">{{ g.elemento }}</td>
                    <td>{{ g.regla }}</td>
                    <td class="pequeno suave">{{ g.aplicacion }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="mini suave nota-alcance">{{ d.notaAlcance }}</p>
          <div class="rejilla-2 fuentes-grid">
            @for (f of d.referenciasOficiales; track f.nombre) {
              <article class="fuente-card">
                <div class="fila" style="gap: 0.5rem;">
                  <pc-icono nombre="libro" [tam]="17" />
                  <strong>{{ f.nombre }}</strong>
                </div>
                <p class="pequeno suave">{{ f.uso }}</p>
                <a class="mini enlace-fuente" [href]="f.url" target="_blank" rel="noopener noreferrer">
                  Consultar referente oficial →
                </a>
              </article>
            }
          </div>
        }
      </section>
    } @else if (!error()) {
      <p class="suave">Cargando ruta de aprendizaje y malla curricular…</p>
    }
  `,
  styles: `
    .cabecera-modalidades {
      align-items: center;
      gap: 1.25rem;
    }
    .cabecera-izq { flex: 1; min-width: 260px; }
    .miga-etapa {
      display: flex; align-items: center; gap: 0.45rem; flex-wrap: wrap;
      font-size: 0.84rem; margin-bottom: 0.45rem; color: var(--color-texto-suave);
    }
    .miga-etapa a {
      color: var(--color-texto-suave); text-decoration: none; font-weight: 600;
    }
    .miga-etapa a:hover { color: var(--color-primario); text-decoration: underline; }
    .etapa-activa { color: var(--color-rojo); font-weight: 700; }

    .pastillas-filtro {
      display: inline-flex; align-items: center; gap: 0.25rem; flex-wrap: wrap;
      padding: 0.28rem; border-radius: 999px;
      background: var(--color-superficie-alt); border: 1px solid var(--color-borde);
    }
    .pastillas-filtro button {
      min-height: 36px; padding: 0.35rem 0.9rem; border-radius: 999px;
      background: transparent; color: var(--color-texto-suave);
      border: 0; font-size: 0.85rem; font-weight: 600;
    }
    .pastillas-filtro button:hover { color: var(--color-primario); }
    .pastillas-filtro button.activa {
      background: var(--color-boton-primario); color: #fff;
      box-shadow: 0 2px 6px rgb(12 40 73 / 0.18);
    }

    .aviso-sesion {
      display: flex; align-items: center; gap: 0.6rem;
      background: var(--fondo-verde); border-color: var(--borde-verde);
      color: var(--color-verde); font-weight: 600; padding: 0.8rem 1.1rem;
    }

    /* 3 Columnas por dimensión (fiel al diseño 4B) */
    .columnas-dimension {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1.1rem;
      margin-bottom: 1.35rem;
      align-items: stretch;
    }
    .columna-dim {
      background: var(--color-superficie);
      border: 1px solid var(--color-borde);
      border-radius: var(--radio);
      box-shadow: var(--sombra);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .col-cabecera {
      display: flex; align-items: center; gap: 0.8rem;
      padding: 1.05rem 1.15rem;
      border-bottom: 1px solid var(--color-borde);
    }
    .columna-dim.azul .col-cabecera { background: var(--fondo-azul); }
    .columna-dim.rojo .col-cabecera { background: var(--fondo-rojo); }
    .columna-dim.verde .col-cabecera { background: var(--fondo-verde); }

    .col-icono {
      width: 42px; height: 42px; border-radius: 12px;
      display: grid; place-items: center; color: #fff; flex-shrink: 0;
    }
    .columna-dim.azul .col-icono { background: #004182; }
    .columna-dim.rojo .col-icono { background: #c62828; }
    .columna-dim.verde .col-icono { background: #146c43; }

    .col-titulos { flex: 1; min-width: 0; }
    .col-titulos h2 { margin: 0; font-size: 1.05rem; line-height: 1.25; color: var(--color-primario); }
    .col-titulos p { margin: 0.15rem 0 0; font-size: 0.8rem; color: var(--color-texto-suave); }

    .col-pct {
      padding: 0.25rem 0.6rem; border-radius: 999px;
      font-size: 0.8rem; font-weight: 800; flex-shrink: 0;
      background: var(--color-superficie); border: 1px solid var(--color-borde);
    }
    .columna-dim.azul .col-pct { color: var(--color-azul); border-color: var(--borde-azul); }
    .columna-dim.rojo .col-pct { color: var(--color-rojo); border-color: var(--borde-rojo); }
    .columna-dim.verde .col-pct { background: var(--fondo-amarillo); color: var(--texto-amarillo); border-color: var(--borde-amarillo); }

    .col-cuerpo {
      padding: 1rem 1.05rem 1.15rem;
      display: flex; flex-direction: column; gap: 1.15rem; flex: 1;
    }
    .bloque-modalidad { display: flex; flex-direction: column; gap: 0.65rem; }
    .mod-encabezado {
      display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
    }
    .mod-titulo {
      display: inline-flex; align-items: center; gap: 0.42rem;
      font-size: 0.82rem; font-weight: 700; color: var(--color-primario);
    }
    .columna-dim.azul .mod-titulo pc-icono { color: var(--color-azul); }
    .columna-dim.rojo .mod-titulo pc-icono { color: var(--color-rojo); }
    .columna-dim.verde .mod-titulo pc-icono { color: var(--color-verde); }
    .mod-tag { font-size: 0.76rem; color: var(--color-texto-suave); }

    .lista-tarjetas { display: flex; flex-direction: column; gap: 0.7rem; }

    .card-item {
      padding: 0.9rem 0.95rem;
      border-radius: 14px;
      border: 1px solid var(--color-borde);
      background: var(--color-superficie-alt);
      display: flex; flex-direction: column; gap: 0.48rem;
      text-decoration: none; color: inherit;
      transition: border-color 0.15s, transform 0.12s, box-shadow 0.15s;
    }
    .card-item.sincronica.destacada {
      background: var(--color-superficie);
      box-shadow: 0 2px 10px rgb(12 40 73 / 0.05);
    }
    .card-item.asincronica:hover {
      border-color: var(--color-azul);
      transform: translateY(-1px);
      box-shadow: var(--sombra);
    }
    .card-item.asincronica.completada {
      background: var(--fondo-verde);
      border-color: var(--borde-verde);
    }

    .card-fila-top {
      display: flex; align-items: flex-start; justify-content: space-between; gap: 0.6rem;
    }
    .card-item h3 {
      margin: 0; font-size: 0.94rem; line-height: 1.32; color: var(--color-primario); font-weight: 700;
    }
    .modulo-kicker {
      display: block; color: var(--color-texto-suave); font-weight: 600; margin-bottom: 0.12rem;
    }
    .card-meta {
      margin: 0; font-size: 0.79rem; color: var(--color-texto-suave); line-height: 1.35;
    }

    .chip-min {
      padding: 0.18rem 0.52rem; border-radius: 999px; flex-shrink: 0;
      font-size: 0.74rem; font-weight: 700;
      background: var(--color-superficie); color: var(--color-texto-suave);
      border: 1px solid var(--color-borde);
    }
    .chip-min.amarillo {
      background: var(--fondo-amarillo); color: var(--texto-amarillo); border-color: var(--borde-amarillo);
    }

    .btn-accion {
      width: 100%; min-height: 36px; margin-top: 0.2rem;
      border-radius: 999px; font-size: 0.83rem; font-weight: 700;
      justify-content: center;
    }
    .btn-accion.primario-azul { background: #004182; border-color: #004182; color: #fff; }
    .btn-accion.primario-azul:hover { filter: brightness(1.08); }
    .btn-accion.primario-rojo { background: #c62828; border-color: #c62828; color: #fff; }
    .btn-accion.primario-rojo:hover { filter: brightness(1.08); }
    .btn-accion.primario-verde { background: #146c43; border-color: #146c43; color: #fff; }
    .btn-accion.primario-verde:hover { filter: brightness(1.08); }
    .btn-accion.agendar {
      background: var(--color-superficie); color: var(--color-primario);
      border: 1px solid var(--color-borde);
    }
    .btn-accion.agendar:hover { border-color: var(--color-primario); }
    .btn-accion.inscrito {
      background: var(--fondo-verde); color: var(--color-verde);
      border: 1px solid var(--borde-verde);
    }

    .pct-chip {
      padding: 0.16rem 0.5rem; border-radius: 999px; flex-shrink: 0;
      font-size: 0.76rem; font-weight: 800;
      background: var(--color-superficie); color: var(--color-texto-suave);
      border: 1px solid var(--color-borde);
    }
    .pct-chip.verde { background: var(--color-superficie); color: var(--color-verde); border-color: var(--borde-verde); }
    .pct-chip.azul { background: var(--fondo-azul); color: var(--color-azul); border-color: var(--borde-azul); }

    .barra-mini {
      height: 5px; width: 100%; border-radius: 999px;
      background: var(--color-borde); overflow: hidden; margin-top: 0.15rem;
    }
    .barra-mini span {
      display: block; height: 100%; border-radius: 999px;
      background: #004182; transition: width 0.25s ease;
    }

    /* Matriz curricular inferior */
    .seccion-malla { margin-top: 0.25rem; }
    .malla-top { gap: 1rem; margin-bottom: 1.1rem; align-items: flex-start; }
    .malla-top h2 { margin: 0.45rem 0 0.25rem; font-size: 1.25rem; }
    .malla-top p { margin: 0; max-width: 68ch; }

    .rejilla-malla {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 310px), 1fr));
      gap: 0.95rem;
    }
    .malla-card {
      padding: 1rem 1.1rem;
      border-radius: 14px;
      border: 1px solid var(--color-borde);
      background: var(--color-superficie-alt);
      display: flex; flex-direction: column; gap: 0.6rem;
    }
    .malla-card h3 { margin: 0.1rem 0 0; font-size: 1rem; color: var(--color-primario); }
    .malla-card p { margin: 0; color: var(--color-texto-suave); }
    .malla-bloques {
      display: flex; flex-direction: column; gap: 0.35rem;
      padding: 0.7rem 0.8rem; border-radius: 10px;
      background: var(--color-superficie); border: 1px solid var(--color-borde);
    }
    .malla-card-pie { margin-top: auto; padding-top: 0.35rem; }
    .btn-abrir { min-height: 34px; padding: 0.3rem 0.8rem; font-size: 0.83rem; }

    .nota-alcance {
      margin: 0 0 0.9rem; padding: 0.75rem 0.95rem; border-radius: 10px;
      background: var(--fondo-amarillo); border: 1px solid var(--borde-amarillo);
      color: var(--texto-amarillo);
    }
    .fuentes-grid { gap: 0.85rem; }
    .fuente-card {
      padding: 0.9rem 1rem; border-radius: 12px;
      border: 1px solid var(--color-borde); background: var(--color-superficie-alt);
      display: flex; flex-direction: column; gap: 0.4rem;
    }
    .fuente-card p { margin: 0; }
    .enlace-fuente { font-weight: 700; color: var(--color-azul); text-decoration: none; }
    .enlace-fuente:hover { text-decoration: underline; }

    @media (max-width: 1060px) {
      .columnas-dimension { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 720px) {
      .columnas-dimension { grid-template-columns: 1fr; }
    }
  `,
})
export class AprendizajeModalidadesComponent {
  private readonly api = inject(ApiService);
  private readonly store = inject(CuidaStore);

  readonly datos = signal<MallaCurricularVista & { conteos: MallaCurricularVista['conteos'] & { asincronica?: number } } | null>(null);
  readonly modalidad = signal<FiltroModalidad>('todas');
  readonly pestanaMalla = signal<PestanaMalla>('matriz');
  readonly procesandoId = signal('');
  readonly aviso = signal('');
  readonly error = signal('');

  readonly todosModulos = computed<ModuloMallaResumen[]>(() => {
    const cols = this.datos()?.columnas ?? [];
    return cols.flatMap((c) => c.asincronicas).sort((a, b) => a.numero - b.numero);
  });

  constructor() {
    this.cargar();
  }

  private cargar() {
    this.api.malla().subscribe({
      next: (d) => this.datos.set(d),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  etiquetaDominio(e: EstadoDominioModulo): string {
    return ETIQUETA_DOMINIO[e] ?? 'Pendiente';
  }

  nombreDimCorto(d: string): string {
    if (d === 'tecnicas') return 'Técnica';
    if (d === 'socioemocionales') return 'Socioemocional';
    return 'Estratégica';
  }

  alternarInscripcion(s: SesionSincronicaVista) {
    if (this.procesandoId()) return;
    this.procesandoId.set(s.id);
    this.error.set('');
    this.aviso.set('');
    const cancelar = s.inscrito;

    this.api.inscribirSesionMalla(s.id, cancelar).subscribe({
      next: (r) => {
        this.procesandoId.set('');
        this.aviso.set(
          r.inscrito
            ? `Te inscribiste a "${r.titulo}" (${r.horario} · ${r.espacio}).`
            : `Cancelaste tu reserva en "${r.titulo}".`,
        );
        this.cargar();
        this.store.cargar();
      },
      error: (e) => {
        this.procesandoId.set('');
        this.error.set(mensajeError(e));
      },
    });
  }
}
