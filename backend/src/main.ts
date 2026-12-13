import 'reflect-metadata';
import './shared/infrastructure/cargar-env';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as express from 'express';
import type { NextFunction, Request, Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from './app.module';
import { config } from './shared/infrastructure/config';

function resolverFrontendDir(): string | null {
  const candidatos = [
    path.join(__dirname, '../public'),
    path.resolve(process.cwd(), 'public'),
    path.resolve(process.cwd(), '../frontend/dist/practica-confianza-frontend/browser'),
  ];
  for (const dir of candidatos) {
    if (fs.existsSync(path.join(dir, 'index.html'))) return dir;
  }
  return null;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: config.corsOrigen.split(','), allowedHeaders: ['content-type', 'x-demo-user'] });
  app.enableShutdownHooks();

  const frontendDir = resolverFrontendDir();
  const expressApp = app.getHttpAdapter().getInstance();

  // Compatibilidad con /api/* (proxy en desarrollo y mismo dominio en producción/Vercel)
  expressApp.use((req: Request & { esApi?: boolean }, _res: Response, next: NextFunction) => {
    if (req.url === '/api' || req.url.startsWith('/api/')) {
      req.esApi = true;
      req.url = req.url.slice(4) || '/';
    }
    next();
  });

  if (frontendDir) {
    // Sirve bundles ES Module intactos (*.js.asset) sin transpilación CommonJS de Vercel
    expressApp.use((req: Request, res: Response, next: NextFunction) => {
      if ((req.method === 'GET' || req.method === 'HEAD') && (req.path.endsWith('.js') || req.path.endsWith('.mjs'))) {
        const seguro = path.normalize(req.path).replace(/^(\.\.(\/|\\|$))+/, '');
        const assetPath = path.join(frontendDir, `${seguro}.asset`);
        if (assetPath.startsWith(frontendDir) && fs.existsSync(assetPath)) {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          const stream = fs.createReadStream(assetPath);
          stream.on('error', () => res.destroy());
          stream.pipe(res);
          return;
        }
      }
      next();
    });
    expressApp.use(express.static(frontendDir, { index: false }));
    expressApp.use((req: Request & { esApi?: boolean }, res: Response, next: NextFunction) => {
      if (!req.esApi && (req.method === 'GET' || req.method === 'HEAD')) {
        if (/\.(?:png|jpe?g|webp|svg|ico|css|m?js|map|woff2?)$/i.test(req.path)) {
          res.status(404).end();
          return;
        }
        if (!req.path.startsWith('/salud') && (req.headers.accept ?? '').includes('text/html')) {
          res.sendFile(path.join(frontendDir, 'index.html'));
          return;
        }
      }
      next();
    });
  }

  await app.listen(config.puerto);
  new Logger('API').log(`Práctica Confianza escuchando en http://localhost:${config.puerto}`);
}

bootstrap();
