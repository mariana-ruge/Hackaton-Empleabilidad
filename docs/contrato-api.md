# Contrato de API — Práctica Confianza

Base: `/api` detrás de nginx o del proxy de Angular (el prefijo se quita antes de llegar al backend, que expone las rutas sin `/api`).

**Identidad (hackatón):** header `x-demo-user` con `demo-servidor` (id 1), `demo-lider` (201), `demo-direccion` (202) o un id numérico de cuidador. En producción se valida el token de Microsoft Entra ID ([identidad.md](identidad.md)).

**Errores:** `{ "error": "<código>", "mensaje": "<texto para la persona>" }` con `400 datos_invalidos`, `403 sin_permiso`, `404 no_encontrado`, `422 regla_negocio`.

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| `GET` | `/salud` | Público | Estado, proveedor de IA (`demo` o `claude:<modelo>`) y base de datos |
| `GET` | `/usuarios-demo` | Público | Usuarios del login simulado |
| `GET` | `/yo` | Todos | Perfil, entidad, XP. Registra un evento `acceso` diario (Indicador 4) |
| `POST` | `/yo/consentimiento` | Todos | Acepta el tratamiento de datos (Ley 1581). Requerido para practicar |
| `POST` | `/practicas` | Cuidador | `{ casoId? }` → caso recomendado por el eje más débil, primer mensaje, ánimo (0–10), `duracionSeg`, `maxTurnos` |
| `POST` | `/practicas/:id/mensajes` | Cuidador | `{ texto }` → respuesta del ciudadano, ánimo, `termino`, `motivo`, `datosPersonalesFiltrados` |
| `POST` | `/practicas/:id/cerrar` | Cuidador | Evalúa con la rúbrica, aplica topes de lenguaje claro, calcula XP, guarda puntajes y **borra la conversación** |
| `GET` | `/cuidadores/:id/trayectoria` | Cuidador (propio) | Nivel, XP por eje, racha, brechas, recomendación, certificación, percentil privado, meta colectiva, línea de tiempo |
| `GET` | `/cuidadores/:id/pendientes` | Cuidador (propio) | Caso del día y pregunta de recordación pendiente |
| `POST` | `/pulsos` | Cuidador | `{ valor: 1-5, momento: antes\|despues }` (Indicador 1) |
| `GET` | `/recordacion/pendiente` | Cuidador | Pregunta de repaso si pasaron 90 días desde una sesión del programa |
| `POST` | `/recordacion/responder` | Cuidador | `{ pregunta_id, respuesta }` → `{ correcta, opcionCorrecta, fuente }` (Indicador 3) |
| `GET` | `/wiki` | Todos | Documentos aprobados (`?todos=1` incluye borradores para líderes y Dirección) |
| `GET` | `/wiki/:id` | Todos | Un documento |
| `POST` | `/wiki/preguntar` | Todos | `{ pregunta }` → respuesta solo con documentos aprobados, con fuentes; si no hay cobertura, lo dice. No guarda el texto de la pregunta |
| `POST` | `/wiki/consejo` | Todos | `{ caso }` (10–2000 caracteres) → consejo para un caso difícil por los 4 ejes: `resumen, hacer, contener, solucionar, reaccionar, frase_sugerida, evitar[], fuentes[], datos_ocultados`. Filtra datos personales; los datos de trámite salen solo del wiki aprobado. No guarda el texto; registra un evento `consejo` (no cuenta en el Indicador 4) |
| `POST` | `/wiki` | Líder / Dirección | Crea un documento en borrador |
| `POST` | `/wiki/:id/aprobar` | Dirección | Aprueba un documento |
| `GET` | `/tablero?periodo=AAAA-MM&entidad=` | Líder / Dirección | 4 indicadores, avance de certificación vs umbral, ejes, eje más débil, recomendación, ranking. k-anonimidad ≥ 5. El líder solo ve su entidad |
| `GET` | `/casos` | Líder / Dirección | Casos en borrador y aprobados |
| `POST` | `/casos` | Líder / Dirección | `{ ficha, prueba: { buena[], mala[] } }` → crea en borrador y corre la prueba |
| `POST` | `/casos/:id/probar` | Líder / Dirección | Prueba "respuesta buena vs mala": aprueba si la buena supera a la mala por ≥ 6 puntos |
| `POST` | `/casos/:id/aprobar` | Dirección | Aprueba el caso si pasa la prueba |
| `POST` | `/import/csv?tipo=asistencia\|pruebas` | Dirección | `multipart/form-data`, campo `archivo`. Columnas `cuidador_id,fecha,curso_id[,puntaje]`. Certifica al completar 3 sesiones en el año |
| `GET` | `/cuida/resumen` | Cuidador (con consentimiento) | Todo lo de las páginas del servidor: perfil, capacidades (inicial, actual = 0,4 × diagnóstico + 0,6 × últimas 5 prácticas, nivel), evolución de 4 meses, ruta de 5 etapas, habilidades, insignias, racha semanal, horas estimadas, certificaciones, línea de tiempo y retos asignados pendientes |
| `GET` | `/cuida/servidores/:id/resumen` | Él mismo, su líder (misma entidad) o Dirección; solo con consentimiento | El mismo resumen de un servidor (solo puntajes, nunca conversaciones) |
| `GET` | `/cuida/diagnostico` | Cuidador | 12 preguntas (4 por dimensión), sin puntaje |
| `POST` | `/cuida/diagnostico` | Cuidador | `{ respuestas: { [preguntaId]: opcion } }` → capacidades por dimensión, global y nivel |
| `GET` | `/cuida/retos/hoy` | Cuidador | Reto del día (el mismo durante el día UTC) y, si ya lo respondió, el resultado |
| `POST` | `/cuida/retos/responder` | Cuidador | `{ retoId, opcion }` → `{ correcta, correctaIndice, explicacion, fuente }`. Una respuesta por día |
| `GET` | `/cuida/capsulas` | Cuidador | Cápsulas de microaprendizaje con `completada` |
| `POST` | `/cuida/capsulas/:id/completar` | Cuidador | Marca la cápsula como completada |
| `GET` | `/cuida/cursos` | Cuidador | Los 12 cursos de formación y protocolo con su estado: `aprobado`, `mejor` (%), `intentos`, `fechaInsignia` |
| `GET` | `/cuida/cursos/:id` | Cuidador | Lección y preguntas del curso, sin la respuesta correcta |
| `POST` | `/cuida/cursos/:id/responder` | Cuidador | `{ respuestas: (number\|null)[] }` → `{ aciertos, total, porcentaje, aprobado, insigniaNueva, detalle[] }`. Se aprueba con 80 % (4 de 5) y se obtiene la insignia; se puede repetir. Registra un evento `curso` |
| `GET` | `/gestion/entidad?entidad=&canal=` | Líder / Dirección | KPIs de la entidad, avance por canal y brechas por dimensión (k ≥ 5). El líder siempre ve la suya |
| `GET` | `/gestion/servidores?entidad=` | Líder / Dirección | Servidores con consentimiento: seudónimo, cargo, canal, avance, nivel, brecha principal, retos pendientes |
| `GET` | `/gestion/catalogo` | Líder / Dirección | Casos aprobados y cápsulas que se pueden asignar |
| `POST` | `/gestion/asignaciones` | Líder / Dirección | `{ cuidadorIds[], tipo: caso\|capsula, refId }` → `{ asignadas, omitidas, titulo }`. Omite a quien no dio consentimiento o es de otra entidad |
| `GET` | `/gestion/asignaciones?entidad=` | Líder / Dirección | Seguimiento: cumplida cuando hay una práctica del caso o la cápsula completada después de asignarla |
| `GET` | `/gestion/distrital` | Dirección | KPIs distritales, ranking por % de certificación con estado (Óptimo / En meta / Acompañamiento), alertas, brechas distritales y certificados por mes |
| `GET` | `/gestion/reporte.csv` | Líder / Dirección | Reporte ejecutivo CSV, una fila por entidad (el líder solo recibe la suya) |

## Simulador por voz (`/voz`)

Aporte de Mariana. Corre en memoria con sus 27 casos (`content/casos/casos.json`), sus prompts (`content/prompts/voz/`) y sus modelos MLP (perfil adaptativo, tono de voz, habilidades de acompañamiento), detrás del orquestador con guardas anti-alucinación. IA: Gemini si `IA_PROVEEDOR=gemini`, Claude si `IA_PROVEEDOR=claude`, si no reglas demo. No escribe en Postgres.

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/voz/casos` | Los 27 casos del simulador por voz |
| `POST` | `/voz/casos/configurar` | Crea un ciudadano a la medida (población, situación, canal, emoción) |
| `POST` | `/voz/ia/reentrenar` | Reentrena en caliente el modelo de habilidades con una frase etiquetada |
| `GET` | `/voz/ia/estado` · `/voz/salud` | Estado de los modelos y telemetría de la IA |
| `POST` | `/voz/practicas` | `{ casoId? }` → sesión, caso y primer mensaje |
| `POST` | `/voz/practicas/:id/mensajes` | `{ mensaje, metricasVoz? }` → respuesta del ciudadano, tono de voz, sugerencias |
| `POST` | `/voz/practicas/:id/cerrar` | Evaluación híbrida y perfil de acompañamiento |
| `POST` | `/voz/pulsos` | Autoevaluación del servidor después de la práctica |
