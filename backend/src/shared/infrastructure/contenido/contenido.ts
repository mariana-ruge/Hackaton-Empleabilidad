import * as fs from 'fs';
import * as path from 'path';
import { z } from 'zod';
import { FichaCaso, FichaCasoSchema, TranscripcionPrueba, TranscripcionPruebaSchema } from '../../domain/ficha-caso';
import { ReglasRecomendacion } from '../../domain/reglas';

export const WikiEntradaSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  contenido: z.string(),
  fuente: z.string(),
  etiquetas: z.array(z.string()).default([]),
  estado: z.enum(['borrador', 'aprobado']).default('aprobado'),
  revisado_el: z.string().optional(),
});
export type WikiEntrada = z.infer<typeof WikiEntradaSchema>;

export const PreguntaRecordacionSchema = z.object({
  id: z.string(),
  tema: z.string(),
  pregunta: z.string(),
  opciones: z.array(z.string()).min(2),
  opcionCorrecta: z.string(),
  fuente: z.string(),
});
export type PreguntaRecordacion = z.infer<typeof PreguntaRecordacionSchema>;

export const DimensionSchema = z.enum(['tecnicas', 'socioemocionales', 'estrategicas']);

export const PreguntaDiagnosticoSchema = z.object({
  id: z.string(),
  dimension: DimensionSchema,
  caso: z.string(),
  pregunta: z.string(),
  opciones: z.array(z.object({ texto: z.string(), puntos: z.number().int().min(0).max(2) })).min(2),
});
export type PreguntaDiagnostico = z.infer<typeof PreguntaDiagnosticoSchema>;

export const RetoSchema = z.object({
  id: z.string(),
  categoria: z.string(),
  nivel: z.string(),
  minutos: z.number().int().positive(),
  pregunta: z.string(),
  opciones: z.array(z.string()).min(2),
  correcta: z.number().int().min(0),
  explicacion: z.string(),
  fuente: z.string(),
});
export type Reto = z.infer<typeof RetoSchema>;

export const CapsulaSchema = z.object({
  id: z.string(),
  tipo: z.string(),
  titulo: z.string(),
  minutos: z.number().int().positive(),
  dimension: DimensionSchema,
  puntos: z.array(z.string()).min(1),
  fuente: z.string(),
  casoId: z.string().optional(),
});
export type Capsula = z.infer<typeof CapsulaSchema>;

export const CursoSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  nombre: z.string(),
  grupo: z.string(),
  color: z.string(),
  minutos: z.number().int().positive(),
  descripcion: z.string(),
  leccion: z.array(z.string()).min(1),
  fuente: z.string(),
  preguntas: z
    .array(z.object({ pregunta: z.string(), opciones: z.array(z.string()).min(2), correcta: z.number().int().min(0), explicacion: z.string() }))
    .min(3)
    .refine((ps) => ps.every((p) => p.correcta < p.opciones.length), 'Índice de respuesta correcta fuera de rango'),
});
export type Curso = z.infer<typeof CursoSchema>;

/**
 * Lee la carpeta content/ (lo que escribe el rol de contenido): casos, rúbrica, prompts,
 * wiki, recordación y reglas. Valida todo al cargar para fallar temprano.
 */
export class Contenido {
  readonly prompts: { ciudadano: string; evaluador: string; asistente: string; consejero: string };
  readonly rubrica: string;
  readonly rubricaVersion = 'rubrica-v1.0';
  readonly reglas: ReglasRecomendacion;
  readonly preguntasRecordacion: PreguntaRecordacion[];
  readonly diagnostico: PreguntaDiagnostico[];
  readonly retos: Reto[];
  readonly capsulas: Capsula[];
  readonly cursos: Curso[];

  constructor(readonly dir: string) {
    const leer = (...p: string[]) => fs.readFileSync(path.join(dir, ...p), 'utf8');
    this.prompts = {
      ciudadano: leer('prompts', 'ciudadano.md'),
      evaluador: leer('prompts', 'evaluador.md'),
      asistente: leer('prompts', 'asistente.md'),
      consejero: leer('prompts', 'consejero.md'),
    };
    this.rubrica = leer('rubrica.md');
    this.reglas = JSON.parse(leer('reglas-recomendacion.json'));
    this.preguntasRecordacion = z.array(PreguntaRecordacionSchema).parse(JSON.parse(leer('recordacion.json')));
    this.diagnostico = z.array(PreguntaDiagnosticoSchema).parse(JSON.parse(leer('diagnostico.json')));
    this.retos = z.array(RetoSchema).parse(JSON.parse(leer('retos.json')));
    this.capsulas = z.array(CapsulaSchema).parse(JSON.parse(leer('capsulas.json')));
    this.cursos = z.array(CursoSchema).parse(JSON.parse(leer('cursos.json')));
    for (const r of this.retos) {
      if (r.correcta >= r.opciones.length) throw new Error(`Reto ${r.id}: "correcta" fuera de rango.`);
    }
  }

  /**
   * Una ficha por archivo. Los archivos con una lista (casos.json) son del simulador por voz,
   * que los carga por su cuenta: aquí se omiten porque estos casos exigen transcripciones
   * buena/mala aprobadas (content/casos/transcripciones) antes de entrar al simulador puntuado.
   */
  casos(): FichaCaso[] {
    const carpeta = path.join(this.dir, 'casos');
    return fs
      .readdirSync(carpeta)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => ({ f, crudo: JSON.parse(fs.readFileSync(path.join(carpeta, f), 'utf8')) as unknown }))
      .filter(({ crudo }) => !Array.isArray(crudo))
      .map(({ f, crudo }) => {
        const resultado = FichaCasoSchema.safeParse(crudo);
        if (!resultado.success) {
          throw new Error(`Ficha inválida en content/casos/${f}: ${resultado.error.message}`);
        }
        return resultado.data;
      });
  }

  transcripcion(casoId: string): TranscripcionPrueba | null {
    const archivo = path.join(this.dir, 'casos', 'transcripciones', `${casoId}.json`);
    if (!fs.existsSync(archivo)) return null;
    return TranscripcionPruebaSchema.parse(JSON.parse(fs.readFileSync(archivo, 'utf8')));
  }

  wiki(): WikiEntrada[] {
    const carpeta = path.join(this.dir, 'wiki');
    return fs
      .readdirSync(carpeta)
      .filter((f) => f.endsWith('.json'))
      .flatMap((f) => z.array(WikiEntradaSchema).parse(JSON.parse(fs.readFileSync(path.join(carpeta, f), 'utf8'))));
  }
}
