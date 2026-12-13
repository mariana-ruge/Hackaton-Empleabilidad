# SAVIA — Cuidadores de la Confianza 2.0

Plataforma de formación adaptativa, simulación con IA y analítica institucional para fortalecer el servicio a la ciudadanía en la **Secretaría General de la Alcaldía Mayor de Bogotá**.

Permite a los servidores públicos diagnosticar sus capacidades, avanzar en su **ruta de aprendizaje por modalidad y dimensión** (malla curricular de 6 módulos y sesiones sincrónicas), practicar atención ciudadana por texto o voz con un ciudadano simulado por IA, consultar protocolos oficiales con asistente RAG y medir el avance por entidad y a nivel distrital respetando privacidad por diseño (Ley 1581, anonimato `k ≥ 5` y datos 100 % sintéticos).

- **Demo en producción:** https://hackaton-empleabilidad.vercel.app/

## Equipo desarrollador

| Integrante | Rol | Contacto |
|---|---|---|
| **David Santiago Lugo Corredor** | Líder | santilugocorre2016@gmail.com |
| **Mariana Ruge Vargas** | Integrante del equipo | marianaruge1507@gmail.com |
| **Diana Mora** | Integrante del equipo | lizeth.mora@hotmail.com |

---

## Tabla de contenidos

1. [Requisitos previos y dependencias](#1-requisitos-previos-y-dependencias)
2. [Paso 1: Clonar el repositorio](#2-paso-1-clonar-el-repositorio)
3. [Paso 2: Configurar variables de entorno (`.env`)](#3-paso-2-configurar-variables-de-entorno-env)
4. [Opción A: Cómo correr el proyecto CON Docker](#4-opción-a-cómo-correr-el-proyecto-con-docker)
5. [Opción B: Cómo correr el proyecto SIN Docker](#5-opción-b-cómo-correr-el-proyecto-sin-docker)
6. [Roles de prueba en la aplicación](#6-roles-de-prueba-en-la-aplicación)
7. [Pruebas, compilación e integraciones API (Postman)](#7-pruebas-compilación-e-integraciones-api-postman)
8. [Estructura del proyecto](#8-estructura-del-proyecto)

---

## 1. Requisitos previos y dependencias

Dependiendo de cómo prefieras ejecutar el proyecto, necesitas:

- **CON Docker:** `Git` + `Docker Desktop` (Windows/macOS) o `Docker Engine + Compose plugin` (Linux).
- **SIN Docker:** `Git` + `Node.js 20 LTS+` (`npm 10+`) + una base de datos **PostgreSQL 15+** (en la nube con **Neon Postgres** o instalada localmente).
- **Proveedor de IA (opcional, intercambiable):** puedes conectar **Google Gemini** (`GEMINI_API_KEY`) o **Anthropic Claude** (`ANTHROPIC_API_KEY`), usar detección automática (`IA_PROVEEDOR=auto`) o correr 100 % sin llaves con el motor determinista local (`IA_PROVEEDOR=demo`).

### Instalación rápida de herramientas base por sistema operativo (opcional)

**Windows (PowerShell con Winget):**
```powershell
winget install Git.Git OpenJS.NodeJS.LTS
# Opcional si vas a usar contenedores:
winget install Docker.DockerDesktop
```

**macOS (Terminal con Homebrew):**
```zsh
brew install git node@20
# Opcional si vas a usar contenedores o Postgres local:
brew install --cask docker
brew install postgresql@16
```

**Linux (Ubuntu / Debian):**
```bash
sudo apt update && sudo apt install -y git curl postgresql postgresql-contrib
# Node.js 20 LTS (NodeSource):
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs
# Opcional Docker + Compose:
sudo apt install -y docker.io docker-compose-v2
```

### Dependencias del proyecto (se instalan con `npm install`)
- **Backend (`backend/package.json`):** NestJS 11 (`@nestjs/core`, `@nestjs/common`, `@nestjs/platform-express`), `pg` (PostgreSQL), `zod` (validación de esquemas), `exceljs` (reportes ejecutivos `.xlsx`), `@anthropic-ai/sdk` y cliente nativo de **Google Gemini**, `tsx` y `vitest`.
- **Frontend (`frontend/package.json`):** Angular 19 (`@angular/core`, `@angular/router`, `@angular/forms`, `@angular/build`, `@angular/cli`) y `rxjs`.

---

## 2. Paso 1: Clonar el repositorio

Ejecuta el comando correspondiente a tu sistema operativo:

**Windows (PowerShell o CMD) / macOS / Linux:**
```bash
git clone https://github.com/mariana-ruge/Hackaton-Empleabilidad.git
cd Hackaton-Empleabilidad
```

---

## 3. Paso 2: Configurar variables de entorno (`.env`)

Crea tu archivo `.env` en la raíz del proyecto copiando la plantilla `.env.example`:

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
notepad .env
```

**Windows (CMD):**
```cmd
copy .env.example .env
notepad .env
```

**macOS:**
```zsh
cp .env.example .env
open -e .env
```

**Linux:**
```bash
cp .env.example .env
nano .env
```

Ajusta los valores principales en `.env`. SAVIA soporta indistintamente **Google Gemini** o **Anthropic Claude** para el simulador (texto y voz), el evaluador por rúbrica, el asistente RAG y el consejero de casos difíciles:

```env
# --- Proveedor de IA: gemini | claude | auto | demo ---
# - gemini: usa Google Gemini (con failover automático entre modelos y respaldo demo).
# - claude: usa Anthropic Claude (con respaldo automático al modo demo).
# - auto:   elige Gemini si hay GEMINI_API_KEY; si no, Claude si hay ANTHROPIC_API_KEY; si no, demo.
# - demo:   reglas deterministas locales, funciona 100 % sin internet ni API keys.
IA_PROVEEDOR=auto

# Opción 1: Usar Google Gemini
GEMINI_API_KEY=TU_API_KEY_DE_GEMINI
GEMINI_MODEL=gemini-3.5-flash-lite

# Opción 2: Usar Anthropic Claude
ANTHROPIC_API_KEY=TU_API_KEY_DE_CLAUDE
CLAUDE_MODEL=claude-opus-5-5

# --- API ---
PORT=3000
CORS_ORIGIN=http://localhost:4200

# --- Base de datos (usada cuando corres SIN Docker) ---
# Ejemplo con PostgreSQL local:
DATABASE_URL=postgresql://practica:practica_dev@localhost:5432/practica_confianza
# Ejemplo con Neon Postgres / nube (con SSL):
# DATABASE_URL=postgresql://usuario:clave@ep-ejemplo.us-east-1.aws.neon.tech/neondb?sslmode=require
```

> **Nota:** Puedes configurar **Google Gemini** (`IA_PROVEEDOR=gemini`), **Anthropic Claude** (`IA_PROVEEDOR=claude`) o dejar `IA_PROVEEDOR=auto` con cualquiera de las dos llaves. Si no cuentas con API key o falla la conexión, el sistema cae de forma transparente en `IA_PROVEEDOR=demo` para que la experiencia nunca se interrumpa.

---

## 4. Opción A: Cómo correr el proyecto CON Docker

Docker levanta automáticamente **PostgreSQL 16** (con esquema y semillas), el **Backend NestJS** (`:3000`) y el **Frontend Angular con Nginx** (`:4200`).

### Levantar los servicios

**Windows (PowerShell / CMD) y macOS:**
*(Asegúrate de tener **Docker Desktop** abierto antes de correr el comando)*
```bash
docker compose up --build
```

**Linux:**
```bash
sudo systemctl start docker
docker compose up --build
```

### Abrir la aplicación
- **Aplicación Web (Frontend):** http://localhost:4200
- **Salud del API:** http://localhost:3000/salud

> **¿El puerto `5432` ya está ocupado en tu equipo?**
> Cambia `DB_PORT=5442` en `.env` y vuelve a ejecutar `docker compose up --build`.

### Detener o reiniciar contenedores (Windows / macOS / Linux)
```bash
# Detener contenedores conservando los datos
docker compose down

# Detener y reiniciar la base de datos desde cero (elimina el volumen pgdata)
docker compose down -v
```

---

## 5. Opción B: Cómo correr el proyecto SIN Docker

Si no usas Docker, puedes correr el backend y el frontend directamente con Node.js.

### 5.1. Preparar la base de datos PostgreSQL

Elige **una** de estas dos alternativas para `DATABASE_URL` en tu `.env`:

1. **En la nube con Neon Postgres (recomendado, sin instalar motor local):**
   Pega tu cadena `postgresql://...?sslmode=require` en `DATABASE_URL`.
2. **PostgreSQL local en tu equipo:** crea el usuario y la base vacía según tu sistema operativo:

   **Windows (PowerShell con `psql` en PATH):**
   ```powershell
   psql -U postgres -c "CREATE USER practica WITH PASSWORD 'practica_dev';"
   psql -U postgres -c "CREATE DATABASE practica_confianza OWNER practica;"
   ```

   **macOS (Homebrew):**
   ```zsh
   brew services start postgresql@16
   psql postgres -c "CREATE USER practica WITH PASSWORD 'practica_dev';"
   psql postgres -c "CREATE DATABASE practica_confianza OWNER practica;"
   ```

   **Linux:**
   ```bash
   sudo systemctl start postgresql
   sudo -u postgres psql -c "CREATE USER practica WITH PASSWORD 'practica_dev';"
   sudo -u postgres psql -c "CREATE DATABASE practica_confianza OWNER practica;"
   ```

> **Inicialización automática:** Al iniciar, el backend crea automáticamente las tablas, semillas del programa y contenidos (`content/`) si la base de datos está vacía.

### 5.2. Instalar dependencias y levantar el Backend (Terminal 1)

**Windows (PowerShell o CMD):**
```powershell
cd backend
npm install
npm run start:dev
```

**macOS / Linux:**
```bash
cd backend
npm install
npm run start:dev
```

Verás en consola: `[API] Práctica Confianza escuchando en http://localhost:3000`.

### 5.3. Instalar dependencias y levantar el Frontend (Terminal 2)

Abre una **segunda terminal** en la raíz del proyecto:

**Windows (PowerShell o CMD):**
```powershell
cd frontend
npm install
npm start
```

**macOS / Linux:**
```bash
cd frontend
npm install
npm start
```

Angular levantará en `http://localhost:4200` y reenviará `/api` a `http://localhost:3000` mediante `frontend/proxy.conf.json`.

### 5.4. Solución si el puerto `3000` o `4200` quedó ocupado (`EADDRINUSE`)

**Windows (PowerShell):**
```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

**Windows (CMD):**
```cmd
for /f "tokens=5" %a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do taskkill /F /PID %a
```

**macOS:**
```zsh
lsof -ti:3000 | xargs kill -9
```

**Linux:**
```bash
fuser -k 3000/tcp
# o también:
lsof -ti:3000 | xargs -r kill -9
```

---

## 6. Roles de prueba en la aplicación

En la pantalla de ingreso (`http://localhost:4200/entrar`) o desde el selector lateral **Experiencia de rol** puedes cambiar entre los 3 perfiles:

1. **Servidor Público (`demo-servidor`):** diagnóstico de 5 casos, ruta de aprendizaje en 5 etapas, modalidades sincrónica/asincrónica y malla curricular de 6 módulos, retos diarios, simulador IA (texto y voz), logros, racha semanal y asistente de protocolos.
2. **Admin. de Entidad (`demo-lider`):** tablero de su entidad, seguimiento de servidores con consentimiento, unidad estilo Drive de documentos y asignación de retos.
3. **Admin. Distrital (`demo-calidad`):** centro de inteligencia distrital, ranking e indicadores oficiales, carga de archivos CSV de asistencia/pruebas, descarga de reporte ejecutivo `.xlsx` y aprobación de documentos del wiki RAG.

---

## 7. Pruebas, compilación e integraciones API (Postman)

### Ejecutar pruebas unitarias y build de producción

**Windows (PowerShell):**
```powershell
cd backend; npm test; npm run typecheck
cd ..\frontend; npm run build
```

**macOS / Linux:**
```bash
(cd backend && npm test && npm run typecheck)
(cd frontend && npm run build)
```

### Probar un endpoint REST desde terminal

**Windows (PowerShell):**
```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/wiki/consejo" `
  -Headers @{ "x-demo-user" = "demo-servidor" } `
  -ContentType "application/json; charset=utf-8" `
  -Body '{"caso":"Ciudadano víctima del conflicto consulta sobre su EPS y desconoce su afiliación actual."}'
```

**macOS / Linux:**
```bash
curl -X POST http://localhost:3000/wiki/consejo \
  -H "Content-Type: application/json" \
  -H "x-demo-user: demo-servidor" \
  -d '{"caso":"Ciudadano víctima del conflicto consulta sobre su EPS y desconoce su afiliación actual."}'
```

### Documentación de APIs y colección Postman
- Documentación de endpoints e interoperabilidad REST: [docs/apis-e-integraciones.md](docs/apis-e-integraciones.md)
- Colección lista para importar en Postman v2.1: [docs/SAVIA-Practica-Confianza.postman_collection.json](docs/SAVIA-Practica-Confianza.postman_collection.json)
- Contrato detallado de datos: [docs/contrato-api.md](docs/contrato-api.md)

---

## 8. Estructura del proyecto

| Carpeta | Contenido |
|---|---|
| `backend/` | API NestJS con arquitectura modular hexagonal (`domain/`, `application/`, `infrastructure/`) |
| `frontend/` | Aplicación web progresiva (PWA) en Angular 19 con soporte de tema claro/oscuro |
| `content/` | Contenidos como datos: malla curricular (`malla.json`), casos del simulador, rúbrica, wiki RAG aprobado, retos, cursos, cápsulas y prompts |
| `db/` | Esquema SQL, consultas oficiales de indicadores, semillas y generadores de datos sintéticos |
| `datos/` | Insumos analíticos para Power BI y reportes distritales |
| `docs/` | Arquitectura, contrato de API, colección Postman, seguridad/privacidad (Ley 1581) y guion de demo |
| `k8s/`, `.github/` | Manifiestos de despliegue en Kubernetes y flujo de integración continua (CI) |
