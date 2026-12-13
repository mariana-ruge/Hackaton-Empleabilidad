import { execSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const frontendDir = path.resolve(backendDir, '..', 'frontend');
const publicDir = path.resolve(backendDir, 'public');

function protegerJsDeCompiladorNode(dir) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      protegerJsDeCompiladorNode(ruta);
    } else if (entrada.name.endsWith('.js') || entrada.name.endsWith('.mjs')) {
      // Renombra *.js -> *.js.asset para que @vercel/nestjs no los transpile a CommonJS (require)
      fs.renameSync(ruta, `${ruta}.asset`);
    }
  }
}

if (process.env.VERCEL && fs.existsSync(path.join(frontendDir, 'package.json'))) {
  console.log('[build] Compilando frontend Angular para servirlo desde el mismo despliegue de Vercel...');
  execSync('npm install --no-audit --no-fund', { cwd: frontendDir, stdio: 'inherit' });
  execSync('npm run build', { cwd: frontendDir, stdio: 'inherit' });

  const browserDist = path.join(frontendDir, 'dist', 'practica-confianza-frontend', 'browser');
  const fallbackDist = path.join(frontendDir, 'dist', 'practica-confianza-frontend');
  const origen = fs.existsSync(browserDist) ? browserDist : fallbackDist;

  if (fs.existsSync(origen)) {
    fs.rmSync(publicDir, { recursive: true, force: true });
    fs.cpSync(origen, publicDir, { recursive: true });
    protegerJsDeCompiladorNode(publicDir);
    console.log(`[build] Frontend copiado y protegido en ${publicDir}`);
  }
}

execSync('npx tsc -p tsconfig.build.json', { cwd: backendDir, stdio: 'inherit' });
