import { z } from 'zod';

export const EjeSchema = z.enum(['hacer', 'contener', 'solucionar', 'reaccionar']);
export type Eje = z.infer<typeof EjeSchema>;

export const CanalSchema = z.enum(['telefonico', 'presencial', 'chat']);
export type Canal = z.infer<typeof CanalSchema>;

export const RolSchema = z.enum(['cuidador', 'lider_entidad', 'direccion_calidad']);
export type Rol = z.infer<typeof RolSchema>;

export const NivelTrayectoriaSchema = z.enum(['En formación', 'Certificado', 'Mentor']);
export type NivelTrayectoria = z.infer<typeof NivelTrayectoriaSchema>;

export const FichaCasoSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  canal: CanalSchema,
  motivo: z.enum([
    'faltaban_documentos',
    'informacion_incompleta',
    'remision_otra_entidad',
    'atencion_diferencial',
  ]),
  enfoque_diferencial: z.boolean().default(false),
  perfil: z.string(),
  emocion_inicial: z.number().int().min(0).max(10),
  mensaje_inicial: z.string(),
  necesidad_real: z.string(),
  hechos_ocultos: z.array(z.string()),
  solucion_correcta: z.array(z.string()),
  fuente: z.string(),
  fuente_wiki_id: z.string(),
  ejes: z.array(EjeSchema).min(1),
  max_turnos: z.number().int().min(3).max(12).default(8),
  estado: z.enum(['borrador', 'aprobado']).default('aprobado'),
});
export type FichaCaso = z.infer<typeof FichaCasoSchema>;

export const MetricasVozSchema = z.object({
  rmsPromedio: z.number().min(0).max(1),        // Intensidad media normalizada (0-1)
  picosVolumen: z.number().int().min(0),        // Cantidad de picos altos de volumen
  variabilidadTonoHz: z.number().min(0).max(300), // Dispersión de frecuencia fundamental (Hz)
  palabrasPorMinuto: z.number().min(0).max(350),  // Ritmo del habla (meta servicio: 110-150 ppm)
  duracionSegundos: z.number().min(0.5).max(180),
  relacionSilencio: z.number().min(0).max(1),   // Proporción de pausas (0-1)
});
export type MetricasVoz = z.infer<typeof MetricasVozSchema>;

export const TonoVozSchema = z.enum([
  'empatico_sereno',
  'apresurado_ansioso',
  'monotono_distante',
  'tenso_elevado',
]);
export type TonoVoz = z.infer<typeof TonoVozSchema>;

export const EvaluacionTonoVozSchema = z.object({
  tonoDetectado: TonoVozSchema,
  etiqueta: z.string(),
  confianza: z.number().min(0).max(1),
  puntajeProsodia: z.number().int().min(0).max(4),
  distribucionTonos: z.record(TonoVozSchema, z.number()),
  recomendacionVoz: z.string(),
  impactoEmocionCiudadano: z.number().int().min(-1).max(2),
  capasActivas: z.number().int(),
  tiempoInferenciaMs: z.number(),
});
export type EvaluacionTonoVoz = z.infer<typeof EvaluacionTonoVozSchema>;

export const TurnoSchema = z.object({
  rol: z.enum(['ciudadano', 'servidor']),
  mensaje: z.string(),
  emocion: z.number().int().min(0).max(10).optional(),
  tonoVoz: EvaluacionTonoVozSchema.optional(),
  timestamp: z.string(),
});
export type Turno = z.infer<typeof TurnoSchema>;

export const RespuestaCiudadanoSchema = z.object({
  mensaje: z.string().min(1).max(450),
  emocion: z.number().int().min(0).max(10),
  hechos_revelados: z.array(z.string()).default([]),
  termino: z.boolean(),
  motivo_cierre: z.enum(['resuelto', 'perdio_paciencia', 'tiempo_agotado']).optional(),
});
export type RespuestaCiudadano = z.infer<typeof RespuestaCiudadanoSchema>;

export const MetricasLenguajeClaroSchema = z.object({
  promedio_palabras_por_frase: z.number(),
  alertas_jerga: z.array(z.string()),
  alertas_apelativos: z.array(z.string()),
  tiene_cierre_resumen: z.boolean(),
  tope_aplicado: z.boolean(),
  razones_tope: z.array(z.string()),
});
export type MetricasLenguajeClaro = z.infer<typeof MetricasLenguajeClaroSchema>;

export const PuntajesSchema = z.object({
  hacer: z.number().int().min(0).max(4),
  contener: z.number().int().min(0).max(4),
  solucionar: z.number().int().min(0).max(4),
  reaccionar: z.number().int().min(0).max(4),
});
export type Puntajes = z.infer<typeof PuntajesSchema>;

export const EvaluacionHibridaSchema = z.object({
  puntajes: PuntajesSchema,
  evidencias: z.array(
    z.object({
      eje: EjeSchema,
      cita: z.string(),
      justificacion: z.string(),
    }),
  ),
  metricas_lenguaje_claro: MetricasLenguajeClaroSchema,
  satisfaccion_simulada_final: z.number().min(0).max(100),
  feedback: z.object({
    fortaleza: z.string(),
    mejora: z.string(),
    frase_alternativa: z.string(),
    microtarea: z.string(),
    fuente_wiki_id: z.string(),
    fuente_texto: z.string(),
  }),
  rubrica_version: z.string(),
  prompt_version: z.string(),
});
export type EvaluacionHibrida = z.infer<typeof EvaluacionHibridaSchema>;

export const WikiDocSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  contenido: z.string(),
  fuente: z.string(),
  etiquetas: z.array(z.string()).default([]),
  estado: z.enum(['borrador', 'aprobado']).default('aprobado'),
  revisado_el: z.string(),
});
export type WikiDoc = z.infer<typeof WikiDocSchema>;

export const RespuestaAsistenteSchema = z.object({
  respuesta: z.string(),
  fuentes: z.array(
    z.object({
      doc_id: z.string(),
      titulo: z.string(),
      fuente: z.string(),
    }),
  ),
  sin_cobertura: z.boolean(),
});
export type RespuestaAsistente = z.infer<typeof RespuestaAsistenteSchema>;

export const PulsoInputSchema = z.object({
  cuidador_id: z.string(),
  valor: z.number().int().min(1).max(5),
  momento: z.enum(['antes', 'despues']),
  fortalezas: z.array(z.string()).optional(),
  debilidades: z.array(z.string()).optional(),
  comentario: z.string().max(400).optional(),
});

export const RecordacionInputSchema = z.object({
  cuidador_id: z.string(),
  recordacion_id: z.string(),
  respuesta_seleccionada: z.string(),
});
