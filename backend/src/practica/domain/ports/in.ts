import { vistaPublicaCaso } from '../../../shared/domain/ficha-caso';
import { Eje, Puntajes, Usuario } from '../../../shared/domain/tipos';
import { MotivoCierre } from '../entities/conversacion';
import { MetricasLenguajeClaro } from '../services/lenguaje-claro';
import { EvidenciaEje, FeedbackPractica } from './out';

/** Puertos de entrada: lo que la capa HTTP puede pedirle a la práctica. */

export interface PracticaIniciada {
  practicaId: string;
  caso: ReturnType<typeof vistaPublicaCaso>;
  razon: string;
  ejeObjetivo: Eje | null;
  mensaje: string;
  emocion: number;
  duracionSeg: number;
  maxTurnos: number;
}

export interface TurnoRespondido {
  mensaje: string | null;
  emocion: number;
  termino: boolean;
  motivo: MotivoCierre | null;
  segundosRestantes: number;
  turnosRestantes: number;
  datosPersonalesFiltrados: string[];
}

export interface ResultadoPractica {
  casoId: string;
  titulo: string;
  motivoCierre: MotivoCierre;
  emocionInicial: number;
  emocionFinal: number;
  puntajes: Puntajes;
  evidencias: EvidenciaEje[];
  lenguajeClaro: MetricasLenguajeClaro;
  feedback: FeedbackPractica & { fuente: string; fuente_wiki_id: string };
  xp: { ganada: number; porEje: Puntajes; repetido: boolean; topeAlcanzado: boolean };
  xpTotal: number;
  nivel: string;
  subioDeNivel: boolean;
  siguienteNivel: { nombre: string; faltan: number } | null;
  proveedorIA: string;
}

export interface IniciarPracticaUseCase {
  ejecutar(usuario: Usuario, casoId?: string): Promise<PracticaIniciada>;
}

export interface EnviarMensajeUseCase {
  ejecutar(usuario: Usuario, practicaId: string, texto: string): Promise<TurnoRespondido>;
}

export interface CerrarPracticaUseCase {
  ejecutar(usuario: Usuario, practicaId: string): Promise<ResultadoPractica>;
}
