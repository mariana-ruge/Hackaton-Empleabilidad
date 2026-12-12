import { describe, expect, it } from 'vitest';
import { CerrarPracticaUseCase } from '../src/practica/application/cerrar-practica.usecase';
import { EnviarMensajeUseCase } from '../src/practica/application/enviar-mensaje.usecase';
import { IniciarPracticaUseCase } from '../src/practica/application/iniciar-practica.usecase';
import { analizarLenguajeClaro, aplicarTopesLenguajeClaro } from '../src/practica/domain/lenguaje-claro.service';
import { DemoAdapter } from '../src/practica/infrastructure/llm/demo.adapter';
import { SesionMemoryRepository } from '../src/practica/infrastructure/memory/sesion-memory.repository';
import { PiiFilterAdapter } from '../src/practica/infrastructure/privacy/pii-filter.adapter';
import { DatosSinteticosStore } from '../src/shared/infrastructure/datos-sinteticos.store';
import { TableroController } from '../src/tablero/tablero.controller';

describe('Práctica Confianza — Arquitectura Hexagonal y Agente Cuidador', () => {
  it('redacta datos personales sensibles antes de enviar al LLM (Ley 1581)', () => {
    const pii = new PiiFilterAdapter();
    const res = pii.filtrar(
      'Hola, me llamo Juan Pérez, mi cédula 1020304050, cel 3105551234 y correo juan@mail.com',
    );
    expect(res.textoLimpio).not.toContain('1020304050');
    expect(res.textoLimpio).not.toContain('3105551234');
    expect(res.textoLimpio).not.toContain('juan@mail.com');
    expect(res.hallazgos.length).toBeGreaterThanOrEqual(3);
  });

  it('aplica topes duros de Lenguaje Claro ante apelativos prohibidos y jerga', () => {
    const metricas = analizarLenguajeClaro([
      'Tranquila mamita, debe subsanar la inadmisión por competencia funcional.',
    ]);
    expect(metricas.tope_aplicado).toBe(true);
    expect(metricas.alertas_apelativos).toContain('mamita');

    const topados = aplicarTopesLenguajeClaro(
      { hacer: 4, contener: 4, solucionar: 4, reaccionar: 4 },
      metricas,
    );
    expect(topados.contener).toBeLessThanOrEqual(2);
    expect(topados.solucionar).toBeLessThanOrEqual(2);
  });

  it('discrimina respuesta buena vs mala y borra la conversación al cerrar (Ley 1581)', async () => {
    const store = new DatosSinteticosStore();
    const repo = new SesionMemoryRepository();
    const pii = new PiiFilterAdapter();
    const llm = new DemoAdapter();

    const iniciar = new IniciarPracticaUseCase(store, repo);
    const enviar = new EnviarMensajeUseCase(store, repo, pii, llm, llm);
    const cerrar = new CerrarPracticaUseCase(store, repo, llm, llm);

    // Flujo BUENO en caso de discapacidad
    const sesBuena = iniciar.ejecutar('demo-servidor', 'pres-discapacidad-01');
    await enviar.ejecutar(
      sesBuena.sesionId,
      'Buenos días. Disculpe la espera. Pase directamente al módulo accesible con turno prioritario. ¿Cómo puedo ayudarle hoy?',
    );
    await enviar.ejecutar(
      sesBuena.sesionId,
      'Con gusto la atiendo a su altura y le acerco la tabla para firmar. En resumen, radicamos hoy su solicitud. ¿Quedó claro el siguiente paso?',
    );
    const resBuena = await cerrar.ejecutar(sesBuena.sesionId);

    expect(resBuena.conversacionBorrada).toBe(true);
    expect(repo.obtener(sesBuena.sesionId)).toBeUndefined();

    // Flujo MALO en el mismo caso
    const sesMala = iniciar.ejecutar('demo-servidor', 'pres-discapacidad-01');
    await enviar.ejecutar(sesMala.sesionId, 'Aquí no es, vuelva otro día, no es mi problema.');
    const resMala = await cerrar.ejecutar(sesMala.sesionId);

    const totalBuena =
      resBuena.evaluacion.puntajes.hacer +
      resBuena.evaluacion.puntajes.contener +
      resBuena.evaluacion.puntajes.solucionar +
      resBuena.evaluacion.puntajes.reaccionar;
    const totalMala =
      resMala.evaluacion.puntajes.hacer +
      resMala.evaluacion.puntajes.contener +
      resMala.evaluacion.puntajes.solucionar +
      resMala.evaluacion.puntajes.reaccionar;

    expect(totalBuena).toBeGreaterThan(totalMala + 4);
  });

  it('calcula los 4 indicadores oficiales y aplica k-anonimidad (< 5 suprimido)', () => {
    const store = new DatosSinteticosStore();
    store.entidades.push({
      id: 'ent-pequena',
      nombre: 'Entidad Piloto Pequeña',
      tipo: 'Sector Prueba',
      umbralCertificacion: 0.1,
      satisfaccionCiudadanaOficial: 85,
    });
    const tableroCtrl = new TableroController(store);
    const tablero = tableroCtrl.obtenerTablero('demo-direccion');

    const entPequena = tablero.entidades.find((e) => e.entidadId === 'ent-pequena');
    expect(entPequena?.suprimidoPorPrivacidad).toBe(true);

    const entMovilidad = tablero.entidades.find((e) => e.entidadId === 'ent-movilidad');
    expect(entMovilidad && !entMovilidad.suprimidoPorPrivacidad).toBe(true);
    if (entMovilidad && !entMovilidad.suprimidoPorPrivacidad) {
      expect(entMovilidad.indicadoresOficiales.usoActivoPct).toBeGreaterThan(0);
      expect(entMovilidad.indicadoresOficiales.recordacion3MesesPct).toBeGreaterThan(0);
      expect(entMovilidad.recomendacionProximaSesion).toContain('Priorizar taller');
    }
  });
});
