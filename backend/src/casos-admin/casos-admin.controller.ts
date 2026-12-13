import { BadRequestException, Body, Controller, Get, Inject, Optional, Post } from '@nestjs/common';
import { Canal, FichaCaso } from '../shared/domain/types';
import { Contenido } from '../shared/infrastructure/contenido/contenido';
import { CONTENIDO } from '../shared/infrastructure/contenido/contenido.module';
import { VozRepositorio } from '../simulador-voz/voz.repositorio';
import { TOKENS } from '../practica/domain/ports';
import { ModeloHabilidadesAcompanamiento } from '../practica/infrastructure/llm/habilidades-acompanamiento.mlp';

interface ConfigurarCiudadanoDto {
  poblacion: string;
  situacion: string;
  canal: Canal;
  emocionInicial: number; // 1-10
  cicloVital: '18-28' | '29-59' | '60+';
}


@Controller()
export class CasosAdminController {
  constructor(
    @Inject(VozRepositorio) private readonly repo: VozRepositorio,
    @Inject(CONTENIDO) private readonly contenido: Contenido,
    @Optional()
    @Inject(TOKENS.MODELO_HABILIDADES)
    private readonly modeloHabilidades?: ModeloHabilidadesAcompanamiento,
  ) {}

  @Get('casos')
  listarCasos() {
    return this.repo.casos();
  }

  /**
   * Genera y registra un ciudadano/caso personalizado a partir de población, situación, canal, emoción y ciclo vital.
   */
  @Post('casos/configurar')
  async configurarCiudadano(@Body() body: ConfigurarCiudadanoDto) {
    if (!body?.poblacion || !body?.situacion) {
      throw new BadRequestException('Debes indicar población y situación del ciudadano.');
    }
    // Plantillas de situación: tabla contenido_item (tipo 'situacion_voz').
    const plantillas = this.contenido.situacionesVoz;
    const base = plantillas.find((p) => p.id === body.situacion) ?? plantillas.find((p) => p.id === 'faltaban_documentos') ?? plantillas[0];
    if (!base) throw new BadRequestException('No hay plantillas de situación cargadas.');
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

    return this.repo.agregarCaso(nuevoCaso);
  }

  @Get('ia/estado')
  async estadoModelosIA() {
    return {
      casosTotales: (await this.repo.casos()).length,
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
