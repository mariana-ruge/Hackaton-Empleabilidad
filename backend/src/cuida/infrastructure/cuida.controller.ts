import { Body, Controller, Get, Header, Inject, Param, ParseIntPipe, Post, Query, StreamableFile } from '@nestjs/common';
import { z } from 'zod';
import { Usuario } from '../../shared/domain/tipos';
import { Roles, UsuarioActual } from '../../shared/infrastructure/auth/auth';
import { validar } from '../../shared/infrastructure/http/validar';
import { CentroDistrital, GestionEntidad } from '../application/gestion.usecases';
import { MallaAprendizaje } from '../application/malla.usecases';
import { Capsulas, Cursos, Diagnostico, ResumenServidor, RetosDiarios } from '../application/servidor.usecases';

const DiagnosticoSchema = z.object({ respuestas: z.record(z.string(), z.number().int().min(0).max(10)) });
const RetoSchema = z.object({ retoId: z.string().min(1), opcion: z.number().int().min(0) });
const AsignacionSchema = z.object({
  cuidadorIds: z.array(z.number().int().positive()).min(1).max(500),
  tipo: z.enum(['caso', 'capsula']),
  refId: z.string().min(1),
});
const CursoRespuestaSchema = z.object({ respuestas: z.array(z.number().int().min(0).max(10).nullable()).min(1).max(30) });
const InscripcionSesionSchema = z.object({ cancelar: z.boolean().optional() }).optional();
const entero = (v?: string) => (v && /^\d+$/.test(v) ? Number(v) : null);

/** CUIDA · experiencia del servidor público: resumen, diagnóstico, retos diarios, cápsulas, cursos y malla curricular. */
@Controller()
export class CuidaController {
  constructor(
    @Inject(ResumenServidor) private readonly resumen: ResumenServidor,
    @Inject(Diagnostico) private readonly diagnostico: Diagnostico,
    @Inject(RetosDiarios) private readonly retos: RetosDiarios,
    @Inject(Capsulas) private readonly capsulas: Capsulas,
    @Inject(Cursos) private readonly cursos: Cursos,
    @Inject(MallaAprendizaje) private readonly malla: MallaAprendizaje,
    @Inject(CentroDistrital) private readonly distrital: CentroDistrital,
  ) {}

  /** Cifras del programa Cuidadores de la Confianza (asistencia y certificación), calculadas en la base. */
  @Get('cuida/programa')
  programa() {
    return this.distrital.programa();
  }

  /** Todo lo que necesitan Inicio, Perfil, Ruta, Logros y Progreso del usuario actual. */
  @Get('cuida/resumen')
  miResumen(@UsuarioActual() u: Usuario) {
    return this.resumen.ejecutar(u, u.id);
  }

  /** Resumen de un servidor para su líder (misma entidad y con consentimiento) o la Dirección. */
  @Get('cuida/servidores/:id/resumen')
  resumenDe(@UsuarioActual() u: Usuario, @Param('id', ParseIntPipe) id: number) {
    return this.resumen.ejecutar(u, id);
  }

  @Get('cuida/diagnostico')
  preguntas() {
    return this.diagnostico.preguntas();
  }

  @Post('cuida/diagnostico')
  responderDiagnostico(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    return this.diagnostico.responder(u, validar(DiagnosticoSchema, body).respuestas);
  }

  @Get('cuida/retos/hoy')
  retoHoy(@UsuarioActual() u: Usuario) {
    return this.retos.hoy(u);
  }

  @Post('cuida/retos/responder')
  responderReto(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    const { retoId, opcion } = validar(RetoSchema, body);
    return this.retos.responder(u, retoId, opcion);
  }

  @Get('cuida/capsulas')
  listarCapsulas(@UsuarioActual() u: Usuario) {
    return this.capsulas.listar(u);
  }

  @Post('cuida/capsulas/:id/completar')
  completarCapsula(@UsuarioActual() u: Usuario, @Param('id') id: string) {
    return this.capsulas.completar(u, id);
  }

  @Get('cuida/cursos')
  listarCursos(@UsuarioActual() u: Usuario) {
    return this.cursos.listar(u);
  }

  @Get('cuida/cursos/:id')
  verCurso(@UsuarioActual() u: Usuario, @Param('id') id: string) {
    return this.cursos.detalle(u, id);
  }

  @Post('cuida/cursos/:id/responder')
  responderCurso(@UsuarioActual() u: Usuario, @Param('id') id: string, @Body() body: unknown) {
    return this.cursos.responder(u, id, validar(CursoRespuestaSchema, body).respuestas);
  }

  /** Etapa 2 · Ruta de aprendizaje por modalidad y dimensión + Malla Curricular completa. */
  @Get('cuida/malla')
  verMalla(@UsuarioActual() u: Usuario) {
    return this.malla.obtener(u);
  }

  @Get('cuida/malla/modulos/:id')
  verModuloMalla(@UsuarioActual() u: Usuario, @Param('id') id: string) {
    return this.malla.detalleModulo(u, id);
  }

  @Post('cuida/malla/sesiones/:id/inscribir')
  inscribirSesion(@UsuarioActual() u: Usuario, @Param('id') id: string, @Body() body?: unknown) {
    const parsed = InscripcionSesionSchema.safeParse(body);
    return this.malla.inscribirSesion(u, id, parsed.success ? !!parsed.data?.cancelar : false);
  }

  @Post('cuida/malla/modulos/:id/microlecciones/:unidadId')
  completarMicroleccion(@UsuarioActual() u: Usuario, @Param('id') id: string, @Param('unidadId') unidadId: string) {
    return this.malla.completarMicroleccion(u, id, unidadId);
  }

  @Post('cuida/malla/modulos/:id/evaluar')
  evaluarModuloMalla(@UsuarioActual() u: Usuario, @Param('id') id: string, @Body() body: unknown) {
    return this.malla.evaluarModulo(u, id, validar(CursoRespuestaSchema, body).respuestas);
  }
}

/** CUIDA Gestión: panel de la entidad y centro de inteligencia distrital. */
@Controller('gestion')
@Roles('lider_entidad', 'direccion_calidad')
export class GestionController {
  constructor(
    @Inject(GestionEntidad) private readonly entidad: GestionEntidad,
    @Inject(CentroDistrital) private readonly distrital: CentroDistrital,
  ) {}

  @Get('entidad')
  resumen(@UsuarioActual() u: Usuario, @Query('entidad') entidad?: string, @Query('canal') canal?: string) {
    return this.entidad.resumen(u, entero(entidad), canal || null);
  }

  @Get('servidores')
  servidores(@UsuarioActual() u: Usuario, @Query('entidad') entidad?: string) {
    return this.entidad.servidores(u, entero(entidad));
  }

  @Get('catalogo')
  catalogo() {
    return this.entidad.catalogo();
  }

  @Post('asignaciones')
  asignar(@UsuarioActual() u: Usuario, @Body() body: unknown) {
    const { cuidadorIds, tipo, refId } = validar(AsignacionSchema, body);
    return this.entidad.asignar(u, cuidadorIds, tipo, refId);
  }

  @Get('asignaciones')
  seguimiento(@UsuarioActual() u: Usuario, @Query('entidad') entidad?: string) {
    return this.entidad.seguimiento(u, entero(entidad));
  }

  @Get('distrital')
  @Roles('direccion_calidad')
  centroDistrital(@UsuarioActual() u: Usuario) {
    return this.distrital.resumen(u);
  }

  /** Reporte ejecutivo en Excel: es el que descarga la app. */
  @Get('reporte.xlsx')
  async reporteXlsx(@UsuarioActual() u: Usuario) {
    const fecha = new Date().toISOString().slice(0, 10);
    return new StreamableFile(await this.distrital.reporteXlsx(u), {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="reporte-ejecutivo-cuida-${fecha}.xlsx"`,
    });
  }

  @Get('reporte.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="reporte-ejecutivo-cuida.csv"')
  reporte(@UsuarioActual() u: Usuario) {
    return this.distrital.reporteCsv(u);
  }
}
