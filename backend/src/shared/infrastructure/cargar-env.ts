import * as fs from 'fs';
import * as path from 'path';

/**
 * Carga un .env local (backend/ o raíz del repo) cuando se corre sin Docker.
 * En desarrollo local prevalece sobre variables globales heredadas del sistema (ej. un DATABASE_URL viejo de Windows).
 */
const sobreescribirLocal = !process.env.VERCEL && process.env.NODE_ENV !== 'test';

for (const ruta of [path.resolve(process.cwd(), '.env'), path.resolve(process.cwd(), '..', '.env')]) {
  if (!fs.existsSync(ruta)) continue;
  for (const linea of fs.readFileSync(ruta, 'utf8').split(/\r?\n/)) {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith('#')) continue;
    const idx = limpia.indexOf('=');
    if (idx === -1) continue;
    const clave = limpia.slice(0, idx).trim();
    const valor = limpia.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (clave && (sobreescribirLocal || !process.env[clave])) process.env[clave] = valor;
  }
  break;
}
