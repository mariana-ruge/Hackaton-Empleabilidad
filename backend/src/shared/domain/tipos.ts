import { z } from 'zod';

export const EJES = ['hacer', 'contener', 'solucionar', 'reaccionar'] as const;
export const EjeSchema = z.enum(EJES);
export type Eje = z.infer<typeof EjeSchema>;
export type Puntajes = Record<Eje, number>;

export const NOMBRE_EJE: Record<Eje, string> = {
  hacer: 'Hacer',
  contener: 'Contener',
  solucionar: 'Solucionar',
  reaccionar: 'Reaccionar',
};

export const PUNTAJE_MAXIMO = 4;

export const CanalSchema = z.enum(['telefonico', 'presencial', 'chat']);
export type Canal = z.infer<typeof CanalSchema>;

export const RolSchema = z.enum(['cuidador', 'lider_entidad', 'direccion_calidad']);
export type Rol = z.infer<typeof RolSchema>;

/** Usuario autenticado (en la demo, por el header x-demo-user; en producción, por Entra ID). */
export interface Usuario {
  id: number;
  alias: string;
  rol: Rol;
  entidadId: number;
  canal: Canal;
  consentimiento: boolean;
}

export function acotar(valor: number, min = 0, max = PUNTAJE_MAXIMO): number {
  if (!Number.isFinite(valor)) return min;
  return Math.max(min, Math.min(max, Math.round(valor)));
}

export function acotarPuntajes(p: Partial<Puntajes>): Puntajes {
  return {
    hacer: acotar(p.hacer ?? 0),
    contener: acotar(p.contener ?? 0),
    solucionar: acotar(p.solucionar ?? 0),
    reaccionar: acotar(p.reaccionar ?? 0),
  };
}

export function totalPuntajes(p: Puntajes): number {
  return EJES.reduce((acc, eje) => acc + p[eje], 0);
}

/** Eje con menor puntaje; en empate gana el orden del modelo de servicio. */
export function ejeMasBajo(p: Puntajes): Eje {
  return EJES.reduce((min, eje) => (p[eje] < p[min] ? eje : min), EJES[0] as Eje);
}

export function ejeMasAlto(p: Puntajes): Eje {
  return EJES.reduce((max, eje) => (p[eje] > p[max] ? eje : max), EJES[0] as Eje);
}

export function normalizar(texto: string): string {
  return texto.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function contarPalabras(texto: string): number {
  return texto.split(/\s+/).filter(Boolean).length;
}

export function limitarPalabras(texto: string, max: number): string {
  const palabras = texto.split(/\s+/).filter(Boolean);
  return palabras.length <= max ? texto.trim() : palabras.slice(0, max).join(' ') + '…';
}
