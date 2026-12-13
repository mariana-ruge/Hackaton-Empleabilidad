import { Injectable, signal } from '@angular/core';

export interface MetricasVozCapturadas {
  rmsPromedio: number;
  picosVolumen: number;
  variabilidadTonoHz: number;
  palabrasPorMinuto: number;
  duracionSegundos: number;
  relacionSilencio: number;
}

export type EstadoConversacionViva = 'inactivo' | 'escuchando' | 'procesando' | 'hablando_ciudadano';

export interface AlertaVozEnVivo {
  nivel: 'ok' | 'aviso' | 'alerta';
  mensaje: string;
}

@Injectable({ providedIn: 'root' })
export class VozService {
  readonly escuchando = signal<boolean>(false);
  readonly estadoVivo = signal<EstadoConversacionViva>('inactivo');
  readonly transcripcionViva = signal<string>('');
  readonly nivelVolumenVivo = signal<number>(0); // 0..100
  readonly alertaEnVivo = signal<AlertaVozEnVivo>({
    nivel: 'ok',
    mensaje: 'Tono sereno y volumen adecuado',
  });
  readonly errorVoz = signal<string>('');

  private recognition: any = null;
  private audioCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private muestreador?: ReturnType<typeof setInterval>;

  private inicioMs = 0;
  private ultimaVozMs = 0;
  private detectoHabla = false;
  private muestrasRms: number[] = [];
  private muestrasHz: number[] = [];
  private picos = 0;
  private muestrasSilencio = 0;

  get soportaVoz(): boolean {
    const w = window as any;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }

  /**
   * Inicia captura de micrófono + análisis acústico local en vivo.
   * Si se pasa `onAutoEnvio`, al detectar ~1.8 s de silencio tras hablar
   * envía automáticamente el turno (modo manos libres tipo asistente del celular).
   */
  async iniciarCaptura(
    onAutoEnvio?: (resultado: { texto: string; metricasVoz: MetricasVozCapturadas }) => void,
  ): Promise<void> {
    this.errorVoz.set('');
    this.transcripcionViva.set('');
    this.muestrasRms = [];
    this.muestrasHz = [];
    this.picos = 0;
    this.muestrasSilencio = 0;
    this.detectoHabla = false;
    this.inicioMs = Date.now();
    this.ultimaVozMs = Date.now();
    this.alertaEnVivo.set({ nivel: 'ok', mensaje: 'Escuchando… habla con naturalidad' });

    const w = window as any;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      this.errorVoz.set('Tu navegador no soporta reconocimiento de voz. Usa Chrome o Edge.');
      return;
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.audioCtx = new AudioContext();
      const source = this.audioCtx.createMediaStreamSource(this.mediaStream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      const buffer = new Float32Array(analyser.fftSize);
      const sampleRate = this.audioCtx.sampleRate;

      this.muestreador = setInterval(() => {
        analyser.getFloatTimeDomainData(buffer);
        let sumSq = 0;
        let crucesCero = 0;
        for (let i = 0; i < buffer.length; i++) {
          sumSq += buffer[i] * buffer[i];
          if (i > 0 && buffer[i - 1] < 0 && buffer[i] >= 0) crucesCero++;
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        const hzEstimado = Math.min(350, (crucesCero * sampleRate) / buffer.length);

        this.muestrasRms.push(rms);
        if (rms < 0.025) {
          this.muestrasSilencio++;
        } else {
          this.detectoHabla = true;
          this.ultimaVozMs = Date.now();
          this.muestrasHz.push(hzEstimado);
        }
        if (rms > 0.38) this.picos++;
        this.nivelVolumenVivo.set(Math.min(100, Math.round(rms * 250)));

        // Retroalimentación sutil en vivo mientras el servidor habla
        this.actualizarFeedbackEnVivo(rms);

        // Detección automática de fin de turno (1.8 s de silencio tras haber hablado)
        if (
          onAutoEnvio &&
          this.detectoHabla &&
          this.transcripcionViva().trim().length >= 6 &&
          Date.now() - this.ultimaVozMs >= 1800
        ) {
          const resultado = this.detenerCaptura();
          onAutoEnvio(resultado);
        }
      }, 120);

      this.recognition = new SpeechRec();
      this.recognition.lang = 'es-CO';
      this.recognition.continuous = true;
      this.recognition.interimResults = true;

      let textoFinal = '';
      this.recognition.onresult = (event: any) => {
        let interino = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) textoFinal += `${t} `;
          else interino += t;
        }
        const acumulado = `${textoFinal}${interino}`.trim();
        if (acumulado) {
          this.detectoHabla = true;
          this.ultimaVozMs = Date.now();
        }
        this.transcripcionViva.set(acumulado);
      };

      this.recognition.onerror = (ev: any) => {
        if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          this.errorVoz.set(`Error de micrófono/voz: ${ev.error}`);
        }
      };

      this.recognition.start();
      this.escuchando.set(true);
      this.estadoVivo.set('escuchando');
    } catch {
      this.errorVoz.set('No se pudo acceder al micrófono. Verifica los permisos del navegador.');
      this.limpiarRecursos();
    }
  }

  private actualizarFeedbackEnVivo(rmsActual: number): void {
    const durSeg = Math.max(1, (Date.now() - this.inicioMs) / 1000);
    const palabras = this.transcripcionViva().trim().split(/\s+/).filter(Boolean).length;
    const ppm = (palabras / durSeg) * 60;

    if (rmsActual > 0.4 || this.picos >= 3) {
      this.alertaEnVivo.set({
        nivel: 'alerta',
        mensaje: 'Volumen elevado — suaviza el tono para contener mejor',
      });
    } else if (palabras >= 6 && ppm > 170) {
      this.alertaEnVivo.set({
        nivel: 'aviso',
        mensaje: 'Ritmo muy rápido — haz una breve pausa al explicar',
      });
    } else if (this.detectoHabla) {
      this.alertaEnVivo.set({
        nivel: 'ok',
        mensaje: 'Voz serena y ritmo claro',
      });
    }
  }

  detenerCaptura(): { texto: string; metricasVoz: MetricasVozCapturadas } {
    const texto = this.transcripcionViva().trim();
    const duracionSegundos = Math.max(1, (Date.now() - this.inicioMs) / 1000);
    const palabras = texto ? texto.split(/\s+/).filter(Boolean).length : 0;
    const palabrasPorMinuto = Number(((palabras / duracionSegundos) * 60).toFixed(1));

    const totalMuestras = Math.max(1, this.muestrasRms.length);
    const rmsPromedio = Number(
      (this.muestrasRms.reduce((a, b) => a + b, 0) / totalMuestras).toFixed(3),
    );
    const relacionSilencio = Number((this.muestrasSilencio / totalMuestras).toFixed(2));

    let variabilidadTonoHz = 25;
    if (this.muestrasHz.length >= 2) {
      const mediaHz = this.muestrasHz.reduce((a, b) => a + b, 0) / this.muestrasHz.length;
      const varianza =
        this.muestrasHz.reduce((a, b) => a + (b - mediaHz) ** 2, 0) / this.muestrasHz.length;
      variabilidadTonoHz = Number(Math.min(300, Math.sqrt(varianza)).toFixed(1));
    }

    this.limpiarRecursos();

    return {
      texto,
      metricasVoz: {
        rmsPromedio,
        picosVolumen: this.picos,
        variabilidadTonoHz,
        palabrasPorMinuto: Math.min(350, palabrasPorMinuto),
        duracionSegundos: Number(duracionSegundos.toFixed(1)),
        relacionSilencio,
      },
    };
  }

  /**
   * Reproduce la respuesta del ciudadano modulando sutilmente la velocidad
   * según su emoción (0-10) y avisa al terminar para reabrir el micrófono.
   */
  hablarCiudadano(texto: string, emocion = 5, onTermino?: () => void): void {
    if (!('speechSynthesis' in window)) {
      onTermino?.();
      return;
    }
    window.speechSynthesis.cancel();
    this.estadoVivo.set('hablando_ciudadano');

    const utter = new SpeechSynthesisUtterance(texto);
    utter.lang = 'es-CO';
    utter.rate = emocion >= 7 ? 1.08 : emocion <= 3 ? 0.96 : 1.0;
    utter.pitch = emocion >= 7 ? 1.08 : 1.0;
    utter.onend = () => {
      this.estadoVivo.set('inactivo');
      onTermino?.();
    };
    utter.onerror = () => {
      this.estadoVivo.set('inactivo');
      onTermino?.();
    };
    window.speechSynthesis.speak(utter);
  }

  detenerTodo(): void {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    this.limpiarRecursos();
    this.estadoVivo.set('inactivo');
  }

  private limpiarRecursos(): void {
    this.escuchando.set(false);
    this.nivelVolumenVivo.set(0);
    if (this.muestreador) clearInterval(this.muestreador);
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignorar
      }
      this.recognition = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
  }
}
