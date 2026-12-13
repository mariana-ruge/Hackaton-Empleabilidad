import { inject, Injectable, signal } from '@angular/core';
import { ApiService } from './api.service';
import { mensajeError } from './auth';
import { ResumenCuida } from './models';

/** Resumen del servidor compartido por la barra superior y las páginas (se recarga tras cada actividad). */
@Injectable({ providedIn: 'root' })
export class CuidaStore {
  private readonly api = inject(ApiService);
  readonly resumen = signal<ResumenCuida | null>(null);
  readonly error = signal('');
  readonly cargando = signal(false);

  cargar() {
    this.cargando.set(true);
    this.api.resumen().subscribe({
      next: (r) => {
        this.resumen.set(r);
        this.error.set('');
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.cargando.set(false);
      },
    });
  }

  limpiar() {
    this.resumen.set(null);
  }
}

/** Iniciales para el avatar (los alias son seudónimos; no usamos fotos). */
export function iniciales(alias: string | undefined | null): string {
  if (!alias) return '·';
  const partes = alias.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase() || '·';
}

/** Fecha corta: "10 Dic 2026". */
export function fechaCorta(iso: string | Date | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  return `${String(d.getDate()).padStart(2, '0')} ${meses[d.getMonth()]} ${d.getFullYear()}`;
}
