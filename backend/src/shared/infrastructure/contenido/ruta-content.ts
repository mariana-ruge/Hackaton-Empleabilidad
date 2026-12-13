import * as fs from 'fs';
import * as path from 'path';

/** Ruta absoluta de un archivo de content/ (CONTENT_DIR, o la carpeta content junto al backend). */
export function resolverRutaContent(...segmentos: string[]): string {
  const candidatos = [
    ...(process.env.CONTENT_DIR ? [path.resolve(process.env.CONTENT_DIR, ...segmentos)] : []),
    path.resolve(process.cwd(), 'content', ...segmentos),
    path.resolve(process.cwd(), '..', 'content', ...segmentos),
    path.resolve(__dirname, '..', '..', '..', '..', 'content', ...segmentos),
  ];
  const encontrado = candidatos.find((p) => fs.existsSync(p));
  if (!encontrado) {
    throw new Error(`Archivo de contenido no encontrado: ${segmentos.join('/')}`);
  }
  return encontrado;
}
