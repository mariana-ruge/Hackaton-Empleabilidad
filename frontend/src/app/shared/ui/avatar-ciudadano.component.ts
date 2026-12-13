import { Component, Input } from '@angular/core';

@Component({
  selector: 'pc-avatar-ciudadano',
  standalone: true,
  template: `
    <div
      [style.width.px]="tamano"
      [style.height.px]="tamano"
      [style.borderColor]="colorBorde"
      [style.background]="fondo"
      style="border-radius:50%; border:2.5px solid; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; position:relative; overflow:hidden;"
      [attr.aria-label]="alt"
    >
      <svg [attr.width]="tamano * 0.78" [attr.height]="tamano * 0.78" viewBox="0 0 64 64" fill="none">
        <!-- Hombros / busto -->
        <path
          d="M12 58C14 45 22 40 32 40C42 40 50 45 52 58"
          [attr.fill]="colorRopa"
        />
        <!-- Cabeza -->
        <circle cx="32" cy="24" r="12" [attr.fill]="colorPiel" />
        <!-- Cabello -->
        <path
          d="M20 22C20 14 25 10 32 10C39 10 44 14 44 22C42 17 37 15 32 15C27 15 22 17 20 22Z"
          [attr.fill]="colorCabello"
        />
        <!-- Ojos -->
        <circle cx="27.5" cy="23.5" r="1.6" fill="#0F172A" />
        <circle cx="36.5" cy="23.5" r="1.6" fill="#0F172A" />
        <!-- Expresión sutil según ánimo (0-10) -->
        <path
          [attr.d]="trazoBoca"
          stroke="#0F172A"
          stroke-width="2"
          stroke-linecap="round"
          fill="none"
        />
      </svg>
    </div>
  `,
})
export class AvatarCiudadanoComponent {
  @Input() rol: 'ciudadano' | 'servidor' = 'ciudadano';
  @Input() emocion = 5;
  @Input() tamano = 42;
  @Input() alt = 'Foto de perfil';

  get fondo(): string {
    return this.rol === 'servidor' ? '#DBEAFE' : '#F1F5F9';
  }

  get colorBorde(): string {
    if (this.rol === 'servidor') return '#0F3D5E';
    if (this.emocion <= 3) return '#15803D';
    if (this.emocion <= 6) return '#D97706';
    return '#B91C1C';
  }

  get colorRopa(): string {
    return this.rol === 'servidor' ? '#0F3D5E' : '#475569';
  }

  get colorPiel(): string {
    return this.rol === 'servidor' ? '#F3D2B3' : '#EBC39F';
  }

  get colorCabello(): string {
    return this.rol === 'servidor' ? '#1E293B' : '#334155';
  }

  get trazoBoca(): string {
    if (this.rol === 'servidor' || this.emocion <= 3) return 'M27 29Q32 33 37 29'; // sonrisa tranquila
    if (this.emocion <= 6) return 'M27 30L37 30'; // neutra/inquieta
    return 'M27 32Q32 28 37 32'; // frustrada
  }
}
