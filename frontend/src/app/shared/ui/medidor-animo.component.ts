import { Component, Input } from '@angular/core';

@Component({
  selector: 'pc-medidor-animo',
  standalone: true,
  template: `
    <div role="status" aria-live="polite" style="margin: 0.5rem 0;">
      <div style="display:flex; justify-content:space-between; font-size:0.875rem; font-weight:600; color:var(--color-texto);">
        <span>Ánimo ciudadano: {{ etiqueta }}</span>
        <span>Frustración {{ emocion }}/10</span>
      </div>
      <div style="height:10px; background:var(--color-barra-fondo); border-radius:999px; overflow:hidden; margin-top:4px;">
        <div
          [style.width.%]="emocion * 10"
          [style.background]="color"
          style="height:100%; transition:width 0.3s ease;"
        ></div>
      </div>
    </div>
  `,
})
export class MedidorAnimoComponent {
  @Input() emocion = 6;

  get etiqueta(): string {
    if (this.emocion <= 3) return 'Tranquilo / Satisfecho';
    if (this.emocion <= 6) return 'Inquieto';
    return 'Frustrado / Molesto';
  }

  get color(): string {
    if (this.emocion <= 3) return '#15803D';
    if (this.emocion <= 6) return '#D97706';
    return '#B91C1C';
  }
}
