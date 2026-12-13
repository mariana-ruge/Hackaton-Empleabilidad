import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';

/** Descarga el reporte ejecutivo (CSV, una fila por entidad; el líder solo recibe la suya). */
export function descargarReporte(api: ApiService, listo: () => void, fallo: (mensaje: string) => void) {
  api.reporteCsv().subscribe({
    next: (blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cuida-reporte-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      listo();
    },
    error: (e) => {
      fallo(mensajeError(e));
      listo();
    },
  });
}
