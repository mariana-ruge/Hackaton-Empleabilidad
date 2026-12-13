import { DatosInvalidos } from '../../shared/domain/errores';
import {
  ErrorFila,
  FilaAsistencia,
  FilaAsistenciaSchema,
  FilaPrueba,
  FilaPruebaSchema,
  ImportacionRepositorio,
  parsearCsv,
  TipoImportacion,
  validarFilas,
} from '../domain/csv';

const MAX_FILAS = 20_000;

/** Carga validada de asistencia o pruebas de conocimiento. No se asumen APIs de otros sistemas. */
export class ImportarCsv {
  constructor(private readonly repo: ImportacionRepositorio) {}

  async ejecutar(tipo: TipoImportacion, contenido: string, archivo = 'archivo.csv', usuarioId = 0) {
    const filas = parsearCsv(contenido);
    if (!filas.length) throw new DatosInvalidos('El archivo está vacío o no tiene encabezado.');
    if (filas.length > MAX_FILAS) throw new DatosInvalidos(`Máximo ${MAX_FILAS} filas por archivo.`);

    const { validas, errores } =
      tipo === 'asistencia' ? validarFilas<FilaAsistencia>(filas, FilaAsistenciaSchema) : validarFilas<FilaPrueba>(filas, FilaPruebaSchema);

    // Referencias: el cuidador y el curso deben existir.
    const [existentes, cursos] = await Promise.all([
      this.repo.cuidadoresExistentes([...new Set(validas.map((f) => f.cuidador_id))]),
      this.repo.cursos(),
    ]);
    const erroresRef: ErrorFila[] = [];
    const aceptadas = validas.filter((f) => {
      const ok = existentes.has(f.cuidador_id) && cursos.has(f.curso_id);
      if (!ok) erroresRef.push({ fila: filas.findIndex((x) => Number(x.cuidador_id) === f.cuidador_id && x.fecha === f.fecha) + 2, mensaje: 'cuidador_id o curso_id no existe' });
      return ok;
    });

    const todosErrores = [...errores, ...erroresRef];
    const r = await this.repo.guardar(aceptadas, cursos, { tipo, archivo, usuarioId, filas: filas.length, errores: todosErrores });

    return {
      cargaId: r.cargaId,
      tipo,
      filas: filas.length,
      insertadas: r.insertadas,
      duplicadas: r.duplicadas,
      certificadosNuevos: r.certificados,
      errores: todosErrores,
    };
  }
}
