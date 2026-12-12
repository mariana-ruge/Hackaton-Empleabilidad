# Práctica Confianza — Cuidadores de la Confianza 2.0

Solución tecnológica para acompañar y fortalecer en el día a día las habilidades técnicas, socioemocionales y estratégicas de los servidores públicos de Bogotá, cerrando la brecha de seguimiento entre sesiones y midiendo el desempeño con el **Agente Cuidador (Claude + Reglas Deterministas)**.

## Arquitectura (Hexagonal + Monolito Modular)

- **`backend/`**: API NestJS con arquitectura hexagonal (`domain`, `application`, `infrastructure`), puerto `ProveedorIAPort` con adaptadores para **Anthropic Claude** (`IA_PROVEEDOR=claude`) y modo simulado determinista (`IA_PROVEEDOR=demo`).
- **`frontend/`**: App Angular 17+ PWA móvil primero (WCAG 2.1 AA), lista para pestaña de Microsoft Teams.
- **`content/`**: Casos reales (5 fichas JSON), rúbrica versionada, wiki aprobado, preguntas de recordación a 90 días y prompts versionados como datos.
- **`db/`**: DDL PostgreSQL con `tsvector` en español, consultas SQL de los 4 indicadores oficiales con k-anonimidad ($k \ge 5$) y generador Python de datos sintéticos.
- **`k8s/`** y **`docs/`**: Manifiestos de Kubernetes, contrato único de API, arquitectura y privacidad (Ley 1581).

## Arranque rápido (desarrollo local)

```powershell
# 1. Configurar variables de entorno
Copy-Item .env.example .env

# 2. Instalar dependencias y probar el backend (funciona de inmediato en modo demo o con Claude)
cd backend
npm install
npm test
npm run start:dev
```

Para usar **Claude**, configura en `.env`:
```env
IA_PROVEEDOR=claude
ANTHROPIC_API_KEY=sk-ant-...
CLAUDE_MODEL=claude-sonnet-4-20250514
```

Para levantar todo con Docker:
```powershell
docker compose up --build
```

## Usuarios demo (header `x-demo-user`)
- `demo-servidor`: Camila Rojas (Servidora SuperCADE — Red CADE)
- `demo-lider`: Carlos Méndez (Enlace de Servicio — Movilidad)
- `demo-direccion`: Laura Gómez (Dirección Distrital de Calidad)
