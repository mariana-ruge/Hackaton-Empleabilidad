import { normalizar } from '../../../shared/domain/tipos';

/** Listas de expresiones del modelo de servicio y la Guía de Lenguaje Claro (en minúsculas). */
export const LEXICO = {
  saludo: ['hola', 'buenos días', 'buenos dias', 'buenas tardes', 'buenas noches', 'buen día', 'buen dia', 'bienvenid'],
  presentacion: ['le habla', 'mi nombre es', 'le atiende', 'con gusto'],
  empatia: [
    'entiendo', 'comprendo', 'lamento', 'qué pena', 'que pena', 'tiene razón', 'tiene razon',
    'imagino', 'me preocupa', 'tranquil', 'preocupación', 'preocupacion',
  ],
  verificacion: [
    'radicado', 'número', 'numero', 'confirm', 'verific', 'revis', 'a nombre', 'me regala',
    'qué documento', 'que documento', 'hace cuánto', 'hace cuanto',
  ],
  pasos: [
    'primero', 'luego', 'después', 'despues', 'paso', 'le explico', 'vaya', 'tome', 'envíe', 'envie',
    'adjunt', 'pida', 'puede hacerlo', 'lo puede',
  ],
  confirmacion: [
    'quedó claro', 'quedo claro', 'alguna duda', 'entendió', 'entendio', 'me confirma', 'confirme',
    'le repito', 'repito', 'dónde anotar', 'donde anotar',
  ],
  preguntaAbierta: ['en qué le puedo', 'en que le puedo', 'cuénteme', 'cuenteme', 'qué necesita', 'que necesita', 'algo más', 'algo mas'],
  culpa: [
    'usted debió', 'usted debio', 'su culpa', 'no leyó', 'no leyo', 'usted no trajo', 'no es mi problema',
    'como todos', 'debió leer', 'debio leer',
  ],
  transferenciaSeca: [
    'aquí no es', 'aqui no es', 'llame a otra', 'busque en internet', 'no lo manejo', 'no sé', 'búsquelo',
    'busquelo', 'vuelva otro día', 'vuelva otro dia', 'debe esperar',
  ],
  apelativos: [
    'mamita', 'papito', 'mi amor', 'corazón', 'corazon', 'reina', 'abuelito', 'abuelita', 'gordita',
    'discapacitado', 'minusválido', 'minusvalido',
  ],
  jerga: [
    'subsanar', 'extemporáneo', 'extemporanea', 'extemporánea', 'extemporaneo', 'coadyuvar', 'inadmisión',
    'inadmision', 'competencia funcional', 'acto administrativo', 'silencio administrativo', 'allegar',
  ],
};

export function encontrar(texto: string, lista: readonly string[]): string[] {
  const t = normalizar(texto);
  return lista.filter((e) => t.includes(e));
}

export function contiene(texto: string, lista: readonly string[]): boolean {
  return encontrar(texto, lista).length > 0;
}

export function esPregunta(texto: string): boolean {
  const t = normalizar(texto);
  return (
    t.includes('?') ||
    contiene(t, LEXICO.preguntaAbierta) ||
    /(^|[.!¡¿]\s*)(qué|que|cuál|cual|cómo|como|cuándo|cuando|dónde|donde|tiene|me regala|conoce|necesita)\b/.test(t)
  );
}
