import { Injectable } from '@nestjs/common';
import { SesionActiva, SesionRepositoryPort } from '../../domain/ports';

@Injectable()
export class SesionMemoryRepository implements SesionRepositoryPort {
  private readonly sesiones = new Map<string, SesionActiva>();

  guardar(sesion: SesionActiva): void {
    this.sesiones.set(sesion.id, sesion);
  }

  obtener(id: string): SesionActiva | undefined {
    this.limpiarExpiradas();
    return this.sesiones.get(id);
  }

  eliminar(id: string): boolean {
    return this.sesiones.delete(id);
  }

  limpiarExpiradas(): void {
    const ahora = Date.now();
    for (const [id, sesion] of this.sesiones.entries()) {
      if (sesion.expiraEl <= ahora) {
        this.sesiones.delete(id);
      }
    }
  }
}
