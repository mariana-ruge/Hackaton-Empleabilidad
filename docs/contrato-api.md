# Contrato Único de API — Práctica Confianza (Bloque 0)

Todos los endpoints aceptan el header `x-demo-user` en el hackatón (`demo-servidor`, `demo-lider`, `demo-direccion`). En producción se valida el token OIDC de Microsoft Entra ID.

| Método | Ruta | Rol mínimo | Descripción |
|---|---|---|---|
| `GET` | `/salud` | Público | Estado del servicio y proveedor de IA activo (`claude` o `demo`) |
| `GET` | `/yo` | Autenticado | Perfil del servidor, entidad y nivel de trayectoria |
| `POST` | `/practicas` | Cuidador | Crea sesión efímera con el caso del día recomendado y primer mensaje |
| `POST` | `/practicas/:id/mensajes` | Cuidador | Envía turno del servidor (pasa por Filtro PII) y devuelve respuesta + ánimo (0–10) |
| `POST` | `/practicas/:id/cerrar` | Cuidador | Evalúa con Juez Híbrido (Lenguaje Claro + Claude Temp 0), guarda puntajes y **borra la conversación** |
| `GET` | `/cuidadores/:id/trayectoria` | Cuidador | Línea de tiempo, promedio por eje, constancia semanal y percentil privado |
| `GET` | `/cuidadores/:id/pendientes` | Cuidador | Caso del día y chequeo de recordación a 90 días pendiente |
| `POST` | `/pulsos` | Cuidador | Registra pulso de experiencia (1–5, antes/después) para Indicador 1 |
| `POST` | `/recordacion/responder` | Cuidador | Registra respuesta de repaso a 90 días para Indicador 3 |
| `GET` | `/wiki` | Cuidador | Lista entradas aprobadas del wiki |
| `POST` | `/wiki/preguntar` | Cuidador | Asistente RAG estricto sobre documentos aprobados con citas |
| `GET` | `/tablero?entidad=` | Líder / Dirección | 4 indicadores oficiales, k-anonimidad (≥ 5), eje más débil y recomendación de próxima sesión |
| `GET` | `/casos` | Líder / Dirección | Lista casos en estado borrador y aprobado |
| `POST` | `/import/csv` | Dirección | Carga validada de asistencia o pruebas de conocimiento por CSV |
