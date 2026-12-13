import 'reflect-metadata';
import './shared/infrastructure/cargar-env';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { config } from './shared/infrastructure/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: config.corsOrigen.split(','), allowedHeaders: ['content-type', 'x-demo-user'] });
  app.enableShutdownHooks();
  await app.listen(config.puerto);
  new Logger('API').log(`Práctica Confianza escuchando en http://localhost:${config.puerto}`);
}

bootstrap();
