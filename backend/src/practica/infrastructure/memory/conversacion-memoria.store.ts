import { Conversacion } from '../../domain/entities/conversacion';
import { ConversacionStore } from '../../domain/ports/out';

/**
 * Conversaciones en memoria del proceso: nunca tocan disco ni base de datos.
 * Se borran al cerrar la práctica o, si nadie la cierra, a los 15 minutos.
 * Con varias réplicas en Kubernetes se usa afinidad de sesión (ver k8s/ingress.yaml).
 */
export class ConversacionMemoriaStore implements ConversacionStore {
  private readonly datos = new Map<string, Conversacion>();
  private readonly limpieza: NodeJS.Timeout;

  constructor(private readonly ttlMs = 15 * 60_000) {
    this.limpieza = setInterval(() => this.limpiarVencidas(), 60_000);
    this.limpieza.unref();
  }

  guardar(c: Conversacion) {
    this.datos.set(c.id, c);
  }

  obtener(id: string) {
    return this.datos.get(id);
  }

  borrar(id: string) {
    this.datos.delete(id);
  }

  limpiarVencidas(ahora = Date.now()) {
    for (const [id, c] of this.datos) if (ahora - c.inicio > this.ttlMs) this.datos.delete(id);
  }
}
