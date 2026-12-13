# Arquitectura

Monolito modular en NestJS con arquitectura hexagonal por módulo, frontend Angular (PWA, móvil primero) y PostgreSQL. Un solo despliegue, fácil de operar para una entidad pública; los módulos pueden separarse después si hace falta.

```mermaid
flowchart LR
  subgraph Navegador / Teams
    W[Angular PWA]
  end
  W -- /api --> N[nginx / Ingress]
  N --> B[API NestJS]
  B --> P[(PostgreSQL 16)]
  B -. opcional .-> C[Claude API]
  B --> M[Conversaciones en memoria<br/>TTL 15 min, se borran al cerrar]
  CSV[CSV asistencia / pruebas] --> B
  CT[content/: casos, rúbrica, wiki, prompts, reglas] --> B
```

## Módulos del backend

| Módulo | Responsabilidad |
|---|---|
| `practica` | Ciudadano simulado, evaluador por rúbrica, filtro de datos personales, lenguaje claro, XP |
| `trayectoria` | Línea de tiempo, brechas por eje, recomendación, certificación, percentil, pulsos |
| `recordacion` | Pregunta de repaso a los 90 días (Indicador 3) |
| `wiki` | Documentos aprobados, búsqueda de texto completo en español, asistente con citas |
| `tablero` | 4 indicadores oficiales con k-anonimidad, eje más débil, ranking de entidades |
| `casos-admin` | Alta de casos en borrador y prueba "buena vs mala" antes de aprobar |
| `importacion` | Carga validada de CSV de asistencia y pruebas; certificación automática |

Cada módulo tiene `domain/` (reglas puras, puertos), `application/` (casos de uso) e `infrastructure/` (Postgres, HTTP, IA). Las reglas de negocio se prueban sin base de datos ni red (`backend/test`).

## IA: Claude con respaldo determinista

- `IA_PROVEEDOR=demo`: ciudadano, evaluador y asistente basados en reglas. Sin red, repetibles. Es el modo de la demo y el respaldo.
- `IA_PROVEEDOR=claude`: SDK oficial `@anthropic-ai/sdk`, modelo `claude-opus-5-5` (configurable con `CLAUDE_MODEL`), salida estructurada validada con zod y *fallbacks* del lado del servidor ante rechazos. Un reintento y, si falla, el modo demo responde. La práctica nunca se cae por la IA.
- Consistencia del evaluador: rúbrica con anclas por nivel, salida estructurada y topes calculados en código (lenguaje claro, rango 0–4). Opus 5.5 no acepta `temperature`, así que no se usa "temperatura 0".
- La IA nunca ve datos personales: el filtro quita correos, celulares, cédulas y nombres antes de enviar el texto.

## Datos

- SQL de los indicadores en `db/queries/`: una sola fuente que usa el backend y que `db/verify/verificar.py` recalcula con pandas.
- Datos sintéticos (`db/generator/generar.py`, semilla 42) con fechas relativas a hoy, para que la demo siempre tenga datos del mes anterior.
- Contenido como datos (`content/`): casos, rúbrica versionada, wiki aprobado, prompts y reglas. Al arrancar se sincroniza con la base.
