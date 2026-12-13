import * as path from 'path';
import { CerrarPractica } from '../src/practica/application/cerrar-practica';
import { EnviarMensaje } from '../src/practica/application/enviar-mensaje';
import { IniciarPractica } from '../src/practica/application/iniciar-practica';
import {
  CasoRepositorio,
  CiudadanoIAPort,
  EvaluadorIAPort,
  NuevaPractica,
  PracticaRepositorio,
  PracticaResumen,
} from '../src/practica/domain/ports/out';
import { CiudadanoDemo } from '../src/practica/infrastructure/llm/ciudadano-demo';
import { EvaluadorDemo } from '../src/practica/infrastructure/llm/evaluador-demo';
import { ConversacionMemoriaStore } from '../src/practica/infrastructure/memory/conversacion-memoria.store';
import { FiltroPii } from '../src/practica/infrastructure/privacy/filtro-pii';
import { Usuario } from '../src/shared/domain/tipos';
import { Contenido } from '../src/shared/infrastructure/contenido/contenido';

/** Contenido real del repo: las pruebas usan las mismas fichas, rúbrica y reglas que la demo. */
export const contenido = new Contenido(path.resolve(__dirname, '../../content'));

export const usuarioDemo: Usuario = {
  id: 1,
  alias: 'Cuidador demo',
  rol: 'cuidador',
  entidadId: 1,
  canal: 'telefonico',
  consentimiento: true,
};

export class PracticasEnMemoria implements PracticaRepositorio {
  readonly guardadas: NuevaPractica[] = [];
  constructor(private readonly previas: PracticaResumen[] = []) {}

  async historial(_id: number, n: number) {
    const nuevas = this.guardadas.map((p) => ({ casoId: p.casoId, puntajes: p.puntajes, xp: p.xp, fecha: new Date() }));
    return [...nuevas.reverse(), ...this.previas].slice(0, n);
  }
  async xpHoy() {
    return this.guardadas.reduce((a, p) => a + p.xp, 0);
  }
  async xpTotal() {
    return this.guardadas.reduce((a, p) => a + p.xp, 0) + this.previas.reduce((a, p) => a + p.xp, 0);
  }
  async vecesCaso(_id: number, casoId: string) {
    return (await this.historial(0, 1000)).filter((p) => p.casoId === casoId).length;
  }
  async guardar(p: NuevaPractica) {
    this.guardadas.push(p);
  }
}

export function armarPractica(opciones: { ciudadano?: CiudadanoIAPort; evaluador?: EvaluadorIAPort; previas?: PracticaResumen[] } = {}) {
  const casos: CasoRepositorio = { aprobados: async () => contenido.casos() };
  const practicas = new PracticasEnMemoria(opciones.previas);
  const store = new ConversacionMemoriaStore();
  let reloj = 1_000_000;
  const ahora = () => reloj;
  const evaluador = opciones.evaluador ?? new EvaluadorDemo(contenido.reglas.recomendacionPorEje);
  return {
    practicas,
    store,
    avanzarReloj: (ms: number) => (reloj += ms),
    iniciar: new IniciarPractica(casos, practicas, store, { duracionSeg: 180, ventana: 5, excluir: 3 }, ahora),
    enviar: new EnviarMensaje(store, opciones.ciudadano ?? new CiudadanoDemo(), new FiltroPii(), ahora),
    cerrar: new CerrarPractica(store, practicas, evaluador, {
      xp: contenido.reglas.xp,
      ventana: 5,
      rubricaVersion: contenido.rubricaVersion,
    }),
  };
}

/** Juega una práctica completa con los mensajes dados y devuelve el resultado. */
export async function jugar(casoId: string, mensajes: string[], previas?: PracticaResumen[]) {
  const p = armarPractica({ previas });
  const inicio = await p.iniciar.ejecutar(usuarioDemo, casoId);
  const respuestas = [];
  for (const m of mensajes) {
    const r = await p.enviar.ejecutar(usuarioDemo, inicio.practicaId, m);
    respuestas.push(r);
    if (r.termino) break;
  }
  const resultado = await p.cerrar.ejecutar(usuarioDemo, inicio.practicaId);
  return { inicio, respuestas, resultado, p };
}
