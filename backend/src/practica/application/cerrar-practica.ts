import { NoEncontrado, ReglaNegocio, SinPermiso } from '../../shared/domain/errores';
import { ConfigXp } from '../../shared/domain/reglas';
import { acotarPuntajes, limitarPalabras, Usuario } from '../../shared/domain/tipos';
import { CerrarPracticaUseCase, ResultadoPractica } from '../domain/ports/in';
import { ConversacionStore, EvaluadorIAPort, PracticaRepositorio } from '../domain/ports/out';
import { analizarLenguajeClaro, aplicarTopesLenguajeClaro } from '../domain/services/lenguaje-claro';
import { promediosPorEje } from '../domain/services/seleccion-caso';
import { calcularXp, nivelPorXp, siguienteNivel } from '../domain/services/xp';

export class CerrarPractica implements CerrarPracticaUseCase {
  constructor(
    private readonly conversaciones: ConversacionStore,
    private readonly practicas: PracticaRepositorio,
    private readonly evaluador: EvaluadorIAPort,
    private readonly cfg: { xp: ConfigXp; ventana: number; rubricaVersion: string },
  ) {}

  async ejecutar(usuario: Usuario, practicaId: string): Promise<ResultadoPractica> {
    const conv = this.conversaciones.obtener(practicaId);
    if (!conv) throw new NoEncontrado('La práctica no existe o ya se cerró.');
    if (conv.cuidadorId !== usuario.id) throw new SinPermiso();

    try {
      if (conv.turnosServidor() === 0) {
        throw new ReglaNegocio('No alcanzaste a responder. Inicia una nueva práctica cuando quieras.');
      }
      conv.terminar('cerrada_por_servidor');

      const metricas = analizarLenguajeClaro(conv.textosServidor());
      const evaluacion = await this.evaluador.evaluar(conv.ficha, conv.turnos);
      const puntajes = aplicarTopesLenguajeClaro(acotarPuntajes(evaluacion.puntajes), metricas);

      const historial = await this.practicas.historial(usuario.id, this.cfg.ventana);
      const [vecesCaso, xpHoy, xpAntes] = await Promise.all([
        this.practicas.vecesCaso(usuario.id, conv.ficha.id),
        this.practicas.xpHoy(usuario.id),
        this.practicas.xpTotal(usuario.id),
      ]);
      const xp = calcularXp(
        { puntajes, promedioPrevio: promediosPorEje(historial, this.cfg.ventana), repetido: vecesCaso > 0, xpHoy },
        this.cfg.xp,
      );
      const xpTotal = xpAntes + xp.total;
      const nivelAntes = nivelPorXp(xpAntes, this.cfg.xp.niveles);
      const nivel = nivelPorXp(xpTotal, this.cfg.xp.niveles);

      await this.practicas.guardar({
        cuidadorId: usuario.id,
        casoId: conv.ficha.id,
        puntajes,
        xp: xp.total,
        xpEjes: xp.porEje,
        proveedor: evaluacion.proveedor,
        rubricaVersion: this.cfg.rubricaVersion,
        nuevoNivel: nivel !== nivelAntes ? nivel : undefined,
        xpTotal,
      });

      const fb = evaluacion.feedback;
      return {
        casoId: conv.ficha.id,
        titulo: conv.ficha.titulo,
        motivoCierre: conv.motivo ?? 'cerrada_por_servidor',
        emocionInicial: conv.ficha.emocion_inicial,
        emocionFinal: conv.emocion,
        puntajes,
        evidencias: evaluacion.evidencias,
        lenguajeClaro: metricas,
        // Máximo ~80 palabras en total (sección 5.5).
        feedback: {
          fortaleza: limitarPalabras(fb.fortaleza, 30),
          mejora: limitarPalabras(fb.mejora, 20),
          frase_alternativa: limitarPalabras(fb.frase_alternativa, 15),
          microtarea: limitarPalabras(fb.microtarea, 20),
          fuente: conv.ficha.fuente,
          fuente_wiki_id: conv.ficha.fuente_wiki_id,
        },
        xp: { ganada: xp.total, porEje: xp.porEje, repetido: xp.repetido, topeAlcanzado: xp.topeAlcanzado },
        xpTotal,
        nivel,
        subioDeNivel: nivel !== nivelAntes,
        siguienteNivel: siguienteNivel(xpTotal, this.cfg.xp.niveles),
        proveedorIA: evaluacion.proveedor,
      };
    } finally {
      // Ley 1581: la conversación se borra siempre al cerrar, pase lo que pase.
      this.conversaciones.borrar(practicaId);
    }
  }
}
