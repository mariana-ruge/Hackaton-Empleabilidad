import ExcelJS from 'exceljs';
import { DatosInvalidos, SinPermiso } from '../../shared/domain/errores';
import { Usuario } from '../../shared/domain/tipos';
import { Contenido } from '../../shared/infrastructure/contenido/contenido';
import {
  Capacidades,
  capacidadesDePuntajes,
  combinar,
  Dimension,
  DIMENSIONES,
  dimensionMasBaja,
  estadoEntidad,
  NOMBRE_DIMENSION,
  nivelCapacidad,
  promedioGlobal,
} from '../domain/capacidades';
import { FilaServidor, PgCuidaRepositorio, ProgramaReal } from '../infrastructure/pg-cuida.repositorio';

/** Por debajo de este % una dimensión es brecha. */
export const UMBRAL_BRECHA = 70;
/** Por debajo de este % una dimensión es brecha crítica. */
export const UMBRAL_BRECHA_CRITICA = 60;

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const prom = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);

export function capacidadesFila(f: FilaServidor): Capacidades | null {
  return combinar(f.diagnostico, f.promedios ? capacidadesDePuntajes(f.promedios) : null);
}

function promedioDimensiones(caps: Capacidades[]): Record<Dimension, number | null> {
  const r = {} as Record<Dimension, number | null>;
  for (const d of DIMENSIONES) r[d] = prom(caps.map((c) => c[d]));
  return r;
}

/** Resumen agregado de un grupo de servidores; con menos de `k` personas no se publica el avance. */
export function agregar(filas: FilaServidor[], k: number) {
  const caps = filas.map(capacidadesFila).filter((c): c is Capacidades => !!c);
  const total = filas.length;
  const certificados = filas.filter((f) => f.certificado).length;
  const dims = promedioDimensiones(caps);
  return {
    total,
    participantes: filas.filter((f) => f.practicas90 > 0).length,
    certificados,
    porcentajeCertificacion: pct(certificados, total),
    participacionMes: pct(filas.filter((f) => f.practicasMes > 0).length, total),
    avance: total >= k ? prom(caps.map(promedioGlobal)) : null,
    dimensiones: total >= k ? dims : { tecnicas: null, socioemocionales: null, estrategicas: null },
    suprimido: total < k,
  };
}

export class GestionEntidad {
  constructor(
    private readonly repo: PgCuidaRepositorio,
    private readonly contenido: Contenido,
  ) {}

  private get k() {
    return this.contenido.reglas.umbralKAnonimidad;
  }

  /** El líder solo ve su entidad; la Dirección de Calidad elige cualquiera. */
  private entidadDe(u: Usuario, pedida?: number | null) {
    if (u.rol === 'cuidador') throw new SinPermiso();
    return u.rol === 'lider_entidad' ? u.entidadId : (pedida ?? u.entidadId);
  }

  async resumen(u: Usuario, entidadPedida?: number | null, canal?: string | null) {
    const entidadId = this.entidadDe(u, entidadPedida);
    const [entidades, todas] = await Promise.all([this.repo.entidades(), this.repo.filasServidores(entidadId)]);
    const filas = canal ? todas.filter((f) => f.canal === canal) : todas;
    const ag = agregar(filas, this.k);
    const brechas = DIMENSIONES.map((d) => ({ dimension: d, nombre: NOMBRE_DIMENSION[d], valor: ag.dimensiones[d] }));
    const canales = [...new Set(todas.map((f) => f.canal))].sort();
    return {
      entidad: entidades.find((e) => e.id === entidadId) ?? null,
      entidades: u.rol === 'direccion_calidad' ? entidades : [],
      canal: canal ?? null,
      canales,
      kpis: {
        totalServidores: ag.total,
        participantes: ag.participantes,
        certificados: ag.certificados,
        porcentajeCertificacion: ag.porcentajeCertificacion,
        participacionMes: ag.participacionMes,
        brechasCriticas: brechas.filter((b) => b.valor != null && b.valor < UMBRAL_BRECHA_CRITICA).length,
      },
      avancePorCanal: canales.map((c) => {
        const a = agregar(todas.filter((f) => f.canal === c), this.k);
        return { canal: c, servidores: a.total, avance: a.avance, suprimido: a.suprimido };
      }),
      brechasPorDimension: brechas.map((b) => ({ ...b, prioridad: b.valor != null && b.valor < UMBRAL_BRECHA_CRITICA })),
      suprimido: ag.suprimido,
      nota: `Agregados con al menos ${this.k} servidores. El avance combina diagnóstico y prácticas recientes.`,
    };
  }

  /** Lista individual: solo servidores que aceptaron el consentimiento, con seudónimo y puntajes (nunca conversaciones). */
  async servidores(u: Usuario, entidadPedida?: number | null) {
    const entidadId = this.entidadDe(u, entidadPedida);
    const filas = (await this.repo.filasServidores(entidadId)).filter((f) => f.consentimiento);
    return filas.map((f) => {
      const caps = capacidadesFila(f);
      const avance = caps ? promedioGlobal(caps) : null;
      const baja = caps ? dimensionMasBaja(caps) : null;
      return {
        id: f.id,
        alias: f.alias,
        cargo: f.cargo,
        canal: f.canal,
        avance,
        nivel: avance != null ? nivelCapacidad(avance) : null,
        capacidades: caps,
        brechaPrincipal: baja && caps![baja] < UMBRAL_BRECHA ? { dimension: baja, nombre: NOMBRE_DIMENSION[baja], valor: caps![baja] } : null,
        practicasMes: f.practicasMes,
        certificado: f.certificado,
        asignacionesPendientes: f.pendientes,
      };
    });
  }

  /** Catálogo de retos que se pueden asignar: casos del simulador y cápsulas. */
  catalogo() {
    return {
      casos: this.contenido.casos().map((c) => ({ id: c.id, titulo: c.titulo, canal: c.canal })),
      capsulas: this.contenido.capsulas.map((c) => ({ id: c.id, titulo: c.titulo, tipo: c.tipo, dimension: c.dimension })),
    };
  }

  async asignar(u: Usuario, cuidadorIds: number[], tipo: 'caso' | 'capsula', refId: string) {
    if (u.rol === 'cuidador') throw new SinPermiso();
    const cat = this.catalogo();
    const item = tipo === 'caso' ? cat.casos.find((c) => c.id === refId) : cat.capsulas.find((c) => c.id === refId);
    if (!item) throw new DatosInvalidos('El reto elegido no existe.');
    const ids = [...new Set(cuidadorIds)];
    const entidades = await this.repo.entidadesDe(ids);
    const validos = ids.filter((id) => entidades.has(id) && (u.rol === 'direccion_calidad' || entidades.get(id) === u.entidadId));
    if (!validos.length) throw new DatosInvalidos('Ningún servidor válido: solo puedes asignar a servidores de tu entidad que aceptaron el consentimiento.');
    await this.repo.crearAsignaciones(validos, u.id, tipo, refId, item.titulo);
    return { asignadas: validos.length, omitidas: ids.length - validos.length, titulo: item.titulo };
  }

  async seguimiento(u: Usuario, entidadPedida?: number | null) {
    const entidadId = this.entidadDe(u, entidadPedida);
    const lista = await this.repo.asignaciones({ entidadId });
    return {
      total: lista.length,
      cumplidas: lista.filter((a) => a.cumplida).length,
      asignaciones: lista,
    };
  }
}

export class CentroDistrital {
  constructor(
    private readonly repo: PgCuidaRepositorio,
    private readonly contenido: Contenido,
    private readonly umbralCertificacion: number,
  ) {}

  async resumen(u: Usuario, ahora = new Date()) {
    if (u.rol !== 'direccion_calidad') throw new SinPermiso('Solo la Dirección de Calidad ve el tablero distrital.');
    const k = this.contenido.reglas.umbralKAnonimidad;
    const [entidades, filas, certMes, pulso, trimestres] = await Promise.all([
      this.repo.entidades(),
      this.repo.filasServidores(null),
      this.repo.certificadosPorMes(3),
      this.repo.pulsoPromedio(null),
      this.repo.puntajesPorTrimestre(null),
    ]);
    const total = agregar(filas, k);
    const porEntidad = entidades.map((e) => {
      const a = agregar(filas.filter((f) => f.entidadId === e.id), k);
      const baja = a.suprimido ? null : (DIMENSIONES.filter((d) => a.dimensiones[d] != null).sort((x, y) => a.dimensiones[x]! - a.dimensiones[y]!)[0] ?? null);
      return {
        entidadId: e.id,
        nombre: e.nombre,
        vinculados: a.total,
        participantes: a.participantes,
        certificados: a.certificados,
        porcentajeCertificacion: a.porcentajeCertificacion,
        avance: a.avance,
        dimensiones: a.dimensiones,
        dimensionMasBaja: baja ? { dimension: baja, nombre: NOMBRE_DIMENSION[baja], valor: a.dimensiones[baja] } : null,
        estado: estadoEntidad(a.porcentajeCertificacion, this.umbralCertificacion),
      };
    });
    const ranking = [...porEntidad].sort((a, b) => b.porcentajeCertificacion - a.porcentajeCertificacion).map((e, i) => ({ puesto: i + 1, ...e }));

    // Certificados por mes: los 3 meses más recientes, con variación frente al mes anterior.
    const meses = [0, 1, 2, 3].map((atras) => {
      const d = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth() - atras, 1));
      return { clave: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`, etiqueta: `${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}` };
    });
    const cantidad = (entidadId: number, mes: string) => certMes.find((c) => c.entidadId === entidadId && c.mes === mes)?.cantidad ?? 0;
    const certificadosPorMes = meses.slice(0, 3).map((m, i) => {
      const previo = meses[i + 1].clave;
      const filasMes = entidades
        .map((e) => {
          const actual = cantidad(e.id, m.clave);
          const antes = cantidad(e.id, previo);
          return { entidadId: e.id, nombre: e.nombre, certificados: actual, variacion: antes ? Math.round(((actual - antes) / antes) * 100) : null };
        })
        .sort((a, b) => b.certificados - a.certificados);
      return { mes: m.clave, etiqueta: m.etiqueta, entidades: filasMes, maximo: Math.max(1, ...filasMes.map((f) => f.certificados)) };
    });

    const globalDe = (p: typeof trimestres.actual) => (p ? promedioGlobal(capacidadesDePuntajes(p)) : null);
    const gActual = globalDe(trimestres.actual);
    const gAnterior = globalDe(trimestres.anterior);

    return {
      kpis: {
        entidadesParticipantes: porEntidad.filter((e) => e.vinculados > 0).length,
        servidoresVinculados: total.total,
        servidoresCertificados: total.certificados,
        porcentajeCertificacion: total.porcentajeCertificacion,
        satisfaccion: pulso.n >= k && pulso.promedio != null ? Math.round(pulso.promedio * 10) / 10 : null,
        evolucionCapacidades: gActual != null && gAnterior ? Math.round(((gActual - gAnterior) / gAnterior) * 1000) / 10 : null,
      },
      ranking,
      alertas: porEntidad
        .filter((e) => e.estado === 'Acompañamiento')
        .map((e) => ({
          entidadId: e.entidadId,
          nombre: e.nombre,
          porcentajeCertificacion: e.porcentajeCertificacion,
          mensaje: `Requiere acompañamiento${e.dimensionMasBaja ? ` en ${e.dimensionMasBaja.nombre.toLowerCase()}` : ''} y uso del Simulador IA.`,
        })),
      brechasDistritales: DIMENSIONES.map((d) => ({ dimension: d, nombre: NOMBRE_DIMENSION[d], valor: total.dimensiones[d] }))
        .filter((b) => b.valor != null)
        .sort((a, b) => a.valor! - b.valor!),
      certificadosPorMes,
      umbralCertificacion: this.umbralCertificacion,
      nota: 'Población sintética calibrada con los totales reales del programa (Power BI). Agregados con k-anonimidad ≥ 5.',
    };
  }

  /** Una fila por entidad (el líder solo recibe la suya). Base del CSV y del Excel. */
  private async filasReporte(u: Usuario) {
    if (u.rol === 'cuidador') throw new SinPermiso();
    const k = this.contenido.reglas.umbralKAnonimidad;
    const [entidades, filas] = await Promise.all([this.repo.entidades(), this.repo.filasServidores(u.rol === 'lider_entidad' ? u.entidadId : null)]);
    const visibles = u.rol === 'lider_entidad' ? entidades.filter((e) => e.id === u.entidadId) : entidades;
    return visibles.map((e) => {
      const a = agregar(filas.filter((f) => f.entidadId === e.id), k);
      return { entidad: e.nombre, ...a, estado: estadoEntidad(a.porcentajeCertificacion, this.umbralCertificacion) };
    });
  }

  /**
   * Reporte ejecutivo en Excel (.xlsx): abre en columnas en cualquier Excel, sin depender del separador
   * de listas del computador (un CSV con comas sale en una sola columna en Excel en español).
   */
  /** Cifras del programa para cualquier usuario: solo agregados, sin personas. */
  programa() {
    return this.repo.programaReal();
  }

  async reporteXlsx(u: Usuario): Promise<Buffer> {
    const [filas, programa] = await Promise.all([this.filasReporte(u), this.repo.programaReal()]);
    const libro = new ExcelJS.Workbook();
    libro.creator = 'SAVIA · Práctica Confianza';
    libro.created = new Date();
    agregarProgramaReal(libro, programa);
    const hoja = libro.addWorksheet('Seguimiento SAVIA (demo)', { views: [{ state: 'frozen', ySplit: 4 }] });

    const columnas = [
      { titulo: 'Entidad', ancho: 42 },
      { titulo: 'Servidores', ancho: 12, formato: '0' },
      { titulo: 'Participantes (90 días)', ancho: 14, formato: '0' },
      { titulo: 'Certificados', ancho: 13, formato: '0' },
      { titulo: '% certificación', ancho: 14, formato: '0.0"%"' },
      { titulo: 'Avance general', ancho: 13, formato: '0"%"' },
      { titulo: 'Capacidades técnicas', ancho: 14, formato: '0"%"' },
      { titulo: 'Capacidades socioemocionales', ancho: 17, formato: '0"%"' },
      { titulo: 'Capacidades estratégicas', ancho: 15, formato: '0"%"' },
      { titulo: 'Estado', ancho: 14 },
    ];
    const ultima = String.fromCharCode(64 + columnas.length);

    hoja.mergeCells(`A1:${ultima}1`);
    hoja.getCell('A1').value = 'Seguimiento en SAVIA · datos de demostración';
    hoja.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF12345A' } };
    hoja.mergeCells(`A2:${ultima}2`);
    hoja.getCell('A2').value = `Generado el ${new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' })} · Meta de certificación: ${this.umbralCertificacion} % · Datos sintéticos, agregados con k-anonimidad ≥ ${this.contenido.reglas.umbralKAnonimidad} ("—" = grupo muy pequeño para mostrar).`;
    hoja.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF555555' } };

    const encabezado = hoja.getRow(4);
    columnas.forEach((c, i) => {
      const celda = encabezado.getCell(i + 1);
      celda.value = c.titulo;
      celda.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF12345A' } };
      celda.alignment = { vertical: 'middle', horizontal: i === 0 ? 'left' : 'center', wrapText: true };
      hoja.getColumn(i + 1).width = c.ancho;
    });
    encabezado.height = 32;

    filas.forEach((f, n) => {
      const valores = [f.entidad, f.total, f.participantes, f.certificados, f.porcentajeCertificacion, f.avance, f.dimensiones.tecnicas, f.dimensiones.socioemocionales, f.dimensiones.estrategicas, f.estado];
      const fila = hoja.getRow(5 + n);
      valores.forEach((v, i) => {
        const celda = fila.getCell(i + 1);
        celda.value = v ?? '—';
        if (columnas[i].formato && typeof v === 'number') celda.numFmt = columnas[i].formato!;
        celda.alignment = { horizontal: i === 0 ? 'left' : 'center' };
        celda.border = { bottom: { style: 'thin', color: { argb: 'FFD9DEE5' } } };
        if (n % 2 === 1) celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F6FA' } };
      });
      const estado = fila.getCell(columnas.length);
      estado.font = { bold: true, color: { argb: f.estado === 'Óptimo' ? 'FF1B7F3B' : 'FFB42318' } };
    });
    hoja.autoFilter = { from: 'A4', to: `${ultima}${4 + filas.length}` };

    return Buffer.from(await libro.xlsx.writeBuffer());
  }

  /** Reporte ejecutivo en CSV (una fila por entidad). Se mantiene para integraciones; la app descarga el .xlsx. */
  async reporteCsv(u: Usuario) {
    const filasR = await this.filasReporte(u);
    const encabezado = ['entidad', 'servidores', 'participantes_90d', 'certificados', 'porcentaje_certificacion', 'avance', 'tecnicas', 'socioemocionales', 'estrategicas', 'estado'];
    const campo = (v: unknown) => (v == null ? '' : `"${String(v).replace(/"/g, '""')}"`);
    const lineas = filasR.map((a) =>
      [a.entidad, a.total, a.participantes, a.certificados, a.porcentajeCertificacion, a.avance, a.dimensiones.tecnicas, a.dimensiones.socioemocionales, a.dimensiones.estrategicas, a.estado]
        .map(campo)
        .join(','),
    );
    return '﻿' + [encabezado.join(','), ...lineas].join('\r\n') + '\r\n';
  }
}

const AZUL = 'FF12345A';
const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Pone una fila de encabezados con fondo azul y letra blanca. */
function encabezados(hoja: ExcelJS.Worksheet, fila: number, titulos: string[], desdeColumna = 1) {
  titulos.forEach((t, i) => {
    const celda = hoja.getRow(fila).getCell(desdeColumna + i);
    celda.value = t;
    celda.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } };
    celda.alignment = { vertical: 'middle', horizontal: i === 0 ? 'left' : 'center', wrapText: true };
  });
  hoja.getRow(fila).height = 30;
}

/** Hojas con las cifras del programa (las mismas que muestra el Centro distrital), leídas de la base. */
function agregarProgramaReal(libro: ExcelJS.Workbook, p: ProgramaReal) {
  const hoja = libro.addWorksheet('Programa real');
  hoja.columns = [{ width: 38 }, { width: 16 }, { width: 4 }, { width: 70 }, { width: 18 }];

  hoja.mergeCells('A1:E1');
  hoja.getCell('A1').value = `Programa · Cuidadores de la Confianza ${p.anio}`;
  hoja.getCell('A1').font = { bold: true, size: 14, color: { argb: AZUL } };
  hoja.mergeCells('A2:E2');
  hoja.getCell('A2').value = 'Calculado sobre la base de SAVIA (población sintética calibrada con el tablero Power BI de la Secretaría General). Solo agregados, sin nombres ni documentos.';
  hoja.getCell('A2').font = { italic: true, size: 10, color: { argb: 'FF555555' } };

  encabezados(hoja, 4, ['Indicador', 'Valor']);
  const indicadores: [string, number][] = [
    ['Servidores entrenados', p.servidoresEntrenados],
    ['Sesiones de formación', p.sesiones],
    ['Listos para certificarse', p.listosParaCertificarse],
    ['Entidades con servidores listos', p.listosPorEntidad.length],
  ];
  indicadores.forEach(([t, v], i) => {
    const fila = hoja.getRow(5 + i);
    fila.getCell(1).value = t;
    fila.getCell(2).value = v;
    fila.getCell(2).numFmt = '#,##0';
    fila.getCell(2).alignment = { horizontal: 'center' };
  });

  // Asistencia por mes
  const porMes = new Map<string, number>();
  for (const [fecha, n] of p.registrosPorDia) porMes.set(fecha.slice(0, 7), (porMes.get(fecha.slice(0, 7)) ?? 0) + n);
  encabezados(hoja, 11, ['Asistencia por mes', 'Registros']);
  let fila = 12;
  for (const [mes, n] of porMes) {
    hoja.getCell(`A${fila}`).value = `${NOMBRES_MES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`;
    hoja.getCell(`B${fila}`).value = n;
    hoja.getCell(`B${fila}`).numFmt = '#,##0';
    hoja.getCell(`B${fila}`).alignment = { horizontal: 'center' };
    fila++;
  }
  hoja.getCell(`A${fila}`).value = 'Total';
  hoja.getCell(`A${fila}`).font = { bold: true };
  hoja.getCell(`B${fila}`).value = { formula: `SUM(B12:B${fila - 1})`, result: [...porMes.values()].reduce((a, b) => a + b, 0) };
  hoja.getCell(`B${fila}`).numFmt = '#,##0';
  hoja.getCell(`B${fila}`).font = { bold: true };
  hoja.getCell(`B${fila}`).alignment = { horizontal: 'center' };

  // Listos para certificarse por entidad (columnas D y E)
  encabezados(hoja, 4, ['Entidad', 'Listos para certificarse'], 4);
  const entidades = [...p.listosPorEntidad].sort((a, b) => b[1] - a[1]);
  entidades.forEach(([nombre, n], i) => {
    const f = hoja.getRow(5 + i);
    f.getCell(4).value = `${i + 1}. ${nombre}`;
    f.getCell(5).value = n;
    f.getCell(5).alignment = { horizontal: 'center' };
    if (i % 2 === 1) [4, 5].forEach((c) => (f.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F6FA' } }));
  });
  const nota = hoja.getCell(`D${6 + entidades.length}`);
  nota.value = 'Servidores con 3 o más sesiones en el año (certificación del programa).';
  nota.font = { italic: true, size: 9, color: { argb: 'FF555555' } };

  // Detalle diario
  const dias = libro.addWorksheet('Asistencia por día', { views: [{ state: 'frozen', ySplit: 1 }] });
  dias.columns = [{ width: 14 }, { width: 24 }];
  encabezados(dias, 1, ['Fecha', 'Registros de asistencia']);
  p.registrosPorDia.forEach(([fecha, n], i) => {
    const f = dias.getRow(2 + i);
    f.getCell(1).value = new Date(`${fecha}T12:00:00Z`);
    f.getCell(1).numFmt = 'dd/mm/yyyy';
    f.getCell(2).value = n;
    f.getCell(2).alignment = { horizontal: 'center' };
  });
  dias.autoFilter = { from: 'A1', to: `B${1 + p.registrosPorDia.length}` };
}
