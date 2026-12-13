import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { NestFactory } from '@nestjs/core';

function cargarEnvLocal(): void {
  const rutas = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '..', '.env'),
  ];
  for (const ruta of rutas) {
    if (!fs.existsSync(ruta)) continue;
    const lineas = fs.readFileSync(ruta, 'utf8').split(/\r?\n/);
    for (const linea of lineas) {
      const limpia = linea.trim();
      if (!limpia || limpia.startsWith('#')) continue;
      const idx = limpia.indexOf('=');
      if (idx === -1) continue;
      const clave = limpia.slice(0, idx).trim();
      const valor = limpia.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      if (clave && !process.env[clave]) {
        process.env[clave] = valor;
      }
    }
    break;
  }
}

cargarEnvLocal();

import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: process.env.CORS_ORIGIN ?? '*' });
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`API Práctica Confianza escuchando en http://localhost:${port}`);
}

bootstrap();
