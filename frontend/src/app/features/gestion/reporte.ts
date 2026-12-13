import { ApiService } from '../../core/api.service';
import { mensajeError } from '../../core/auth';

/** Descarga el reporte ejecutivo en Excel (.xlsx, una fila por entidad; el líder solo recibe la suya). */
export function descargarReporte(api: ApiService, listo: () => void, fallo: (mensaje: string) => void) {
  api.reporteExcel().subscribe({
    next: (blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reporte-ejecutivo-cuida-${new Date().toISOString().slice(0, 10)}.xlsx`;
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
