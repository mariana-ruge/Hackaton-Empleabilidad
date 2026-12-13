import { Component, effect, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { VozApiService } from '../../core/voz-api.service';
import { MetricasVozCapturadas, VozService } from '../../core/voz.service';
import { MedidorAnimoComponent } from '../../shared/ui/medidor-animo.component';
import { AvatarCiudadanoComponent } from '../../shared/ui/avatar-ciudadano.component';

@Component({
  selector: 'pc-simulador-voz',
  standalone: true,
  imports: [CommonModule, FormsModule, MedidorAnimoComponent, AvatarCiudadanoComponent],
  styles: [
    `
      .cabecera-voz h1 { margin: 0 0 0.25rem; }
      .cabecera-voz p { margin: 0 0 1rem; color: var(--color-texto-suave); }
      /* Estilos base del simulador alineados a la paleta SAVIA · Alcaldía Mayor de Bogotá */
      :host {
        display: block; max-width: 820px; margin: 0 auto;
        --color-primary: var(--color-primario); --color-accent: var(--color-rojo-vivo);
        --color-success: var(--color-verde); --color-danger: var(--color-rojo);
        --color-muted: var(--color-texto-suave); --color-surface: var(--color-superficie);
      }
      .card { background: var(--color-superficie); border: 1px solid var(--color-borde); border-radius: 14px; padding: 1.15rem; margin-bottom: 1rem; box-shadow: var(--sombra); color: var(--color-texto); }
      button { min-height: 44px; cursor: pointer; border-radius: 10px; font-weight: 600; font: inherit; }
      .btn-primary { background: var(--color-rojo-vivo); color: #fff; border: none; padding: 0.75rem 1.25rem; width: 100%; }
      .btn-primary:hover { background: #b81d18; }
      .btn-primary:disabled { opacity: 0.6; }
      .btn-secondary { background: var(--color-superficie-alt); color: var(--color-primario); border: 1px solid var(--color-borde); padding: 0.6rem 1rem; }
      .btn-secondary:hover { background: var(--fondo-gris); }
      .orbe-zona {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.65rem;
        padding: 1.25rem 1rem;
        background: var(--color-superficie);
        color: var(--color-texto);
        border-radius: 14px;
        border: 1px solid var(--color-borde);
        box-shadow: var(--sombra);
        margin-bottom: 1rem;
      }
      .orbe {
        width: 84px;
        height: 84px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #fff;
        font-size: 1.75rem;
        transition: transform 0.15s ease, background 0.25s ease, box-shadow 0.25s ease;
        cursor: pointer;
        border: none;
      }
      .orbe.escuchando {
        background: radial-gradient(circle at 30% 30%, #22c55e, #146c43);
        box-shadow: 0 0 0 10px rgba(34, 197, 94, 0.2);
      }
      .orbe.procesando {
        background: radial-gradient(circle at 30% 30%, #fcd116, #b45309);
        box-shadow: 0 0 0 10px rgba(252, 209, 22, 0.2);
      }
      .orbe.hablando {
        background: radial-gradient(circle at 30% 30%, #3b82f6, #003893);
        box-shadow: 0 0 0 12px rgba(59, 130, 246, 0.22);
      }
      .orbe.inactivo {
        background: radial-gradient(circle at 30% 30%, #d7281e, #8f1610);
        box-shadow: 0 0 0 8px rgba(215, 40, 30, 0.18);
      }
      .pill-vivo {
        font-size: 0.85rem;
        font-weight: 600;
        padding: 0.35rem 0.75rem;
        border-radius: 999px;
      }
      .pill-ok { background: var(--fondo-verde); color: var(--color-verde); border: 1px solid var(--borde-verde); }
      .pill-aviso { background: var(--fondo-amarillo); color: var(--texto-amarillo); border: 1px solid var(--borde-amarillo); }
      .pill-alerta { background: var(--fondo-rojo); color: var(--color-rojo); border: 1px solid var(--borde-rojo); }
      .stepper {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 0.4rem;
        margin: 0.7rem 0 0.35rem;
      }
      .paso {
        text-align: center;
        font-size: 0.75rem;
        padding: 0.4rem 0.3rem;
        border-radius: 8px;
        background: var(--color-superficie-alt);
        color: var(--color-texto-suave);
        border: 1px solid var(--color-borde);
        font-weight: 600;
      }
      .paso.activo {
        background: var(--color-rojo-vivo);
        border-color: var(--color-rojo-vivo);
        color: #FFFFFF;
      }
      .paso.completado {
        background: var(--color-verde);
        border-color: var(--color-verde);
        color: #FFFFFF;
      }
      .chat-header {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding-bottom: 0.75rem;
        margin-bottom: 0.75rem;
        border-bottom: 1px solid var(--color-borde);
      }
      .chat-fila {
        display: flex;
        align-items: flex-end;
        gap: 0.5rem;
        margin-bottom: 0.75rem;
      }
      .chat-fila.servidor {
        flex-direction: row-reverse;
      }
      .burbuja {
        max-width: 80%;
        padding: 0.65rem 0.85rem;
        border-radius: 14px;
        font-size: 0.94rem;
      }
      .burbuja.ciudadano {
        background: var(--color-superficie-alt);
        color: var(--color-texto);
        border: 1px solid var(--color-borde);
        border-bottom-left-radius: 4px;
      }
      .burbuja.servidor {
        background: var(--color-boton-primario);
        color: #FFFFFF;
        border-bottom-right-radius: 4px;
      }
      .caja-semaforo {
        padding: 0.8rem 0.95rem;
        border-radius: 10px;
        margin: 0.75rem 0;
        border: 1px solid var(--color-borde);
      }
      .caja-semaforo.alto { background: var(--fondo-verde); border-color: var(--borde-verde); }
      .caja-semaforo.medio { background: var(--fondo-amarillo); border-color: var(--borde-amarillo); }
      .caja-semaforo.bajo { background: var(--fondo-rojo); border-color: var(--borde-rojo); }
      .nota-alta { color: var(--color-verde); }
      .nota-media { color: var(--texto-amarillo); }
      .nota-baja { color: var(--color-rojo); }
    `,
  ],
  template: `
    <section class="tarjeta cabecera-pagina cabecera-voz">
      <div>
        <h1>Simulador por voz · Bogotá</h1>
        <p>Habla con la ciudadanía: escucha su voz, mide tu tono y recibe retroalimentación en vivo según el Manual de Servicio de Bogotá.</p>
      </div>
    </section>
    <section>
      <div class="card" *ngIf="sesion() as s">
        <div style="margin-bottom:0.6rem; display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
          <label for="selectorCaso" style="font-size:0.8rem; font-weight:600; color:var(--color-muted);">
            Protocolo / necesidad ({{ listaCasos().length }}):
          </label>
          <select
            id="selectorCaso"
            [value]="s.caso.id"
            (change)="seleccionarCasoManual($event)"
            style="flex:1; min-width:220px; padding:0.35rem 0.5rem; border-radius:8px; border:1px solid var(--color-borde); font-size:0.82rem;"
          >
            <option *ngFor="let c of listaCasos()" [value]="c.id">{{ c.titulo }}</option>
          </select>
          <button
            type="button"
            class="btn-secondary"
            style="min-height:34px; padding:0.25rem 0.6rem; font-size:0.78rem;"
            (click)="mostrarConfig.set(!mostrarConfig())"
          >
            {{ mostrarConfig() ? 'Cerrar config' : '⚙️ Configurar ciudadano / IA' }}
          </button>
        </div>

        <!-- Panel colapsable: Configurador de Ciudadano + Reentrenamiento IA en vivo -->
        <div
          *ngIf="mostrarConfig()"
          style="background:var(--color-superficie-alt); border:1px solid var(--color-borde); border-radius:10px; padding:0.75rem; margin-bottom:0.75rem; font-size:0.84rem;"
        >
          <strong>1. Configurar tipo de ciudadano a medida</strong>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.4rem; margin:0.4rem 0;">
            <select [(ngModel)]="cfgPoblacion" name="cfgPoblacion" style="padding:0.35rem; border-radius:6px; border:1px solid #CBD5E1;">
              <option value="Persona con discapacidad física">Discapacidad física</option>
              <option value="Persona sorda (LSC)">Persona sorda (LSC)</option>
              <option value="Persona habitante de calle">Habitante de calle</option>
              <option value="Persona de sectores sociales LGBTI">Sectores LGBTI</option>
              <option value="Persona mayor">Persona mayor (60+)</option>
              <option value="Persona migrante">Población migrante</option>
              <option value="Persona víctima del conflicto">Víctima del conflicto</option>
              <option value="Persona campesina">Persona campesina</option>
              <option value="Madre gestante o lactante">Gestante / lactante</option>
              <option value="Ciudadano adulto (29-59 años)">Adulto (29-59 años)</option>
            </select>
            <select [(ngModel)]="cfgSituacion" name="cfgSituacion" style="padding:0.35rem; border-radius:6px; border:1px solid #CBD5E1;">
              <option value="faltaban_documentos">Documentos faltantes</option>
              <option value="remision_otra_entidad">Remisión a otra entidad</option>
              <option value="persona_alterada">Persona alterada grabando</option>
              <option value="crisis_emocional">Crisis emocional (4-4-6)</option>
              <option value="caida_sistema">Caída del sistema</option>
            </select>
            <select [(ngModel)]="cfgCanal" name="cfgCanal" style="padding:0.35rem; border-radius:6px; border:1px solid #CBD5E1;">
              <option value="presencial">Canal presencial</option>
              <option value="telefonico">Canal telefónico</option>
              <option value="chat">Canal chat</option>
            </select>
            <select [(ngModel)]="cfgEmocion" name="cfgEmocion" style="padding:0.35rem; border-radius:6px; border:1px solid #CBD5E1;">
              <option [ngValue]="3">Ánimo inicial: Tranquilo (3/10)</option>
              <option [ngValue]="6">Ánimo inicial: Inquieto (6/10)</option>
              <option [ngValue]="9">Ánimo inicial: Muy frustrado (9/10)</option>
            </select>
          </div>
          <button
            type="button"
            class="btn-primary"
            style="min-height:36px; padding:0.4rem;"
            (click)="crearYPracticarCiudadano()"
          >
            Crear ciudadano y practicar ahora
          </button>

          <hr style="border:none; border-top:1px solid #E2E8F0; margin:0.75rem 0;" />

          <strong>2. Reentrenar modelo neuronal en vivo (Backpropagation)</strong>
          <div style="display:flex; flex-direction:column; gap:0.4rem; margin-top:0.4rem;">
            <input
              [(ngModel)]="fraseEntrenamiento"
              name="fraseEntrenamiento"
              placeholder="Ej: Le confirmo con seguridad el paso exacto, revisémoslo con calma..."
              style="padding:0.45rem; border-radius:6px; border:1px solid #CBD5E1;"
            />
            <div style="display:flex; gap:0.4rem;">
              <select [(ngModel)]="perfilEntrenamiento" name="perfilEntrenamiento" style="flex:1; padding:0.35rem; border-radius:6px; border:1px solid #CBD5E1;">
                <option value="referente">Ejemplo referente (seguro, paciente, empático)</option>
                <option value="ansioso">Ejemplo ansioso / con prisa por cerrar</option>
                <option value="inseguro">Ejemplo inseguro / con duda</option>
              </select>
              <button
                type="button"
                class="btn-secondary"
                style="min-height:36px; padding:0.35rem 0.75rem;"
                (click)="reentrenarModeloEnVivo()"
              >
                🧠 Reentrenar IA
              </button>
            </div>
            <p *ngIf="estadoReentrenamiento()" style="margin:0; color:var(--color-success); font-weight:600; font-size:0.8rem;">
              {{ estadoReentrenamiento() }}
            </p>
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>{{ s.caso.titulo }}</strong>
          <span aria-label="Tiempo restante" style="font-weight:700; color:var(--color-primary);">
            {{ formatoTiempo() }}
          </span>
        </div>
        <p style="font-size:0.85rem; color:var(--color-muted); margin:0.25rem 0;">{{ s.caso.perfil }}</p>

        <!-- Línea de progreso de la práctica -->
        <div aria-label="Progreso de la práctica" style="margin:0.5rem 0;">
          <div style="display:flex; justify-content:space-between; font-size:0.8rem; font-weight:600; color:var(--color-primary);">
            <span>Progreso de la práctica ({{ progresoPct() }}%)</span>
            <span>Turno {{ turnosServidor() }} / {{ s.caso.max_turnos }}</span>
          </div>
          <div style="height:8px; background:var(--color-barra-fondo); border-radius:999px; overflow:hidden; margin-top:4px;">
            <div
              [style.width.%]="progresoPct()"
              style="height:100%; background:var(--color-primary); transition:width 0.3s ease;"
            ></div>
          </div>
          <div class="stepper">
            <div class="paso" [class.completado]="etapaActual() > 1" [class.activo]="etapaActual() === 1">1. Escucha</div>
            <div class="paso" [class.completado]="etapaActual() > 2" [class.activo]="etapaActual() === 2">2. Contención</div>
            <div class="paso" [class.completado]="etapaActual() > 3" [class.activo]="etapaActual() === 3">3. Solución</div>
            <div class="paso" [class.completado]="evaluacion() !== null" [class.activo]="etapaActual() === 4 && !evaluacion()">4. Feedback</div>
          </div>
        </div>

        <pc-medidor-animo [emocion]="emocion()"></pc-medidor-animo>
      </div>

      <!-- Modo Conversación en Vivo tipo asistente del celular -->
      <div class="orbe-zona" *ngIf="!evaluacion()">
        <button
          type="button"
          class="orbe"
          [class.escuchando]="voz.estadoVivo() === 'escuchando'"
          [class.procesando]="voz.estadoVivo() === 'procesando' || cargando()"
          [class.hablando]="voz.estadoVivo() === 'hablando_ciudadano'"
          [class.inactivo]="voz.estadoVivo() === 'inactivo' && !cargando()"
          [style.transform]="'scale(' + (1 + voz.nivelVolumenVivo() / 350) + ')'"
          (click)="alternarModoVivo()"
          [attr.aria-label]="modoVivo() ? 'Pausar conversación en vivo' : 'Iniciar conversación en vivo'"
        >
          {{ iconoOrbe() }}
        </button>

        <strong>{{ etiquetaEstadoVivo() }}</strong>

        <div
          *ngIf="voz.escuchando()"
          class="pill-vivo"
          [class.pill-ok]="voz.alertaEnVivo().nivel === 'ok'"
          [class.pill-aviso]="voz.alertaEnVivo().nivel === 'aviso'"
          [class.pill-alerta]="voz.alertaEnVivo().nivel === 'alerta'"
        >
          {{ voz.alertaEnVivo().mensaje }}
        </div>

        <p
          *ngIf="voz.escuchando() && voz.transcripcionViva()"
          style="margin:0; font-size:0.9rem; font-style:italic; text-align:center;"
        >
          "{{ voz.transcripcionViva() }}"
        </p>

        <div
          *ngIf="ultimoTonoVoz() as tv"
          style="font-size:0.82rem; text-align:center; color:var(--color-muted);"
        >
          Último turno: <strong>{{ tv.etiqueta }}</strong> ({{ tv.puntajeProsodia }}/4) — {{ tv.recomendacionVoz }}
        </div>

        <p *ngIf="voz.errorVoz()" style="color:var(--color-danger); font-size:0.85rem; margin:0;">
          {{ voz.errorVoz() }}
        </p>
      </div>

      <div class="card" *ngIf="!evaluacion()">
        <!-- Encabezado tipo chat con foto de perfil del ciudadano -->
        <div class="chat-header" *ngIf="sesion() as s">
          <pc-avatar-ciudadano
            rol="ciudadano"
            [emocion]="emocion()"
            [tamano]="48"
            [alt]="'Foto de perfil de ' + nombreCiudadano()"
          ></pc-avatar-ciudadano>
          <div>
            <div style="font-weight:700; font-size:1rem;">{{ nombreCiudadano() }}</div>
            <div style="font-size:0.8rem; color:var(--color-muted);">
              Canal {{ s.caso.canal }} ·
              <span style="color:var(--color-verde); font-weight:600;">
                {{ cargando() ? 'Escribiendo...' : voz.estadoVivo() === 'hablando_ciudadano' ? 'Hablando...' : 'En línea' }}
              </span>
            </div>
          </div>
        </div>

        <div *ngFor="let m of mensajes()" class="chat-fila" [class.servidor]="m.rol === 'servidor'">
          <pc-avatar-ciudadano
            [rol]="m.rol === 'ciudadano' ? 'ciudadano' : 'servidor'"
            [emocion]="emocion()"
            [tamano]="34"
            [alt]="m.rol === 'ciudadano' ? nombreCiudadano() : 'Tú (Servidor)'"
          ></pc-avatar-ciudadano>
          <div class="burbuja" [class.ciudadano]="m.rol === 'ciudadano'" [class.servidor]="m.rol === 'servidor'">
            <div style="font-size:0.72rem; opacity:0.8; font-weight:600; margin-bottom:0.15rem;">
              {{ m.rol === 'ciudadano' ? nombreCiudadano() : 'Tú (Servidor)' }}
            </div>
            <div>{{ m.mensaje }}</div>
          </div>
        </div>

        <!-- Respuestas sugeridas cuando el servidor repite el mismo mensaje -->
        <div
          *ngIf="respuestasSugeridas().length > 0"
          style="background:var(--fondo-amarillo); border:1px solid var(--borde-amarillo); padding:0.75rem; border-radius:10px; margin:0.75rem 0;"
        >
          <div style="font-size:0.82rem; font-weight:700; color:var(--texto-amarillo); margin-bottom:0.4rem;">
            Respuestas sugeridas (detectamos una respuesta repetida — toca una para usarla):
          </div>
          <div style="display:flex; flex-direction:column; gap:0.4rem;">
            <button
              *ngFor="let sug of respuestasSugeridas()"
              type="button"
              class="btn-secondary"
              style="text-align:left; font-size:0.85rem; padding:0.5rem 0.75rem;"
              (click)="usarSugerencia(sug)"
            >
              "{{ sug }}"
            </button>
          </div>
        </div>

        <form (ngSubmit)="enviarTexto()" style="display:flex; flex-direction:column; gap:0.5rem; margin-top:0.75rem;">
          <textarea
            [(ngModel)]="borrador"
            name="borrador"
            rows="2"
            (keydown.enter)="alPresionarEnter($event)"
            placeholder="Escribe tu respuesta y presiona Enter para enviar (Shift+Enter para nueva línea)..."
            style="width:100%; padding:0.75rem; border-radius:8px; border:1px solid var(--color-borde);"
          ></textarea>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="submit" class="btn-primary" [disabled]="cargando()" style="flex:1;">Enviar texto</button>
            <button type="button" class="btn-secondary" (click)="cerrar()" [disabled]="cargando() || (turnosServidor() === 0 && !borrador.trim())">Finalizar y evaluar</button>
            <button type="button" class="btn-secondary" (click)="volverAIniciar()">Volver a iniciar</button>
          </div>
        </form>
      </div>

      <div class="card" *ngIf="evaluacion() as ev">
        <h3>Retroalimentación inmediata</h3>
        <p style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
          <strong>Satisfacción simulada final:</strong>
          <span
            class="chip"
            [class.verde]="ev.satisfaccion_simulada_final >= 70"
            [class.amarillo]="ev.satisfaccion_simulada_final >= 40 && ev.satisfaccion_simulada_final < 70"
            [class.rojo]="ev.satisfaccion_simulada_final < 40"
          >
            {{ ev.satisfaccion_simulada_final }}%
          </span>
        </p>
        <p>
          <strong>Puntajes (0-4):</strong>
          Hacer <strong [class]="clasePuntaje(ev.puntajes.hacer)">{{ ev.puntajes.hacer }}</strong> ·
          Contener <strong [class]="clasePuntaje(ev.puntajes.contener)">{{ ev.puntajes.contener }}</strong> ·
          Solucionar <strong [class]="clasePuntaje(ev.puntajes.solucionar)">{{ ev.puntajes.solucionar }}</strong> ·
          Reaccionar <strong [class]="clasePuntaje(ev.puntajes.reaccionar)">{{ ev.puntajes.reaccionar }}</strong>
        </p>
        <div
          *ngIf="resumenVoz() as rv"
          class="caja-semaforo"
          [class.alto]="rv.puntajeProsodiaPromedio >= 3"
          [class.medio]="rv.puntajeProsodiaPromedio >= 2 && rv.puntajeProsodiaPromedio < 3"
          [class.bajo]="rv.puntajeProsodiaPromedio < 2"
        >
          <strong>Evaluación de tono de voz:</strong> {{ rv.tonoUltimoTurno }}
          ({{ rv.puntajeProsodiaPromedio }}/4) — {{ rv.recomendacionVoz }}
        </div>

        <div
          *ngIf="habilidades() as hab"
          class="caja-semaforo"
          [class.alto]="nivelHabilidades() === 'alto'"
          [class.medio]="nivelHabilidades() === 'medio'"
          [class.bajo]="nivelHabilidades() === 'bajo'"
        >
          <strong>Perfil de acompañamiento:</strong> {{ hab.perfilAcompanamiento }}
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.4rem; margin-top:0.5rem; font-size:0.85rem;">
            <div>Escucha activa: <strong [class]="clasePorcentaje(hab.habilidades.escucha_activa)">{{ hab.habilidades.escucha_activa }}%</strong></div>
            <div>Paciencia y calma: <strong [class]="clasePorcentaje(hab.habilidades.paciencia_y_calma)">{{ hab.habilidades.paciencia_y_calma }}%</strong></div>
            <div>Tolerancia: <strong [class]="clasePorcentaje(hab.habilidades.tolerancia_y_contencion)">{{ hab.habilidades.tolerancia_y_contencion }}%</strong></div>
            <div>Acompañamiento: <strong [class]="clasePorcentaje(hab.habilidades.acompanamiento_empatico)">{{ hab.habilidades.acompanamiento_empatico }}%</strong></div>
            <div>Comprensión profunda: <strong [class]="clasePorcentaje(hab.habilidades.comprension_profunda)">{{ hab.habilidades.comprension_profunda }}%</strong></div>
            <div>Calma sin prisa: <strong [class]="clasePorcentaje(hab.habilidades.calma_sin_prisa)">{{ hab.habilidades.calma_sin_prisa }}%</strong></div>
            <div style="grid-column:1 / -1;">
              Seguridad y control emocional: <strong [class]="clasePorcentaje(hab.habilidades.seguridad_y_control)">{{ hab.habilidades.seguridad_y_control }}%</strong>
            </div>
          </div>
          <p style="margin:0.5rem 0 0; font-size:0.85rem;">
            <strong>Recomendación:</strong> {{ hab.recomendacionDesarrollo }}
          </p>
        </div>
        <p><strong>Fortaleza:</strong> {{ ev.feedback.fortaleza }}</p>
        <p><strong>Mejora:</strong> {{ ev.feedback.mejora }}</p>
        <p><strong>Frase alternativa:</strong> "{{ ev.feedback.frase_alternativa }}"</p>
        <p><strong>Microtarea:</strong> {{ ev.feedback.microtarea }} ({{ ev.feedback.fuente_texto }})</p>
        <p style="font-size:0.8rem; color:var(--color-success);">
          Privacidad (Ley 1581): La conversación fue eliminada y nunca se guardó audio crudo.
        </p>

        <!-- Módulo de retroalimentación del servidor sobre su propia sesión -->
        <div
          style="margin-top:1rem; padding:0.9rem; background:var(--color-superficie-alt); border:1px solid var(--color-borde); border-radius:12px;"
        >
          <h4 style="margin:0 0 0.35rem; color:var(--color-primary);">
            ¿Cómo te sentiste con esta sesión?
          </h4>
          <p style="margin:0 0 0.6rem; font-size:0.8rem; color:var(--color-muted);">
            Tu percepción es privada (experiencia de la sesión, no es test clínico) y alimenta tu trayectoria.
          </p>

          <ng-container *ngIf="!retroEnviada(); else retroConfirmada">
            <div style="display:flex; gap:0.4rem; margin-bottom:0.75rem; flex-wrap:wrap;">
              <button
                *ngFor="let op of escalaSentimiento"
                type="button"
                class="btn-secondary"
                [style.background]="sentimiento() === op.valor ? 'var(--color-primary)' : '#fff'"
                [style.color]="sentimiento() === op.valor ? '#fff' : 'var(--color-primary)'"
                style="flex:1; min-width:90px; font-size:0.8rem; padding:0.45rem;"
                (click)="sentimiento.set(op.valor)"
              >
                {{ op.valor }} · {{ op.etiqueta }}
              </button>
            </div>

            <div style="margin-bottom:0.65rem;">
              <strong style="font-size:0.85rem;">Fortalezas que sentiste hoy:</strong>
              <div style="display:flex; flex-wrap:wrap; gap:0.35rem; margin-top:0.3rem;">
                <button
                  *ngFor="let f of opcionesFortalezas"
                  type="button"
                  class="btn-secondary"
                  [style.background]="fortalezasSeleccionadas().includes(f) ? '#DCFCE7' : '#fff'"
                  [style.borderColor]="fortalezasSeleccionadas().includes(f) ? '#15803D' : '#CBD5E1'"
                  style="font-size:0.78rem; padding:0.35rem 0.6rem; min-height:34px;"
                  (click)="alternarFortaleza(f)"
                >
                  {{ fortalezasSeleccionadas().includes(f) ? '✓ ' : '+ ' }}{{ f }}
                </button>
              </div>
            </div>

            <div style="margin-bottom:0.65rem;">
              <strong style="font-size:0.85rem;">Debilidades o aspectos a mejorar:</strong>
              <div style="display:flex; flex-wrap:wrap; gap:0.35rem; margin-top:0.3rem;">
                <button
                  *ngFor="let d of opcionesDebilidades"
                  type="button"
                  class="btn-secondary"
                  [style.background]="debilidadesSeleccionadas().includes(d) ? '#FEF3C7' : '#fff'"
                  [style.borderColor]="debilidadesSeleccionadas().includes(d) ? '#B45309' : '#CBD5E1'"
                  style="font-size:0.78rem; padding:0.35rem 0.6rem; min-height:34px;"
                  (click)="alternarDebilidad(d)"
                >
                  {{ debilidadesSeleccionadas().includes(d) ? '✓ ' : '+ ' }}{{ d }}
                </button>
              </div>
            </div>

            <textarea
              [(ngModel)]="comentarioSesion"
              name="comentarioSesion"
              rows="2"
              placeholder="Comentario opcional sobre cómo te sentiste..."
              style="width:100%; padding:0.55rem; border-radius:8px; border:1px solid #CBD5E1; margin-bottom:0.5rem;"
            ></textarea>

            <button type="button" class="btn-primary" (click)="guardarRetroalimentacion()">
              Guardar mi retroalimentación
            </button>
          </ng-container>

          <ng-template #retroConfirmada>
            <p style="margin:0; color:var(--color-success); font-weight:600; font-size:0.9rem;">
              ✓ ¡Gracias! Tu autoevaluación quedó guardada en tu trayectoria y actualiza el indicador de satisfacción.
            </p>
          </ng-template>
        </div>

        <button type="button" class="btn-secondary" (click)="volverAIniciar()" style="margin-top:0.75rem; width:100%;">
          Volver a iniciar otra práctica
        </button>
      </div>
    </section>
  `,
})
export class SimuladorVozComponent implements OnDestroy {
  sesion = signal<any>(null);
  listaCasos = signal<any[]>([]);
  mensajes = signal<Array<{ rol: string; mensaje: string }>>([]);
  emocion = signal<number>(6);
  ultimoTonoVoz = signal<any>(null);
  resumenVoz = signal<any>(null);
  habilidades = signal<any>(null);
  respuestasSugeridas = signal<string[]>([]);
  evaluacion = signal<any>(null);
  sentimiento = signal<number>(4);
  fortalezasSeleccionadas = signal<string[]>([]);
  debilidadesSeleccionadas = signal<string[]>([]);
  retroEnviada = signal<boolean>(false);
  mostrarConfig = signal<boolean>(false);
  estadoReentrenamiento = signal<string>('');
  cfgPoblacion = 'Persona de sectores sociales LGBTI';
  cfgSituacion = 'persona_alterada';
  cfgCanal: 'presencial' | 'telefonico' | 'chat' = 'presencial';
  cfgEmocion = 7;
  fraseEntrenamiento = '';
  perfilEntrenamiento: 'referente' | 'ansioso' | 'inseguro' = 'referente';
  comentarioSesion = '';

  readonly escalaSentimiento = [
    { valor: 1, etiqueta: 'Muy difícil' },
    { valor: 2, etiqueta: 'Inseguro' },
    { valor: 3, etiqueta: 'Neutral' },
    { valor: 4, etiqueta: 'Tranquilo' },
    { valor: 5, etiqueta: 'Muy seguro' },
  ];

  readonly opcionesFortalezas = [
    'Escucha activa',
    'Calma y paciencia',
    'Seguridad en lo que sé',
    'Lenguaje claro',
    'Enfoque diferencial',
  ];

  readonly opcionesDebilidades = [
    'Ansiedad por cerrar rápido',
    'Duda en el protocolo',
    'Tono de voz elevado',
    'Faltó confirmar comprensión',
  ];
  cargando = signal<boolean>(false);
  modoVivo = signal<boolean>(false);
  segundosRestantes = signal<number>(180);
  borrador = '';
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly api: VozApiService,
    readonly voz: VozService,
  ) {
    this.api.listarCasos().subscribe((casos) => this.listaCasos.set(casos));
    effect(() => {
      this.api.usuarioActivo(); // reinicia la práctica adaptada al nuevo rol/canal
      this.iniciarNuevaSesion();
    });
  }

  volverAIniciar(): void {
    this.iniciarNuevaSesion();
  }

  seleccionarCasoManual(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    if (id) this.iniciarNuevaSesion(id);
  }

  crearYPracticarCiudadano(): void {
    this.api
      .configurarCiudadano({
        poblacion: this.cfgPoblacion,
        situacion: this.cfgSituacion,
        canal: this.cfgCanal,
        emocionInicial: Number(this.cfgEmocion),
        cicloVital: this.cfgPoblacion.includes('mayor') ? '60+' : '29-59',
      })
      .subscribe((nuevoCaso) => {
        this.listaCasos.update((list) => [nuevoCaso, ...list]);
        this.mostrarConfig.set(false);
        this.iniciarNuevaSesion(nuevoCaso.id);
      });
  }

  reentrenarModeloEnVivo(): void {
    if (!this.fraseEntrenamiento.trim()) return;
    this.api
      .reentrenarIA({
        texto: this.fraseEntrenamiento.trim(),
        perfil: this.perfilEntrenamiento,
      })
      .subscribe((res) => {
        this.fraseEntrenamiento = '';
        this.estadoReentrenamiento.set(
          `✓ Modelo reentrenado a ${res.versionModelo} (${res.muestrasTotales} muestras · MSE loss=${res.lossNuevo} · ${res.tiempoMs} ms)`,
        );
      });
  }

  private iniciarNuevaSesion(casoIdManual?: string): void {
    if (this.timer) clearInterval(this.timer);
    this.voz.detenerTodo();
    this.modoVivo.set(false);
    this.evaluacion.set(null);
    this.ultimoTonoVoz.set(null);
    this.resumenVoz.set(null);
    this.habilidades.set(null);
    this.respuestasSugeridas.set([]);
    this.retroEnviada.set(false);
    this.fortalezasSeleccionadas.set([]);
    this.debilidadesSeleccionadas.set([]);
    this.comentarioSesion = '';
    this.sentimiento.set(4);
    this.segundosRestantes.set(180);

    this.api.iniciarPractica(casoIdManual).subscribe((res) => {
      this.sesion.set(res);
      this.emocion.set(res.primerMensaje.emocion ?? 6);
      this.mensajes.set([res.primerMensaje]);
      this.timer = setInterval(() => {
        if (this.segundosRestantes() > 0) {
          this.segundosRestantes.update((s) => s - 1);
        }
      }, 1000);
    });
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.voz.detenerTodo();
  }

  nombreCiudadano(): string {
    const caso = this.sesion()?.caso;
    if (!caso) return 'Ciudadano/a';
    const matchParentesis = (caso.titulo as string)?.match(/\(([^,)]+)/);
    if (matchParentesis?.[1]) return `${matchParentesis[1].trim()} (Ciudadano/a)`;
    return 'Ciudadano/a';
  }

  formatoTiempo(): string {
    const m = Math.floor(this.segundosRestantes() / 60);
    const s = this.segundosRestantes() % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  turnosServidor(): number {
    return this.mensajes().filter((m) => m.rol === 'servidor').length;
  }

  etapaActual(): number {
    if (this.evaluacion()) return 4;
    const t = this.turnosServidor();
    if (t === 0) return 1;
    if (t === 1) return 2;
    return 3;
  }

  progresoPct(): number {
    if (this.evaluacion()) return 100;
    const max = this.sesion()?.caso?.max_turnos ?? 8;
    const t = this.turnosServidor();
    return Math.min(90, Math.max(15, Math.round((t / Math.max(3, max - 2)) * 85)));
  }

  iconoOrbe(): string {
    if (this.cargando() || this.voz.estadoVivo() === 'procesando') return '⏳';
    if (this.voz.estadoVivo() === 'hablando_ciudadano') return '🔊';
    if (this.voz.estadoVivo() === 'escuchando') return '🎙️';
    return '💬';
  }

  etiquetaEstadoVivo(): string {
    if (this.cargando() || this.voz.estadoVivo() === 'procesando') return 'Analizando respuesta y tono de voz...';
    if (this.voz.estadoVivo() === 'hablando_ciudadano') return 'El ciudadano te está respondiendo...';
    if (this.voz.estadoVivo() === 'escuchando') return 'Te escucho (envía automático al pausar)';
    return 'Toca el círculo para hablar en vivo (manos libres)';
  }

  async alternarModoVivo(): Promise<void> {
    if (this.modoVivo()) {
      this.modoVivo.set(false);
      this.voz.detenerTodo();
      return;
    }
    this.modoVivo.set(true);
    const ultimoCiudadano = this.mensajes()[this.mensajes().length - 1];
    if (ultimoCiudadano?.rol === 'ciudadano' && this.mensajes().length === 1) {
      this.voz.hablarCiudadano(ultimoCiudadano.mensaje, this.emocion(), () => {
        if (this.modoVivo()) this.abrirEscuchaAutomatica();
      });
    } else {
      await this.abrirEscuchaAutomatica();
    }
  }

  private async abrirEscuchaAutomatica(): Promise<void> {
    if (!this.modoVivo() || this.evaluacion()) return;
    await this.voz.iniciarCaptura(({ texto, metricasVoz }) => {
      if (texto) {
        this.voz.estadoVivo.set('procesando');
        this.enviarConDatos(texto, metricasVoz);
      } else if (this.modoVivo()) {
        this.abrirEscuchaAutomatica();
      }
    });
  }

  alPresionarEnter(event: Event): void {
    const kb = event as KeyboardEvent;
    if (!kb.shiftKey) {
      kb.preventDefault();
      this.enviarTexto();
    }
  }

  alternarFortaleza(item: string): void {
    this.fortalezasSeleccionadas.update((arr) =>
      arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item],
    );
  }

  alternarDebilidad(item: string): void {
    this.debilidadesSeleccionadas.update((arr) =>
      arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item],
    );
  }

  guardarRetroalimentacion(): void {
    this.api
      .registrarRetroalimentacionSesion({
        cuidador_id: this.api.usuarioActivo(),
        valor: this.sentimiento(),
        momento: 'despues',
        fortalezas: this.fortalezasSeleccionadas(),
        debilidades: this.debilidadesSeleccionadas(),
        comentario: this.comentarioSesion.trim() || undefined,
      })
      .subscribe(() => this.retroEnviada.set(true));
  }

  usarSugerencia(texto: string): void {
    this.respuestasSugeridas.set([]);
    this.enviarConDatos(texto);
  }

  clasePorcentaje(v: number): string {
    if (v >= 70) return 'nota-alta';
    if (v >= 45) return 'nota-media';
    return 'nota-baja';
  }

  clasePuntaje(v: number): string {
    if (v >= 3) return 'nota-alta';
    if (v >= 2) return 'nota-media';
    return 'nota-baja';
  }

  nivelHabilidades(): 'alto' | 'medio' | 'bajo' {
    const hab = this.habilidades();
    if (!hab) return 'medio';
    const vals = Object.values(hab.habilidades) as number[];
    const prom = vals.reduce((a: number, b: number) => a + b, 0) / Math.max(1, vals.length);
    if (prom >= 70 && !hab.alertaAnsiedadSolucionRapida && !hab.alertaInseguridad) return 'alto';
    if (prom >= 45) return 'medio';
    return 'bajo';
  }

  enviarTexto(): void {
    if (!this.borrador.trim()) return;
    const texto = this.borrador.trim();
    this.borrador = '';
    this.enviarConDatos(texto);
  }

  private enviarConDatos(texto: string, metricasVoz?: MetricasVozCapturadas): void {
    const s = this.sesion();
    if (!s) return;
    this.mensajes.update((list) => [...list, { rol: 'servidor', mensaje: texto }]);
    this.cargando.set(true);

    this.api.enviarMensaje(s.sesionId, texto, metricasVoz).subscribe((res) => {
      this.cargando.set(false);
      this.emocion.set(res.ciudadano.emocion);
      if (res.tonoVoz) this.ultimoTonoVoz.set(res.tonoVoz);
      this.respuestasSugeridas.set(res.respuestasSugeridas ?? []);
      this.mensajes.update((list) => [...list, { rol: 'ciudadano', mensaje: res.ciudadano.mensaje }]);

      if (res.ciudadano.termino) {
        this.modoVivo.set(false);
        this.voz.hablarCiudadano(res.ciudadano.mensaje, res.ciudadano.emocion, () => this.cerrar());
        return;
      }

      if (this.modoVivo()) {
        this.voz.hablarCiudadano(res.ciudadano.mensaje, res.ciudadano.emocion, () => {
          if (this.modoVivo()) this.abrirEscuchaAutomatica();
        });
      }
    });
  }

  cerrar(): void {
    const s = this.sesion();
    if (!s || this.cargando()) return;
    // Si el usuario escribió una respuesta pero dio clic directo en "Finalizar y evaluar", la enviamos primero.
    const pendiente = this.borrador.trim();
    if (pendiente) {
      this.borrador = '';
      this.cargando.set(true);
      this.api.enviarMensaje(s.sesionId, pendiente).subscribe({
        next: () => {
          this.cargando.set(false);
          this.ejecutarCierre(s.sesionId);
        },
        error: () => {
          this.cargando.set(false);
          this.ejecutarCierre(s.sesionId);
        },
      });
      return;
    }
    this.ejecutarCierre(s.sesionId);
  }

  private ejecutarCierre(sesionId: string): void {
    this.modoVivo.set(false);
    this.voz.detenerTodo();
    if (this.timer) clearInterval(this.timer);
    this.api.cerrarPractica(sesionId).subscribe((res) => {
      this.resumenVoz.set(res.resumenVoz);
      this.habilidades.set(res.habilidadesDesarrolladas);
      this.evaluacion.set(res.evaluacion);
    });
  }
}
