import { BadRequestException, Body, Controller, Get, Inject, Optional, Post } from '@nestjs/common';
import { Canal, FichaCaso } from '../shared/domain/types';
import { DatosSinteticosStore } from '../shared/infrastructure/datos-sinteticos.store';
import { TOKENS } from '../practica/domain/ports';
import { ModeloHabilidadesAcompanamiento } from '../practica/infrastructure/llm/habilidades-acompanamiento.mlp';

interface ConfigurarCiudadanoDto {
  poblacion: string;
  situacion: string;
  canal: Canal;
  emocionInicial: number; // 1-10
  cicloVital: '18-28' | '29-59' | '60+';
}

const MENSAJES_SITUACION: Record<string, { motivo: FichaCaso['motivo']; apertura: string; solucion: string[] }> = {
  faltaban_documentos: {
    motivo: 'faltaban_documentos',
    apertura: 'Ya vine antes y nadie me explica con claridad qué documento exacto me falta para terminar mi trámite.',
    solucion: ['Indicar con seguridad el documento faltante', 'Explicar dónde obtenerlo en lenguaje claro', 'Confirmar comprensión antes de cerrar'],
  },
  remision_otra_entidad: {
    motivo: 'remision_otra_entidad',
    apertura: 'Llevo mucho tiempo esperando y me dicen que esto no corresponde aquí, pero nadie me dice exactamente a dónde ir.',
    solucion: ['Evitar respuestas secas', 'Entregar entidad exacta, canal, horarios y plazos legales', 'Confirmar que anotó los datos'],
  },
  persona_alterada: {
    motivo: 'informacion_incompleta',
    apertura: '¡Estoy cansado de que nadie me solucione ni me entienda! Voy a grabar toda esta atención con mi celular.',
    solucion: ['Escuchar sin interrumpir con tono bajo y pausado', 'No impedir la grabación (Art. 21 Ley 1801)', 'Dar solución clara con seguridad y control emocional'],
  },
  crisis_emocional: {
    motivo: 'atencion_diferencial',
    apertura: 'Disculpe... me siento muy agobiado, casi no puedo hablar de la ansiedad y necesito ayuda con este trámite urgente.',
    solucion: ['Ofrecer espacio privado y voz serena', 'Aplicar respiración consciente 4-4-6 sin invadir espacio', 'Acompañar paso a paso sin prisa'],
  },
  caida_sistema: {
    motivo: 'informacion_incompleta',
    apertura: '¿Otra vez se cayó el sistema? Solo tengo 20 minutos de permiso en el trabajo y necesito respuesta hoy.',
    solucion: ['Informar falla temporal con honestidad sin culpar a la entidad', 'Ofrecer esperar, reprogramar o respuesta por correo/WhatsApp', 'Notificar al líder del punto'],
  },
};

@Controller()
export class CasosAdminController {
  constructor(
    @Inject(DatosSinteticosStore) private readonly store: DatosSinteticosStore,
    @Optional()
    @Inject(TOKENS.MODELO_HABILIDADES)
    private readonly modeloHabilidades?: ModeloHabilidadesAcompanamiento,
  ) {}

  @Get('casos')
  listarCasos() {
    return this.store.casos;
  }

  /**
   * Genera y registra un ciudadano/caso personalizado a partir de población, situación, canal, emoción y ciclo vital.
   */
  @Post('casos/configurar')
  configurarCiudadano(@Body() body: ConfigurarCiudadanoDto) {
    if (!body?.poblacion || !body?.situacion) {
      throw new BadRequestException('Debes indicar población y situación del ciudadano.');
    }
    const base = MENSAJES_SITUACION[body.situacion] ?? MENSAJES_SITUACION.faltaban_documentos;
    const canal: Canal = body.canal ?? 'presencial';
    const emocion = Math.max(1, Math.min(10, Number(body.emocionInicial ?? 7)));
    const id = `custom-${Date.now()}`;

    const nuevoCaso: FichaCaso = {
      id,
      titulo: `Personalizado: ${body.poblacion} (${body.cicloVital ?? '29-59'}) — ${body.situacion.replace(/_/g, ' ')}`,
      canal,
      motivo: base.motivo,
      enfoque_diferencial: true,
      perfil: `Ciudadano/a (${body.poblacion}, ciclo vital ${body.cicloVital ?? '29-59'} años) en canal ${canal} con nivel inicial de frustración ${emocion}/10.`,
      emocion_inicial: emocion,
      mensaje_inicial: `Buenos días. Soy ${body.poblacion.toLowerCase()} y vengo por este trámite. ${base.apertura}`,
      necesidad_real: `Recibir atención segura, paciente y con enfoque diferencial para ${body.poblacion} ante ${body.situacion.replace(/_/g, ' ')}.`,
      hechos_ocultos: [
        'Necesita sentirse escuchado con seguridad y sin prisa',
        `Tiene una restricción de tiempo propia de su ciclo vital (${body.cicloVital ?? '29-59'} años)`,
      ],
      solucion_correcta: base.solucion,
      fuente: 'Manual V3 — Cap. III (Protocolos diferenciales y situaciones específicas)',
      fuente_wiki_id: 'wiki-personas-alteradas-v3',
      ejes: ['contener', 'solucionar', 'reaccionar'],
      max_turnos: 8,
      estado: 'aprobado',
    };

    this.store.casos.unshift(nuevoCaso);
    return nuevoCaso;
  }

  @Get('ia/estado')
  estadoModelosIA() {
    return {
      casosTotales: this.store.casos.length,
      modeloHabilidades: this.modeloHabilidades
        ? {
            version: this.modeloHabilidades.versionModelo,
            muestrasEntrenadas: this.modeloHabilidades.muestrasEntrenadas,
            lossFinal: this.modeloHabilidades.lossFinal,
          }
        : null,
    };
  }

  /**
   * Reentrena en caliente el modelo neuronal supervisado de habilidades con nuevas frases etiquetadas.
   */
  @Post('ia/reentrenar')
  reentrenarModelo(
    @Body() body: { texto: string; perfil: 'referente' | 'ansioso' | 'inseguro'; epocas?: number },
  ) {
    if (!this.modeloHabilidades) {
      throw new BadRequestException('El modelo de habilidades no está disponible.');
    }
    if (!body?.texto || body.texto.trim().length < 8) {
      throw new BadRequestException('Ingresa una frase de ejemplo de al menos 8 caracteres.');
    }
    return this.modeloHabilidades.reentrenar(
      [{ texto: body.texto, perfil: body.perfil ?? 'referente' }],
      Math.min(300, Math.max(20, Number(body.epocas ?? 120))),
    );
  }
}
