import { Component, computed, input } from '@angular/core';

/** Cuenta regresiva mm:ss. */
@Component({
  selector: 'pc-cronometro',
  template: `<span class="cronometro" [class.poco]="segundos() <= 30" role="timer" [attr.aria-label]="'Quedan ' + texto()">⏱ {{ texto() }}</span>`,
  styles: `.cronometro { font-variant-numeric: tabular-nums; font-weight: 700; } .poco { color: var(--color-peligro); }`,
})
export class CronometroComponent {
  readonly segundos = input.required<number>();
  readonly texto = computed(() => {
    const s = Math.max(0, this.segundos());
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
}

/** Nivel de molestia del ciudadano, 0 (tranquilo) a 10 (furioso). */
@Component({
  selector: 'pc-medidor-animo',
  template: `
    <div class="medidor" role="meter" aria-valuemin="0" aria-valuemax="10" [attr.aria-valuenow]="emocion()" [attr.aria-label]="'Molestia del ciudadano: ' + etiqueta()">
      <span class="pequeno">Ánimo: {{ etiqueta() }}</span>
      <div class="barra"><div class="relleno" [style.width.%]="emocion() * 10" [style.background]="color()"></div></div>
    </div>`,
  styles: `
    .medidor { min-width: 160px; }
    .barra { height: 8px; background: var(--color-borde); border-radius: 4px; overflow: hidden; }
    .relleno { height: 100%; transition: width 0.4s; }
  `,
})
export class MedidorAnimoComponent {
  readonly emocion = input.required<number>();
  readonly etiqueta = computed(() => {
    const e = this.emocion();
    return e <= 2 ? 'tranquilo' : e <= 4 ? 'inquieto' : e <= 6 ? 'molesto' : e <= 8 ? 'muy molesto' : 'furioso';
  });
  readonly color = computed(() => (this.emocion() >= 7 ? 'var(--color-peligro)' : this.emocion() >= 4 ? 'var(--color-alerta)' : 'var(--color-exito)'));
}

/** Burbuja de chat. */
@Component({
  selector: 'pc-burbuja',
  template: `<div class="burbuja" [class.propia]="propia()"><span class="solo-lector">{{ propia() ? 'Tú' : 'Ciudadano' }}:</span><ng-content /></div>`,
  styles: `
    :host { display: flex; }
    :host:has(.propia) { justify-content: flex-end; }
    .burbuja { max-width: 85%; padding: 0.6rem 0.9rem; border-radius: 14px; background: var(--color-superficie); border: 1px solid var(--color-borde); margin: 0.25rem 0; }
    .propia { background: #e0ecf5; border-color: #bcd3e6; }
  `,
})
export class BurbujaComponent {
  readonly propia = input(false);
}
