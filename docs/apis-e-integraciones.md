# APIs e Integraciones — SAVIA (Práctica Confianza)

**Programa:** Cuidadores de la Confianza 2.0 · Secretaría General de la Alcaldía Mayor de Bogotá  
**Estándar de interoperabilidad:** API RESTful sobre HTTPS (`application/json` y `text/csv`, UTF-8)  
**Colección Postman lista para importar:** `docs/SAVIA-Practica-Confianza.postman_collection.json`

---

## 1. Arquitectura de Interoperabilidad

SAVIA expone una **API RESTful modular bajo arquitectura hexagonal (Puertos y Adaptadores)** que desacopla el dominio pedagógico de los canales de consumo (PWA Angular, tableros de BI, sistemas LMS/RR. HH. y proveedores de IA).

```mermaid
flowchart LR
  PWA["PWA Angular 19 (SAVIA)"] -->|REST JSON /api/*| API["API NestJS Hexagonal"]
  PBI["Power BI / Tablero Distrital"] -->|GET /gestion/reporte.csv + /tablero| API
  LMS["Office 365 / LMS / SIDEAP"] -->|POST /import/csv| API
  PM["Postman / Sistemas Externos"] -->|REST HTTPS| API

  API -->|OIDC / RBAC| ENTRA["Microsoft Entra ID"]
  API -->|SQL + SSL + k>=5| PG[("PostgreSQL 16 (Neon)")]
  API -->|JSON Schema Zod| GEM["Google Gemini / Claude"]
```

### Entornos disponibles

| Entorno | Base URL | Estado |
| --- | --- | --- |
| **Producción (Vercel + Neon)** | `https://hackaton-empleabilidad.vercel.app/api` | Activo |
| **Desarrollo local** | `http://localhost:3000` | Local |

---

## 2. Autenticación, Roles (RBAC) y Privacidad (Ley 1581 de 2012)

### Cabeceras de autenticación
- **Producción institucional:** `Authorization: Bearer <JWT_OIDC_ENTRA_ID>` validado contra el tenant de la Alcaldía Mayor de Bogotá (`ver docs/identidad.md`).
- **Modo evaluación / Postman (Hackatón):** cabecera `x-demo-user` con cualquiera de los 3 roles:

| Header `x-demo-user` | Rol en el sistema | Alcance de permisos |
| --- | --- | --- |
| `demo-servidor` | `cuidador` (Servidor Público) | Ruta CUIDA, diagnóstico, simuladores IA (chat/voz), cursos, wiki y consejero IA. |
| `demo-lider` | `lider_entidad` (Líder de Entidad) | KPIs agregados de su entidad (`k >= 5`), asignación de retos y seguimiento con consentimiento. |
| `demo-direccion` | `direccion_calidad` (Dirección Distrital) | Tablero estratégico distrital, auditoría/reentrenamiento IA, aprobación de wiki e ingesta/exportación CSV. |

### Garantías de privacidad por diseño en todos los endpoints
1. **Cero persistencia de conversaciones o audio crudo:** al invocar `POST /practicas/:id/cerrar` o `POST /voz/practicas/:id/cerrar`, la sesión en memoria se destruye inmediatamente; solo se guardan puntajes numéricos (0–4).
2. **Filtro PII en tiempo real:** cédulas, correos y teléfonos se enmascaran antes de enviarse al proveedor de IA.
3. **Anonimización estadística (`k >= 5`):** ningún endpoint de gestión o tablero devuelve promedios de grupos con menos de 5 servidores.

---

## 3. Catálogo de Endpoints RESTful (Referencia Postman)

### 3.1 Salud, Identidad y Consentimiento

| Método | Endpoint | Rol | Descripción |
| --- | --- | --- | --- |
| `GET` | `/salud` | Público | Estado del servicio, proveedor/modelo de IA activo y conexión a PostgreSQL. |
| `GET` | `/usuarios-demo` | Público | Lista los perfiles de demostración y su valor `header` para `x-demo-user`. |
| `GET` | `/yo` | Todos | Retorna perfil del servidor autenticado, entidad, XP y registra acceso activo del día. |
| `POST` | `/yo/consentimiento` | `cuidador` | Registra consentimiento informado de tratamiento de datos (Ley 1581). |

**Ejemplo `GET /salud` (200 OK):**
```json
{
  "estado": "ok",
  "proveedorIA": "gemini",
  "modeloIA": "gemini-3.5-flash-lite",
  "baseDeDatos": "ok"
}
```

---

### 3.2 Simulador IA de Atención Ciudadana (Canal Escrito)

| Método | Endpoint | Rol | Descripción |
| --- | --- | --- | --- |
| `POST` | `/practicas` | Todos | Inicia simulación adaptada al eje más bajo del servidor (opcional `{ "casoId": "..." }`). |
| `POST` | `/practicas/:id/mensajes` | Todos | Envía turno `{ "texto": "..." }`, filtra PII y recibe respuesta y emoción (0–10) del ciudadano IA. |
| `POST` | `/practicas/:id/cerrar` | Todos | Evalúa con rúbrica oficial (Hacer, Contener, Solucionar, Reaccionar), otorga XP y elimina la conversación. |

**Ejemplo `POST /practicas/:id/mensajes`:**
```json
{
  "texto": "Buenos días, comprendo su molestia por la espera. Con gusto revisamos juntos su trámite paso a paso."
}
```

---

### 3.3 Simulador Multimodal por Voz y Redes Neuronales (`/voz`)

| Método | Endpoint | Rol | Descripción |
| --- | --- | --- | --- |
| `GET` | `/voz/ia/estado` | Todos | Telemetría del orquestador anti-alucinación y versión del modelo neuronal (`v2.x`). |
| `GET` | `/voz/casos` | Todos | Catálogo de 27 casos del *Manual de Servicio a la Ciudadanía V3 (Cap. III)*. |
| `POST` | `/voz/practicas` | Todos | Inicia sesión multimodal por voz/texto. |
| `POST` | `/voz/practicas/:id/mensajes` | Todos | Evalúa el mensaje junto con el vector efímero de 6 rasgos prosódicos (`metricasVoz`, sin audio crudo). |
| `POST` | `/voz/practicas/:id/cerrar` | Todos | Retorna evaluación híbrida, resumen de prosodia vocal y perfil de 7 habilidades neuronales. |
| `POST` | `/voz/casos/configurar` | Líder / Dirección | Crea un perfil de ciudadano sintético personalizado en caliente. |
| `POST` | `/voz/ia/reentrenar` | Dirección | Reentrena en línea (`Backpropagation SGD`) la red neuronal de acompañamiento empático. |

**Ejemplo `POST /voz/practicas/:id/mensajes` (con vector prosódico):**
```json
{
  "mensaje": "Pase por favor al módulo preferencial. Tómese su tiempo, le escucho con atención.",
  "metricasVoz": {
    "rmsPromedio": 0.22,
    "picosVolumen": 0,
    "variabilidadTonoHz": 42,
    "palabrasPorMinuto": 128,
    "duracionSegundos": 7.5,
    "relacionSilencio": 0.24
  }
}
```

---

### 3.4 Ruta Formativa CUIDA (4,5 horas · Diagnóstico, Retos, Cápsulas y Cursos)

| Método | Endpoint | Rol | Descripción |
| --- | --- | --- | --- |
| `GET` | `/cuida/resumen` | `cuidador` | Resumen 360°: capacidades (técnicas, socioemocionales, estratégicas), ruta en 5 etapas (10 min + 270 min + certificación), insignias y días activos de racha semanal. |
| `GET` | `/cuida/servidores/:id/resumen` | Líder / Dirección | Consulta individual autorizada (solo si el servidor otorgó consentimiento). |
| `GET` | `/cuida/diagnostico` | `cuidador` | Obtiene los 5 casos balanceados del desafío diagnóstico. |
| `POST` | `/cuida/diagnostico` | `cuidador` | Califica respuestas `{ "respuestas": { "dx-1": 1, ... } }` y recalcula ruta personalizada. |
| `GET` | `/cuida/retos/hoy` | `cuidador` | Obtiene el micro-reto diario. |
| `POST` | `/cuida/retos/responder` | `cuidador` | Registra respuesta `{ "opcion": 1 }` al reto del día. |
| `GET` | `/cuida/capsulas` | `cuidador` | Lista cápsulas interactivas por dimensión. |
| `POST` | `/cuida/capsulas/:id/completar` | `cuidador` | Marca cápsula como completada. |
| `GET` | `/cuida/cursos` | `cuidador` | Catálogo de cursos certificables e insignias. |
| `GET` | `/cuida/cursos/:id` | `cuidador` | Detalle de lección y cuestionario progresivo del curso. |
| `POST` | `/cuida/cursos/:id/responder` | `cuidador` | Califica el curso (`>= 80%` aprueba y otorga insignia). |

---

### 3.5 Wiki Oficial RAG y Consejero IA con Enlaces Institucionales

| Método | Endpoint | Rol | Descripción |
| --- | --- | --- | --- |
| `GET` | `/wiki` | Todos | Lista protocolos oficiales aprobados (`tsvector` español + etiquetas). |
| `GET` | `/wiki/:id` | Todos | Obtiene un protocolo específico por ID. |
| `POST` | `/wiki/preguntar` | Todos | Asistente RAG estricto: responde únicamente con base en protocolos aprobados y cita fuentes. |
| `POST` | `/wiki/consejo` | Todos | Consejero IA para casos reales difíciles: devuelve guía en 4 ejes + enlaces oficiales `.gov.co` verificados (ADRES, Red CADE, SDQS, Secretarías, Unidad para las Víctimas, etc.). |
| `POST` | `/wiki` | Líder / Dirección | Propone un nuevo protocolo en estado `borrador`. |
| `POST` | `/wiki/:id/aprobar` | Dirección | Aprueba y publica un protocolo en el índice RAG. |

**Ejemplo `POST /wiki/consejo`:**
```json
{
  "caso": "Ciudadano víctima del conflicto llega al SuperCADE consultando sobre su EPS porque desconoce su afiliación actual en salud."
}
```

---

### 3.6 Trayectoria, Pulsos y Recordación a 90 días

| Método | Endpoint | Rol | Descripción |
| --- | --- | --- | --- |
| `GET` | `/cuidadores/:id/trayectoria` | `cuidador` | Evolución histórica por eje y racha semanal. |
| `GET` | `/cuidadores/:id/pendientes` | `cuidador` | Retos y repasos espaciados pendientes. |
| `POST` | `/pulsos` | `cuidador` | Registra autopercepción privada de la sesión (`valor` 1–5, `antes` / `despues`). |
| `GET` | `/recordacion/pendiente` | `cuidador` | Obtiene pregunta de recordación a 90 días (Indicador 2 del reto). |
| `POST` | `/recordacion/responder` | `cuidador` | Registra respuesta de recordación espaciada. |

---

### 3.7 Gestión de Entidad, Tablero Distrital e Integraciones de Datos

| Método | Endpoint | Rol | Descripción |
| --- | --- | --- | --- |
| `GET` | `/gestion/entidad` | Líder / Dirección | KPIs de la entidad, avance por canal y brechas críticas (`?canal=presencial\|telefonico\|chat`). |
| `GET` | `/gestion/servidores` | Líder / Dirección | Lista de servidores de la entidad (respeta flag de consentimiento). |
| `GET` | `/gestion/catalogo` | Líder / Dirección | Catálogo de casos y cápsulas disponibles para asignación focalizada. |
| `POST` | `/gestion/asignaciones` | Líder / Dirección | Asigna retos o simulaciones a servidores seleccionados. |
| `GET` | `/gestion/asignaciones` | Líder / Dirección | Seguimiento de cumplimiento de asignaciones. |
| `GET` | `/gestion/distrital` | Dirección | Centro de Inteligencia Distrital: ranking de entidades, alertas y brechas distritales. |
| `GET` | `/tablero` | Líder / Dirección | Los 4 indicadores oficiales del reto (certificación, recordación 90d, evolución y recurrencia) con `k >= 5`. |
| `GET` | `/gestion/reporte.csv` | Dirección | **Integración BI:** descarga CSV ejecutivo para ingesta directa en **Power BI / Excel / Datos Abiertos**. |
| `POST` | `/import/csv?tipo=asistencia\|pruebas` | Dirección | **Integración LMS / Office 365:** importa CSV (`multipart/form-data`, campo `archivo`) desde Teams, Forms o Moodle y emite certificaciones automáticas al completar las 3 sesiones (4,5 h). |

---

## 4. Integraciones Iniciales Incluidas y Probadas

1. **Integración con Google Gemini API (`v1beta` REST) + Failover Multi-Modelo:**
   - Implementada en `backend/src/shared/infrastructure/ia/gemini.cliente.ts` con cabecera segura `x-goog-api-key`, salida estructurada validada con **Zod JSON Schema**, reintento automático ante picos `503/429` (`gemini-3.5-flash-lite` → `gemini-3.5-flash` → `gemini-2.5-flash-lite`) y respaldo determinista offline.
2. **Integración con Power BI / Analítica Institucional (`GET /gestion/reporte.csv`):**
   - Conector web directo desde Power BI Desktop (*Obtener datos → Web → URL `https://hackaton-empleabilidad.vercel.app/api/gestion/reporte.csv`* con header `x-demo-user: demo-direccion` o token Entra ID).
3. **Integración con LMS Externo / Microsoft Office 365 (`POST /import/csv`):**
   - Ingesta validada de archivos CSV exportados de Microsoft Forms / Teams Attendance (`db/seed/ejemplos/`) para cruzar asistencia a las 3 sesiones de 90 minutos con el progreso práctico en SAVIA.
4. **Enrutamiento a Portales Oficiales del Estado (`extraerEnlacesInstituciones`):**
   - Interoperabilidad referencial verificada con portales `.gov.co` (ADRES BDUA, Red CADE, Bogotá Te Escucha SDQS, Unidad para las Víctimas, Registraduría, Sisbén y Secretarías Distritales).

---

## 5. Cómo Probar la Integración en Postman o Terminal

### En Postman
1. Abre **Postman** → clic en **Import**.
2. Selecciona `docs/SAVIA-Practica-Confianza.postman_collection.json`.
3. Ejecuta primero `01 · Salud -> GET /salud` y luego cualquier flujo (`02`, `03`, `04`, `05`, `06` o `07`). Los scripts de la colección guardan automáticamente `{{practicaId}}` y `{{sesionVozId}}`.

### Prueba rápida por `curl`
```bash
# 1. Healthcheck de interoperabilidad (IA + Base de datos Neon)
curl https://hackaton-empleabilidad.vercel.app/api/salud

# 2. Consejero IA con enlaces institucionales verificados (ADRES)
curl -X POST https://hackaton-empleabilidad.vercel.app/api/wiki/consejo \
  -H "Content-Type: application/json" \
  -H "x-demo-user: demo-servidor" \
  -d '{"caso":"Ciudadano víctima del conflicto consulta sobre su EPS y desconoce su afiliación actual."}'

# 3. Exportación CSV para Power BI (Dirección Distrital)
curl https://hackaton-empleabilidad.vercel.app/api/gestion/reporte.csv \
  -H "x-demo-user: demo-direccion"
```
