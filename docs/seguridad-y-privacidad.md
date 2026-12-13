# Seguridad y privacidad (Ley 1581 de 2012)

## Qué se guarda y qué no

| Dato | ¿Se guarda? | Dónde / cuánto tiempo |
|---|---|---|
| Texto de la conversación de práctica | **No** | Solo en memoria mientras dura (máx. 15 min); se borra al cerrar, incluso si la evaluación falla |
| Puntajes por eje, XP, caso, fecha | Sí | Tabla `practica`, para la trayectoria y agregados |
| Pregunta al asistente del wiki | **No** | Solo se registra que hubo una consulta y qué documentos se citaron |
| Pulso (1–5), respuestas de recordación | Sí | Para los indicadores 1 y 3 |
| Asistencia y pruebas (CSV) | Sí | Eventos con id de cuidador, curso y fecha |

## Controles

- **Consentimiento explícito** antes de la primera práctica (`POST /yo/consentimiento`).
- **Minimización ante la IA:** filtro de datos personales (correo, celular, teléfono, cédula, nombres tras "me llamo", "soy", "señor/a"...) antes de cualquier llamada. Los casos son ficticios.
- **k-anonimidad ≥ 5:** el tablero no muestra ningún grupo de menos de 5 personas; el ranking solo incluye entidades con 5 o más cuidadores.
- **Datos individuales solo para su dueño:** la trayectoria y los pendientes de un cuidador solo los ve él mismo. Los líderes ven agregados de su entidad; los nombres de otras entidades se ocultan.
- **Roles en el servidor** (`@Roles`), no solo en la interfaz.
- **Entrada validada** con zod en todos los endpoints; límites de tamaño en textos y CSV (5 MB, 20 000 filas).
- **Prompt injection:** el texto del servidor va delimitado y escapado; el ciudadano simulado ignora pedidos de "salirse del papel" y el asistente solo puede citar documentos que se le entregaron (se valida en código).
- **Secretos** fuera del repositorio (`.env`, Kubernetes Secret o Key Vault).
- **Contenedores** sin root, sistema de archivos de solo lectura en el backend.

## Pendiente para producción

- Reemplazar `x-demo-user` por Entra ID ([identidad.md](identidad.md)).
- Política de retención y borrado de puntajes y eventos (propuesta: 3 años).
- Evaluación de impacto y registro de la base ante la SIC si aplica.
- Revisar con el área jurídica el uso de un proveedor de IA externo; el modo demo permite operar sin él.
