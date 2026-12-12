import { BadRequestException, Body, Controller, Post } from '@nestjs/common';

@Controller('import')
export class ImportacionController {
  @Post('csv')
  importarCsv(@Body() body: { tipo: 'asistencia' | 'pruebas'; csv: string }) {
    if (!body?.csv) throw new BadRequestException('Debe enviar contenido CSV.');
    const lineas = body.csv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lineas.length < 2) {
      throw new BadRequestException('El CSV debe incluir encabezado y al menos una fila.');
    }
    const filas = lineas.slice(1);
    let importadas = 0;
    const errores: string[] = [];

    filas.forEach((fila, idx) => {
      const cols = fila.split(',').map((c) => c.trim());
      if (cols.length < 2 || !cols[0]) {
        errores.push(`Fila ${idx + 2}: formato inválido`);
        return;
      }
      importadas++;
    });

    return { tipo: body.tipo, filasProcesadas: filas.length, importadas, errores };
  }
}
