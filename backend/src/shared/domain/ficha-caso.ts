import { z } from 'zod';
import { CanalSchema, EjeSchema } from './tipos';

/**
 * Pistas para el modo demo (sin IA): palabras clave que el simulador determinista usa para
 * saber cuándo revelar un hecho oculto o cuándo se cubrió un paso de la solución.
 * No se envían nunca a Claude.
 */
export const PistasDemoSchema = z.object({
  hechos: z.array(z.object({ claves: z.array(z.string()), dice: z.string() })).default([]),
  solucion: z.array(z.array(z.string())).default([]),
  cambio_animo: z
    .object({ en_turno: z.number().int().min(1), sube: z.number().int().min(1).max(5), dice: z.string() })
    .optional(),
});

/** Ficha del caso (sección 5.1 del plan). La escribe el equipo de contenido, no la IA. */
export const FichaCasoSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'El id solo admite minúsculas, números y guiones'),
  titulo: z.string().min(5),
  canal: CanalSchema,
  motivo: z.enum(['faltaban_documentos', 'informacion_incompleta', 'remision_otra_entidad', 'atencion_diferencial']),
  enfoque_diferencial: z.boolean().default(false),
  perfil: z.string().min(5),
  emocion_inicial: z.number().int().min(0).max(10),
  mensaje_inicial: z.string().min(3),
  necesidad_real: z.string().min(5),
  hechos_ocultos: z.array(z.string()),
  solucion_correcta: z.array(z.string()).min(1),
  fuente: z.string().min(3),
  fuente_wiki_id: z.string(),
  ejes: z.array(EjeSchema).min(1),
  max_turnos: z.number().int().min(3).max(12).default(8),
  dificultad: z.enum(['baja', 'media', 'alta']).default('media'),
  pistas_demo: PistasDemoSchema.optional(),
});
export type FichaCaso = z.infer<typeof FichaCasoSchema>;

/** Transcripciones de la prueba "respuesta buena vs mala": solo los turnos del servidor. */
export const TranscripcionPruebaSchema = z.object({
  buena: z.array(z.string().min(1)).min(1),
  mala: z.array(z.string().min(1)).min(1),
});
export type TranscripcionPrueba = z.infer<typeof TranscripcionPruebaSchema>;

/** Lo que el cuidador puede ver del caso (sin hechos ocultos ni solución). */
export function vistaPublicaCaso(f: FichaCaso) {
  return {
    id: f.id,
    titulo: f.titulo,
    canal: f.canal,
    perfil: f.perfil,
    enfoque_diferencial: f.enfoque_diferencial,
    ejes: f.ejes,
    fuente: f.fuente,
  };
}

/** Lo que se le envía a la IA: la ficha sin las pistas del modo demo. */
export function fichaParaIA(f: FichaCaso): Omit<FichaCaso, 'pistas_demo'> {
  const { pistas_demo: _omitida, ...resto } = f;
  return resto;
}
