import { Component, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CuidaStore } from '../../core/cuida.store';
import { IconoComponent } from '../../shared/ui/icono.component';

/** 4. Mi ruta de aprendizaje (mockup): 5 etapas con objetivo, actividades y avance. */
@Component({
  selector: 'pc-ruta',
  imports: [RouterLink, IconoComponent],
  template: `
    <section class="tarjeta cabecera-pagina">
      <div>
        <h1>Tu ruta para convertirte en un Cuidador de la Confianza</h1>
        <p>Ruta personalizada en 5 etapas · 3 sesiones de 90 min (4,5 horas de formación para certificarte){{ store.resumen() ? ' en ' + store.resumen()!.perfil.entidad : '' }}.</p>
      </div>
      <div class="fila">
        <a class="boton secundario" routerLink="/ruta/aprendizaje"><pc-icono nombre="birrete" [tam]="18" /> Modalidades y malla curricular</a>
        <a class="boton rojo" routerLink="/practicar"><pc-icono nombre="chat" [tam]="18" /> Ir a práctica en Simulador IA</a>
      </div>
    </section>

    @if (store.resumen(); as r) {
      <section class="recomendacion">
        <span class="chispa"><pc-icono nombre="destellos" [tam]="24" /></span>
        <div>
          <p class="negrita">Recomendación inteligente de SAVIA</p>
          <p>{{ r.ruta.recomendacion }}</p>
        </div>
        <span class="chip blanco avance">Avance total {{ r.ruta.avance }}%</span>
      </section>

      <div class="etapas">
        @for (e of r.ruta.etapas; track e.numero) {
          <article class="tarjeta etapa" [class.curso]="e.estado === 'En curso'">
            <div class="fila entre">
              <span class="mono" [class.rojo]="e.estado === 'En curso'">Etapa {{ e.numero }}@if (e.minutos !== null) { · {{ e.minutos }} min }</span>
              <span class="chip" [class.verde]="e.estado === 'Completada'" [class.amarillo]="e.estado === 'En curso'">{{ e.estado }}</span>
            </div>
            <h2>{{ e.numero }}. {{ e.nombre }}</h2>
            <p class="pequeno"><strong>Objetivo:</strong> {{ e.objetivo }}</p>
            <p class="pequeno"><strong>Actividades:</strong> {{ e.actividades }}</p>
            <div class="avance-etapa">
              <div class="fila entre mini"><span>Avance</span><strong [class.verde-txt]="e.avance >= 100" [class.rojo-txt]="e.avance < 100">{{ e.avance }}%</strong></div>
              <div class="barra gruesa" [class.verde]="e.avance >= 100" [class.rojo]="e.avance < 100"><span [style.width.%]="e.avance"></span></div>
              @if (e.estado === 'En curso') {
                <a class="boton rojo completo" [routerLink]="e.accion.ruta">{{ e.accion.texto }} <pc-icono nombre="derecha" [tam]="16" /></a>
              } @else if (e.estado === 'Pendiente' || e.numero === 2) {
                <a class="boton secundario completo" [routerLink]="e.accion.ruta">{{ e.accion.texto }}</a>
              }
            </div>
          </article>
        }
      </div>
    } @else if (store.error()) {
      <p class="error" role="alert">{{ store.error() }}</p>
    } @else {
      <p class="suave">Cargando tu ruta…</p>
    }
  `,
  styles: `
    .recomendacion {
      display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: var(--espacio);
      background: var(--fondo-azul); border: 1px solid var(--borde-azul); border-radius: var(--radio); padding: 1.1rem 1.25rem;
    }
    .recomendacion > div { flex: 1; min-width: 220px; }
    .recomendacion p { margin: 0; }
    .recomendacion .negrita { color: var(--color-primario); font-size: 1.05rem; margin-bottom: 0.2rem; }
    .chispa { width: 44px; height: 44px; border-radius: 12px; background: var(--color-boton-primario); color: #fff; display: grid; place-items: center; flex-shrink: 0; }
    .avance { border: 1px solid var(--borde-azul); }
    .etapas { display: grid; gap: var(--espacio); grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); }
    .etapa { display: flex; flex-direction: column; margin: 0; }
    .etapa.curso { border: 2px solid var(--color-rojo-vivo); }
    .etapa h2 { margin: 0.85rem 0 0.6rem; font-size: 1.2rem; }
    .etapa p { color: var(--color-texto-suave); }
    .etapa p strong { color: var(--color-texto); }
    .mono.rojo { color: var(--color-rojo); }
    .avance-etapa { margin-top: auto; padding-top: 0.5rem; }
    .avance-etapa .fila { margin-bottom: 0.4rem; }
    .verde-txt { color: var(--color-verde); }
    .rojo-txt { color: var(--color-rojo); }
    .completo { width: 100%; margin-top: 1rem; }
  `,
})
export class RutaComponent implements OnInit {
  readonly store = inject(CuidaStore);

  ngOnInit() {
    this.store.cargar();
  }
}
