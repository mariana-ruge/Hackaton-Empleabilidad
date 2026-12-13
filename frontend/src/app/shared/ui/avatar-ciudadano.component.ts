import { Component, Input } from '@angular/core';

const NOMBRES_FEMENINOS = /\b(sofia|sofía|laura|marta|martha|carmen|maria|maría|ana|andrea|paula|camila|luisa|claudia|patricia|rosa|elena|diana|gloria|natalia|valeria|isabela|emprendedora|ciudadana|madre|gestante|adulta|doña|dona|señora|senora|mujer)\b/i;

@Component({
  selector: 'pc-avatar-ciudadano',
  standalone: true,
  template: `
    <div
      [style.width.px]="tamano"
      [style.height.px]="tamano"
      [style.borderColor]="colorBorde"
      [style.background]="fondo"
      style="border-radius:50%; border:2.5px solid; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; position:relative; overflow:hidden; padding:2px;"
    >
      <img
        [src]="rutaImagen"
        [alt]="alt"
        style="width:100%; height:100%; object-fit:contain; display:block;"
      />
    </div>
  `,
})
export class AvatarCiudadanoComponent {
  @Input() rol: 'ciudadano' | 'servidor' = 'ciudadano';
  @Input() emocion = 5;
  @Input() tamano = 42;
  @Input() alt = 'Foto de perfil';
  @Input() genero?: 'f' | 'm';

  get rutaImagen(): string {
    if (this.genero === 'f') return '/avatares/ciudadana.png';
    if (this.genero === 'm') return '/avatares/ciudadano.png';
    if (this.rol === 'servidor') return '/avatares/ciudadano.png';
    return NOMBRES_FEMENINOS.test(this.alt) ? '/avatares/ciudadana.png' : '/avatares/ciudadano.png';
  }

  get fondo(): string {
    return this.rol === 'servidor' ? 'var(--fondo-azul)' : 'var(--color-superficie-alt)';
  }

  get colorBorde(): string {
    if (this.rol === 'servidor') return 'var(--color-azul)';
    if (this.emocion <= 3) return 'var(--color-verde)';
    if (this.emocion <= 6) return 'var(--color-amarillo)';
    return 'var(--color-rojo-vivo)';
  }
}
