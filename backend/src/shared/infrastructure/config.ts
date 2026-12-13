import * as fs from 'fs';
import * as path from 'path';

function primeraRutaExistente(...rutas: string[]): string {
  return rutas.find((r) => fs.existsSync(r)) ?? rutas[0];
}

function resolverDatabaseUrl(): string {
  const dbUrl = process.env.DATABASE_URL;
  const pgUrl = process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL || process.env.POSTGRES_PRISMA_URL;
  if (dbUrl && !(process.env.VERCEL && /localhost|127\.0\.0\.1/.test(dbUrl))) return dbUrl;
  return pgUrl || dbUrl || 'postgresql://practica:practica_dev@localhost:5432/practica_confianza';
}

/** Configuración leída del entorno (ver .env.example). */
export const config = {
  puerto: Number(process.env.PORT ?? 3000),
  corsOrigen: process.env.CORS_ORIGIN ?? 'http://localhost:4200',
  databaseUrl: resolverDatabaseUrl(),
  ia: {
    proveedor: (process.env.IA_PROVEEDOR ?? 'demo') as 'demo' | 'claude' | 'gemini' | 'auto',
    anthropicApiKey: process.env.ANTHROPIC_API_KEY || undefined,
    modelo: process.env.CLAUDE_MODEL ?? 'claude-opus-5-5',
    geminiApiKey: process.env.GEMINI_API_KEY || undefined,
    geminiModelo: process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite',
  },
  umbralCertificacion: Number(process.env.UMBRAL_CERTIFICACION ?? 10),
  duracionPracticaSeg: 180,
  contenidoDir:
    process.env.CONTENT_DIR ??
    primeraRutaExistente(path.resolve(process.cwd(), '../content'), path.resolve(process.cwd(), 'content')),
  consultasDir:
    process.env.QUERIES_DIR ??
    primeraRutaExistente(path.resolve(process.cwd(), '../db/queries'), path.resolve(process.cwd(), 'db/queries')),
};
