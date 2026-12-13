import { createHash } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';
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

export const MicroleccionMallaSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  titulo: z.string(),
  minutos: z.number().int().positive(),
  objetivo: z.string(),
  contenido: z.array(z.string()).min(1),
  actividad: z.string(),
  evidencia: z.string(),
});
export type MicroleccionMalla = z.infer<typeof MicroleccionMallaSchema>;

export const SesionSincronicaSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  dimension: DimensionSchema,
  titulo: z.string(),
  minutos: z.number().int().positive(),
  horario: z.string(),
  espacio: z.string(),
  modalidadDetalle: z.string(),
  accionTexto: z.string(),
  destacada: z.boolean().default(false),
  moduloRelacionadoId: z.string(),
  objetivo: z.string(),
});
export type SesionSincronica = z.infer<typeof SesionSincronicaSchema>;

export const ModuloMallaSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  numero: z.number().int().positive(),
  dimension: DimensionSchema,
  titulo: z.string(),
  tituloCorto: z.string(),
  formato: z.string(),
  minutos: z.number().int().positive(),
  insignia: z.string(),
  proposito: z.string(),
  microexperiencia: z.object({
    titulo: z.string(),
    descripcion: z.string(),
    evidencia: z.string(),
  }),
  evaluacionSugerida: z.string(),
  gamificacion: z.string(),
  duracionOrientativa: z.string(),
  fuente: z.string(),
  validacionRequerida: z.string(),
  microlecciones: z.array(MicroleccionMallaSchema).min(1),
  preguntas: z
    .array(z.object({ pregunta: z.string(), opciones: z.array(z.string()).min(2), correcta: z.number().int().min(0), explicacion: z.string() }))
    .min(3)
    .refine((ps) => ps.every((p) => p.correcta < p.opciones.length), 'Índice de respuesta correcta fuera de rango en malla'),
});
export type ModuloMalla = z.infer<typeof ModuloMallaSchema>;

export const MallaCurricularSchema = z.object({
  titulo: z.string(),
  proposito: z.string(),
  notaAlcance: z.string(),
  dimensiones: z.array(
    z.object({
      id: DimensionSchema,
      titulo: z.string(),
      subtitulo: z.string(),
      icono: z.string(),
      color: z.enum(['azul', 'rojo', 'verde']),
      enfoqueEvaluacion: z.string(),
    }),
  ),
  sesionesSincronicas: z.array(SesionSincronicaSchema).min(1),
  modulos: z.array(ModuloMallaSchema).min(1),
  sistemaGamificacion: z.array(z.object({ elemento: z.string(), regla: z.string(), aplicacion: z.string() })),
  referenciasOficiales: z.array(z.object({ nombre: z.string(), uso: z.string(), url: z.string() })),
});
export type MallaCurricular = z.infer<typeof MallaCurricularSchema>;

/** Plantilla para crear un ciudadano a medida en el simulador por voz. */
export const SituacionVozSchema = z.object({
  id: z.string(),
  motivo: z.enum(['faltaban_documentos', 'informacion_incompleta', 'remision_otra_entidad', 'atencion_diferencial']),
  apertura: z.string(),
  solucion: z.array(z.string()).min(1),
});
export type SituacionVoz = z.infer<typeof SituacionVozSchema>;

/** Portal oficial de una institución y las palabras (expresión regular) que la mencionan. */
export const InstitucionSchema = z.object({
  id: z.string(),
  entidad: z.string(),
  url: z.string().url(),
  patron: z.string(),
  banderas: z.string().default('i'),
});
export type Institucion = z.infer<typeof InstitucionSchema>;

/** Tipos de contenido que viven en la tabla contenido_item (tipo, id, orden, datos). */
const TIPOS = {
  reto: { archivo: 'retos.json', esquema: RetoSchema },
  capsula: { archivo: 'capsulas.json', esquema: CapsulaSchema },
  diagnostico: { archivo: 'diagnostico.json', esquema: PreguntaDiagnosticoSchema },
  recordacion: { archivo: 'recordacion.json', esquema: PreguntaRecordacionSchema },
  curso: { archivo: 'cursos.json', esquema: CursoSchema },
  situacion_voz: { archivo: 'situaciones-voz.json', esquema: SituacionVozSchema },
  institucion: { archivo: 'directorio-instituciones.json', esquema: InstitucionSchema },
} as const;
type TipoContenido = keyof typeof TIPOS;

const DDL_CONTENIDO = `
  CREATE TABLE IF NOT EXISTS contenido_item (
    tipo            TEXT NOT NULL,
    id              TEXT NOT NULL,
    orden           INT  NOT NULL DEFAULT 0,
    datos           JSONB NOT NULL,
    hash_archivo    TEXT,          -- huella del ítem en content/ la última vez que se sincronizó
    actualizado_el  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (tipo, id)
  );
  ALTER TABLE contenido_item ADD COLUMN IF NOT EXISTS hash_archivo TEXT;`;

/**
 * Contenido que escribe el rol de contenido (carpeta content/): casos, rúbrica, prompts, wiki,
 * recordación, retos, cápsulas, cursos, diagnóstico, plantillas de voz y directorio de instituciones.
 * Al arrancar se valida, se guarda en la base (caso, wiki_doc y contenido_item) y desde ahí se lee:
 * ver sincronizarConBase(). Los archivos solo sirven para sembrar y versionar el contenido.
 */
export class Contenido {
  readonly prompts: { ciudadano: string; evaluador: string; asistente: string; consejero: string };
  readonly rubrica: string;
  readonly rubricaVersion = 'rubrica-v1.0';
  readonly reglas: ReglasRecomendacion;
  preguntasRecordacion: PreguntaRecordacion[];
  diagnostico: PreguntaDiagnostico[];
  retos: Reto[];
  capsulas: Capsula[];
  cursos: Curso[];
  situacionesVoz: SituacionVoz[];
  directorio: Institucion[];
  /** De dónde salen los datos de arriba: 'archivos' hasta que se sincroniza, luego 'base'. */
  origen: 'archivos' | 'base' = 'archivos';
  readonly malla: MallaCurricular;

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
    this.malla = MallaCurricularSchema.parse(JSON.parse(leer('malla.json')));
    this.situacionesVoz = z.array(SituacionVozSchema).parse(JSON.parse(leer('situaciones-voz.json')));
    this.directorio = z.array(InstitucionSchema).parse(JSON.parse(leer('directorio-instituciones.json')));
    for (const i of this.directorio) new RegExp(i.patron, i.banderas); // falla temprano si el patrón es inválido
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

  /**
   * Guarda el contenido de los archivos en contenido_item y luego lo lee de la base, que queda como
   * fuente de lo que usa la app. Si la huella global de archivos (_meta/manifest) no cambió, omite
   * DDL y escrituras para evitar bloqueos y decenas de roundtrips en cada cold start de Vercel.
   */
  async sincronizarConBase(pool: Pool, huellaExtra = '') {
    const leerTexto = (archivo: string) => fs.readFileSync(path.join(this.dir, archivo), 'utf8');
    const hashGlobal = createHash('sha256');
    hashGlobal.update(huellaExtra);
    for (const [tipo, t] of Object.entries(TIPOS)) {
      hashGlobal.update(`${tipo}:${leerTexto(t.archivo)}\n`);
    }
    const firmaActual = hashGlobal.digest('hex');

    let yaSincronizado = false;
    try {
      const check = await pool.query<{ existe: boolean }>(
        `SELECT to_regclass('public.contenido_item') IS NOT NULL AS existe`,
      );
      if (check.rows[0]?.existe) {
        const meta = await pool.query<{ hash_archivo: string | null }>(
          `SELECT hash_archivo FROM contenido_item WHERE tipo = '_meta' AND id = 'manifest_v1'`,
        );
        yaSincronizado = meta.rows[0]?.hash_archivo === firmaActual;
      }
    } catch {
      yaSincronizado = false;
    }

    if (!yaSincronizado) {
      await pool.query(DDL_CONTENIDO);
      const leer = (archivo: string) => JSON.parse(leerTexto(archivo)) as Array<{ id: string }>;
      for (const [tipo, t] of Object.entries(TIPOS)) {
        const items = z.array(t.esquema).parse(leer(t.archivo)) as Array<{ id: string }>;
        for (const [orden, item] of items.entries()) {
          const json = JSON.stringify(item);
          const hash = createHash('sha256').update(`${orden}|${json}`).digest('hex');
          await pool.query(
            `INSERT INTO contenido_item (tipo, id, orden, datos, hash_archivo) VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (tipo, id) DO UPDATE SET orden = EXCLUDED.orden, datos = EXCLUDED.datos,
               hash_archivo = EXCLUDED.hash_archivo, actualizado_el = now()
             WHERE contenido_item.hash_archivo IS DISTINCT FROM EXCLUDED.hash_archivo`,
            [tipo, item.id, orden, json, hash],
          );
        }
      }
      await pool.query(
        `INSERT INTO contenido_item (tipo, id, orden, datos, hash_archivo)
         VALUES ('_meta', 'manifest_v1', 0, '{}'::jsonb, $1)
         ON CONFLICT (tipo, id) DO UPDATE SET hash_archivo = EXCLUDED.hash_archivo, actualizado_el = now()`,
        [firmaActual],
      );
    }

    const { rows } = await pool.query(
      `SELECT tipo, datos FROM contenido_item WHERE tipo <> '_meta' ORDER BY tipo, orden, id`,
    );
    const de = <T>(tipo: TipoContenido) => z.array(TIPOS[tipo].esquema).parse(rows.filter((r) => r.tipo === tipo).map((r) => r.datos)) as T[];
    this.retos = de<Reto>('reto');
    this.capsulas = de<Capsula>('capsula');
    this.diagnostico = de<PreguntaDiagnostico>('diagnostico');
    this.preguntasRecordacion = de<PreguntaRecordacion>('recordacion');
    this.cursos = de<Curso>('curso');
    this.situacionesVoz = de<SituacionVoz>('situacion_voz');
    this.directorio = de<Institucion>('institucion');
    this.origen = 'base';
    return { total: rows.length, omitioEscrituras: yaSincronizado };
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
