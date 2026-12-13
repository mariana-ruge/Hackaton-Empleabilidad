# Práctica Confianza — Cuidadores de la Confianza 2.0

App móvil primero para que los servidores públicos de Bogotá practiquen la atención al ciudadano en 3 minutos con un ciudadano simulado por IA. Reciben retroalimentación por rúbrica, ven su trayectoria y consultan un wiki con un asistente que cita sus fuentes. La Dirección de Calidad ve los 4 indicadores oficiales sin hacer cálculos a mano.

> Datos 100 % sintéticos. El frontend es provisional y se ajustará a los mockups ([design/](design/README.md)).

## Arranque rápido

Requiere Docker Desktop.

```powershell
Copy-Item .env.example .env
docker compose up --build
```

- App: http://localhost:4200
- API: http://localhost:3000/salud

Si ya tienes un PostgreSQL en el puerto 5432, cambia `DB_PORT` en `.env` (por ejemplo, `5442`).

En la pantalla de entrada se elige el rol: **Servidor / Cuidador**, **Líder de entidad** o **Dirección de Calidad**. Guion de la demo en [docs/pitch/guion-demo.md](docs/pitch/guion-demo.md).

### Con Claude

Por defecto `IA_PROVEEDOR=demo`: reglas deterministas, sin red. Para usar Claude (`claude-opus-5-5`), en `.env`:

```env
IA_PROVEEDOR=claude
ANTHROPIC_API_KEY=...
```

Si Claude falla o rechaza una respuesta, responde el modo demo; la práctica no se interrumpe.

## Desarrollo sin Docker para la app

```powershell
docker compose up -d db
cd backend; npm install; npm test; npm run start:dev
```

```powershell
cd frontend; npm install; npm start
```

El frontend usa `proxy.conf.json` para enviar `/api` a `localhost:3000`.

## Estructura

| Carpeta | Contenido |
|---|---|
| `backend/` | API NestJS, monolito modular hexagonal ([arquitectura](docs/arquitectura.md)) |
| `frontend/` | Angular 19 PWA |
| `content/` | Casos, rúbrica, wiki aprobado, preguntas de recordación, reglas y prompts (contenido como datos) |
| `db/` | Esquema, consultas de los indicadores, generador de datos sintéticos y verificación con pandas |
| `k8s/`, `.github/` | Manifiestos de Kubernetes y CI |
| `docs/` | [Contrato de API](docs/contrato-api.md), [privacidad](docs/seguridad-y-privacidad.md), [identidad](docs/identidad.md), [Azure](docs/azure.md), [Microsoft 365](docs/office365.md) |
| `scripts/` | Regenerar datos y verificar indicadores |

## Calidad

- `cd backend; npm test`: flujo de práctica, evaluador (la respuesta buena supera a la mala por ≥ 6 puntos en los 5 casos), filtro de datos personales, manipulación, borrado de conversaciones, XP y selección de caso.
- `.\scripts\verificar-indicadores.ps1`: recalcula los indicadores con pandas y los compara con el SQL del tablero.
