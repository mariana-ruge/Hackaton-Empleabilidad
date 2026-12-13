import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  Canal,
  EvaluacionHibrida,
  FichaCaso,
  NivelTrayectoria,
  Rol,
  WikiDoc,
} from '../domain/types';

export interface EntidadRecord {
  id: string;
  nombre: string;
  tipo: string;
  umbralCertificacion: number;
  satisfaccionCiudadanaOficial: number;
}

export interface CuidadorRecord {
  id: string;
  nombreDemo: string;
  correo: string;
  rol: Rol;
  entidadId: string;
  cargo: string;
  nivelEmpleo: 'Contratista' | 'Profesional' | 'Asistencial/Auxiliar' | 'Técnico' | 'Asesor' | 'Directivo';
  trabajaEnServicio: boolean;
  cicloVital: '18-28' | '29-59' | '60+';
  canal: Canal;
  vinculacion: 'planta' | 'contrato';
  consentimiento: boolean;
  sesionesPrograma: number;
  certificacionesPrevias: number;
  certificadoEsteAnio: boolean;
  activoUltimoMes: boolean;
}

export interface PracticaRecord {
  id: string;
  cuidadorId: string;
  casoId: string;
  hacer: number;
  contener: number;
  solucionar: number;
  reaccionar: number;
  emocionInicial: number;
  emocionFinal: number;
  topeLenguajeClaro: boolean;
  rubricaVersion: string;
  promptVersion: string;
  fecha: string;
}

export interface PulsoRecord {
  id: string;
  cuidadorId: string;
  valor: number;
  momento: 'antes' | 'despues';
  fecha: string;
}

export interface RecordacionRecord {
  id: string;
  cuidadorId: string;
  pregunta: string;
  opciones: string[];
  opcionCorrecta: string;
  programadaPara: string;
  respondidaEl?: string;
  acerto?: boolean;
}

export interface EventoRecord {
  id: string;
  cuidadorId: string;
  tipo: 'sesion' | 'prueba' | 'practica' | 'pulso' | 'recordacion' | 'credencial';
  fecha: string;
  titulo: string;
  datos: Record<string, unknown>;
}

export function resolverRutaContent(...segmentos: string[]): string {
  const candidatos = [
    path.resolve(process.cwd(), 'content', ...segmentos),
    path.resolve(process.cwd(), '..', 'content', ...segmentos),
    path.resolve(__dirname, '..', '..', '..', '..', 'content', ...segmentos),
  ];
  const encontrado = candidatos.find((p) => fs.existsSync(p));
  if (!encontrado) {
    throw new Error(`Archivo de contenido no encontrado: ${segmentos.join('/')}`);
  }
  return encontrado;
}

@Injectable()
export class DatosSinteticosStore {
  readonly entidades: EntidadRecord[] = [];
  readonly cuidadores: CuidadorRecord[] = [];
  readonly casos: FichaCaso[] = [];
  readonly wikiDocs: WikiDoc[] = [];
  readonly practicas: PracticaRecord[] = [];
  readonly pulsos: PulsoRecord[] = [];
  readonly recordaciones: RecordacionRecord[] = [];
  readonly eventos: EventoRecord[] = [];
  readonly rubricaTexto: string;

  constructor() {
    this.casos = JSON.parse(fs.readFileSync(resolverRutaContent('casos', 'casos.json'), 'utf8'));
    this.wikiDocs = JSON.parse(
      fs.readFileSync(resolverRutaContent('wiki', 'entradas-aprobadas.json'), 'utf8'),
    );
    this.rubricaTexto = fs.readFileSync(resolverRutaContent('rubrica.md'), 'utf8');
    this.seed();
  }

  private seed(): void {
    this.entidades.push(
      {
        id: 'ent-red-cade',
        nombre: 'Secretaría General — Red CADE',
        tipo: 'Sector Gestión Pública',
        umbralCertificacion: 0.1,
        satisfaccionCiudadanaOficial: 94.2,
      },
      {
        id: 'ent-movilidad',
        nombre: 'Secretaría Distrital de Movilidad',
        tipo: 'Sector Movilidad',
        umbralCertificacion: 0.1,
        satisfaccionCiudadanaOficial: 81.4,
      },
      {
        id: 'ent-salud',
        nombre: 'Secretaría Distrital de Salud',
        tipo: 'Sector Salud',
        umbralCertificacion: 0.1,
        satisfaccionCiudadanaOficial: 86.7,
      },
    );

    this.cuidadores.push(
      {
        id: 'demo-servidor',
        nombreDemo: 'Camila Rojas (Servidora SuperCADE)',
        correo: 'camila.rojas@alcaldiabogota.gov.co',
        rol: 'cuidador',
        entidadId: 'ent-red-cade',
        cargo: 'Orientadora de Atención a la Ciudadanía',
        nivelEmpleo: 'Asistencial/Auxiliar',
        trabajaEnServicio: true,
        cicloVital: '29-59',
        canal: 'presencial',
        vinculacion: 'planta',
        consentimiento: true,
        sesionesPrograma: 2,
        certificacionesPrevias: 0,
        certificadoEsteAnio: false,
        activoUltimoMes: true,
      },
      {
        id: 'demo-lider',
        nombreDemo: 'Carlos Méndez (Enlace de Servicio)',
        correo: 'carlos.mendez@movilidadbogota.gov.co',
        rol: 'lider_entidad',
        entidadId: 'ent-movilidad',
        cargo: 'Enlace Distrital de Servicio',
        nivelEmpleo: 'Profesional',
        trabajaEnServicio: true,
        cicloVital: '29-59',
        canal: 'telefonico',
        vinculacion: 'planta',
        consentimiento: true,
        sesionesPrograma: 3,
        certificacionesPrevias: 1,
        certificadoEsteAnio: true,
        activoUltimoMes: true,
      },
      {
        id: 'demo-direccion',
        nombreDemo: 'Laura Gómez (Dirección de Calidad)',
        correo: 'laura.gomez@secretariageneral.gov.co',
        rol: 'direccion_calidad',
        entidadId: 'ent-red-cade',
        cargo: 'Profesional Dirección Distrital de Calidad',
        nivelEmpleo: 'Profesional',
        trabajaEnServicio: true,
        cicloVital: '29-59',
        canal: 'chat',
        vinculacion: 'planta',
        consentimiento: true,
        sesionesPrograma: 3,
        certificacionesPrevias: 2,
        certificadoEsteAnio: true,
        activoUltimoMes: true,
      },
    );

    const canales: Canal[] = ['presencial', 'telefonico', 'chat'];
    for (let i = 1; i <= 197; i++) {
      const entidad = this.entidades[i % 3];
      const id = `cuid-${String(i).padStart(3, '0')}`;
      const certEsteAnio = i % 5 === 0;
      const certPrevias = certEsteAnio && i % 10 === 0 ? 1 : 0;

      // Distribuciones calibradas con Caracterización Oficial 2025 (3.404 únicos):
      // 53% contratista, 81% ciclo vital 29-59, 65% trabaja en área de servicio, 42% Contratista / 29% Profesional / 14% Asistencial
      const mod100 = i % 100;
      const esContratista = mod100 < 53;
      const nivelEmpleo: CuidadorRecord['nivelEmpleo'] =
        mod100 < 42
          ? 'Contratista'
          : mod100 < 71
            ? 'Profesional'
            : mod100 < 85
              ? 'Asistencial/Auxiliar'
              : mod100 < 94
                ? 'Técnico'
                : mod100 < 98
                  ? 'Asesor'
                  : 'Directivo';
      const cicloVital: CuidadorRecord['cicloVital'] =
        mod100 < 81 ? '29-59' : mod100 < 95 ? '18-28' : '60+';
      const trabajaEnServicio = mod100 < 65;

      this.cuidadores.push({
        id,
        nombreDemo: `Servidor ${i}`,
        correo: `servidor.${i}@bogota.gov.co`,
        rol: 'cuidador',
        entidadId: entidad.id,
        cargo: nivelEmpleo === 'Asistencial/Auxiliar' ? 'Auxiliar de Atención' : `${nivelEmpleo} de Servicio`,
        nivelEmpleo,
        trabajaEnServicio,
        cicloVital,
        canal: canales[i % 3],
        vinculacion: esContratista ? 'contrato' : 'planta',
        consentimiento: true,
        sesionesPrograma: certEsteAnio ? 3 : i % 3,
        certificacionesPrevias: certPrevias,
        certificadoEsteAnio: certEsteAnio,
        activoUltimoMes: i % 10 < 7,
      });

      const baseContener = entidad.id === 'ent-movilidad' ? 2 : 3;
      const baseSolucionar = entidad.id === 'ent-salud' ? 2 : 3;
      this.practicas.push({
        id: `prac-seed-${i}`,
        cuidadorId: id,
        casoId: this.casos[i % this.casos.length].id,
        hacer: 3,
        contener: Math.min(4, baseContener + (i % 2)),
        solucionar: Math.min(4, baseSolucionar + (i % 2)),
        reaccionar: 2 + (i % 2),
        emocionInicial: 7,
        emocionFinal: 3,
        topeLenguajeClaro: i % 7 === 0,
        rubricaVersion: 'rubrica-v1.0',
        promptVersion: 'seed-v1',
        fecha: new Date(Date.now() - (i % 28) * 86400000).toISOString(),
      });

      if (i % 2 === 0) {
        this.pulsos.push(
          {
            id: `pul-a-${i}`,
            cuidadorId: id,
            valor: 3 + (i % 2),
            momento: 'antes',
            fecha: new Date(Date.now() - 45 * 86400000).toISOString(),
          },
          {
            id: `pul-d-${i}`,
            cuidadorId: id,
            valor: 4 + (i % 3 === 0 ? 1 : 0),
            momento: 'despues',
            fecha: new Date(Date.now() - 5 * 86400000).toISOString(),
          },
        );
      }

      if (i % 4 === 0) {
        this.recordaciones.push({
          id: `rec-${i}`,
          cuidadorId: id,
          pregunta:
            'Cuando llega una persona con discapacidad física acompañada, ¿a quién debes dirigirte?',
          opciones: [
            'Directamente a la persona con discapacidad',
            'Al acompañante para agilizar el trámite',
            'A la fila general de turnos',
          ],
          opcionCorrecta: 'Directamente a la persona con discapacidad',
          programadaPara: new Date(Date.now() - 10 * 86400000).toISOString(),
          respondidaEl: new Date(Date.now() - 8 * 86400000).toISOString(),
          acerto: i % 12 !== 0,
        });
      }
    }

    this.practicas.push(
      {
        id: 'prac-camila-1',
        cuidadorId: 'demo-servidor',
        casoId: 'tel-docs-faltantes-01',
        hacer: 3,
        contener: 2,
        solucionar: 3,
        reaccionar: 2,
        emocionInicial: 8,
        emocionFinal: 4,
        topeLenguajeClaro: false,
        rubricaVersion: 'rubrica-v1.0',
        promptVersion: 'seed-v1',
        fecha: new Date(Date.now() - 9 * 86400000).toISOString(),
      },
      {
        id: 'prac-camila-2',
        cuidadorId: 'demo-servidor',
        casoId: 'chat-info-incompleta-01',
        hacer: 4,
        contener: 2,
        solucionar: 3,
        reaccionar: 3,
        emocionInicial: 7,
        emocionFinal: 3,
        topeLenguajeClaro: false,
        rubricaVersion: 'rubrica-v1.0',
        promptVersion: 'seed-v1',
        fecha: new Date(Date.now() - 3 * 86400000).toISOString(),
      },
    );

    this.eventos.push(
      {
        id: 'ev-1',
        cuidadorId: 'demo-servidor',
        tipo: 'sesion',
        fecha: new Date(Date.now() - 35 * 86400000).toISOString(),
        titulo: 'Sesión 1/3: Miércoles de Servicio — Lenguaje Claro',
        datos: { duracionMin: 60 },
      },
      {
        id: 'ev-2',
        cuidadorId: 'demo-servidor',
        tipo: 'sesion',
        fecha: new Date(Date.now() - 18 * 86400000).toISOString(),
        titulo: 'Sesión 2/3: Enfoque Diferencial y Atención Prioritaria',
        datos: { duracionMin: 60 },
      },
      {
        id: 'ev-3',
        cuidadorId: 'demo-servidor',
        tipo: 'practica',
        fecha: new Date(Date.now() - 3 * 86400000).toISOString(),
        titulo: 'Práctica completada: Chat ciudadano con duda sobre radicado',
        datos: { promedio: 3.0, satisfaccionSimulada: 70 },
      },
    );

    this.recordaciones.push({
      id: 'rec-demo-pendiente',
      cuidadorId: 'demo-servidor',
      pregunta:
        'Según el Manual V3, ¿cuál es el trato correcto cuando llega una persona en silla de ruedas con acompañante?',
      opciones: [
        'Atenderla en turno prioritario, hablarle directamente y a su altura',
        'Pedirle al acompañante que haga la fila general y firme por ella',
        'Mover su silla de ruedas sin preguntar para despejar el pasillo',
      ],
      opcionCorrecta: 'Atenderla en turno prioritario, hablarle directamente y a su altura',
      programadaPara: new Date().toISOString(),
    });
  }

  resolverUsuario(demoUserHeader?: string): CuidadorRecord {
    const id = demoUserHeader || 'demo-servidor';
    return this.cuidadores.find((c) => c.id === id) ?? this.cuidadores[0];
  }

  obtenerNivelTrayectoria(cuidador: CuidadorRecord): NivelTrayectoria {
    if (cuidador.certificacionesPrevias >= 1 && cuidador.certificadoEsteAnio) return 'Mentor';
    if (cuidador.certificadoEsteAnio || cuidador.sesionesPrograma >= 3) return 'Certificado';
    return 'En formación';
  }

  registrarResultadoPractica(
    cuidadorId: string,
    caso: FichaCaso,
    emocionFinal: number,
    evaluacion: EvaluacionHibrida,
  ): PracticaRecord {
    const record: PracticaRecord = {
      id: `prac-${Date.now()}`,
      cuidadorId,
      casoId: caso.id,
      hacer: evaluacion.puntajes.hacer,
      contener: evaluacion.puntajes.contener,
      solucionar: evaluacion.puntajes.solucionar,
      reaccionar: evaluacion.puntajes.reaccionar,
      emocionInicial: caso.emocion_inicial,
      emocionFinal,
      topeLenguajeClaro: evaluacion.metricas_lenguaje_claro.tope_aplicado,
      rubricaVersion: evaluacion.rubrica_version,
      promptVersion: evaluacion.prompt_version,
      fecha: new Date().toISOString(),
    };
    this.practicas.push(record);
    this.eventos.push({
      id: `ev-${Date.now()}`,
      cuidadorId,
      tipo: 'practica',
      fecha: record.fecha,
      titulo: `Práctica completada: ${caso.titulo}`,
      datos: {
        puntajes: evaluacion.puntajes,
        satisfaccionSimulada: evaluacion.satisfaccion_simulada_final,
      },
    });
    return record;
  }
}
