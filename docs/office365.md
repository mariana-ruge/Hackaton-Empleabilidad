# Integración con Microsoft 365

## Pestaña de Teams

La PWA ya es móvil primero y funciona dentro de un iframe. Para publicarla como pestaña personal:

1. Crear el manifiesto de la app de Teams (`manifest.json`) con una `staticTab` que apunte a `https://practica-confianza.example.gov.co/` y el dominio en `validDomains`.
2. Inicio de sesión único con `@microsoft/teams-js` (`authentication.getAuthToken`) e intercambio *on-behalf-of* en el backend, sobre el mismo registro de Entra ID ([identidad.md](identidad.md)).
3. Publicar en el catálogo de la organización desde el Centro de administración de Teams.

## Recordatorios

- **Caso del día:** una notificación de actividad (Graph `teamwork/sendActivityNotification`) o un mensaje de un bot con enlace profundo a `/practicar`.
- **Repaso de 90 días:** mismo mecanismo, cuando `/recordacion/pendiente` tenga una pregunta.
- Frecuencia máxima sugerida: 2 por semana, para no saturar.

## Datos de asistencia

Si las sesiones del programa se registran en Microsoft Forms o en una lista de SharePoint, se exportan como CSV y se cargan en `POST /import/csv?tipo=asistencia`. No se asume ninguna API de otros sistemas; la carga por CSV es el contrato.
