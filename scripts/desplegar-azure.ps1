# Despliegue en Azure con costo cero o casi cero (Azure for Students o cuenta gratuita).
#
#   Frontend (nginx)  -> Azure Container Apps, entrada pública
#   Backend (NestJS)  -> Azure Container Apps, entrada interna (solo la ve el frontend)
#   Base de datos     -> Azure Database for PostgreSQL Flexible Server, B1ms (gratis 12 meses)
#   Imágenes          -> GitHub Container Registry (ghcr.io), gratis; las publica .github/workflows/ci.yml
#
# Este archivo es una guía: los comandos están comentados a propósito. Léelos, cambia los
# valores de la sección "Variables" y ejecútalos uno por uno (copiar y pegar), revisando
# cada resultado. Así nada se crea por accidente.
#
# Requisitos:
#   - PowerShell 7 (pwsh) y Azure CLI:  winget install Microsoft.PowerShell Microsoft.AzureCLI
#   - psql (cliente de PostgreSQL) para cargar el esquema y los datos de la demo.
#   - Las imágenes en ghcr.io: haz push a main para que el CI las publique, y en GitHub
#     marca los dos paquetes como públicos (Package settings -> Change visibility).
#
# Antes de empezar, crea una alerta de presupuesto (Cost Management -> Budgets, p. ej. 1 USD).
# Al terminar el hackatón, borra todo con el último comando.

# ---------------------------------------------------------------- Variables
# $GRUPO     = 'rg-practica-confianza'
# $REGION    = 'eastus'                   # Una región donde tu suscripción tenga PostgreSQL Flexible.
# $ENTORNO   = 'cae-practica-confianza'
# $ORG       = 'mariana-ruge'             # Dueño del repositorio en GitHub (en minúsculas).
# $PG        = 'pg-practica-confianza'    # Nombre único en todo Azure.
# $PG_USER   = 'practica'
# $PG_CLAVE  = Read-Host 'Clave para PostgreSQL' -AsSecureString | ConvertFrom-SecureString -AsPlainText
# $GEMINI    = Read-Host 'GEMINI_API_KEY' -AsSecureString | ConvertFrom-SecureString -AsPlainText

# ---------------------------------------------------------------- 1. Sesión y grupo de recursos
# az login
# az extension add --name containerapp --upgrade
# az provider register --namespace Microsoft.App
# az provider register --namespace Microsoft.OperationalInsights
# az group create --name $GRUPO --location $REGION

# ---------------------------------------------------------------- 2. Base de datos (B1ms, gratis 12 meses)
# az postgres flexible-server create --resource-group $GRUPO --name $PG --location $REGION `
#   --tier Burstable --sku-name Standard_B1ms --storage-size 32 --version 16 `
#   --admin-user $PG_USER --admin-password $PG_CLAVE --public-access 0.0.0.0
#   (0.0.0.0 = permite el acceso desde servicios de Azure, no desde todo internet)
#
# El esquema usa pgcrypto: en Azure hay que habilitarla antes.
# az postgres flexible-server parameter set --resource-group $GRUPO --server-name $PG `
#   --name azure.extensions --value PGCRYPTO
# az postgres flexible-server db create --resource-group $GRUPO --server-name $PG --database-name practica_confianza
#
# Para cargar los datos desde tu computador, abre el firewall solo para tu IP:
# $MI_IP = (Invoke-RestMethod https://api.ipify.org)
# az postgres flexible-server firewall-rule create --resource-group $GRUPO --name $PG `
#   --rule-name mi-ip --start-ip-address $MI_IP --end-ip-address $MI_IP
#
# $DATABASE_URL = "postgresql://${PG_USER}:${PG_CLAVE}@$PG.postgres.database.azure.com:5432/practica_confianza?sslmode=require"
#
# Esquema + datos sintéticos de la demo (en producción real, solo 01_esquema.sql).
# En Docker esto lo hace db/init/ solo; en Azure se corre una vez a mano:
# psql $DATABASE_URL -f db/init/01_esquema.sql
# psql $DATABASE_URL -f db/seed/seed.sql
# psql $DATABASE_URL -f db/init/03_cuida_semilla.sql

# ---------------------------------------------------------------- 3. Entorno de Container Apps
# az containerapp env create --name $ENTORNO --resource-group $GRUPO --location $REGION

# ---------------------------------------------------------------- 4. Backend (entrada interna)
# --max-replicas 1: las prácticas en curso viven en memoria; con más réplicas se perderían.
# --min-replicas 0: se apaga sin tráfico y no consume la cuota gratis (la primera visita tarda unos segundos).
# az containerapp create --name practica-api --resource-group $GRUPO --environment $ENTORNO `
#   --image ghcr.io/$ORG/practica-confianza-backend:latest `
#   --ingress internal --target-port 3000 `
#   --cpu 0.5 --memory 1.0Gi --min-replicas 0 --max-replicas 1 `
#   --secrets "database-url=$DATABASE_URL" "gemini-api-key=$GEMINI" `
#   --env-vars PORT=3000 IA_PROVEEDOR=gemini GEMINI_MODEL=gemini-3.5-flash-lite `
#              UMBRAL_CERTIFICACION=10 CONTENT_DIR=/app/content QUERIES_DIR=/app/db/queries `
#              DATABASE_URL=secretref:database-url GEMINI_API_KEY=secretref:gemini-api-key

# ---------------------------------------------------------------- 5. Frontend (entrada pública)
# Créalo después del backend: nginx busca "practica-api" al arrancar.
# BACKEND_URL: dentro del entorno, una app llama a otra por su nombre.
# az containerapp create --name practica-web --resource-group $GRUPO --environment $ENTORNO `
#   --image ghcr.io/$ORG/practica-confianza-frontend:latest `
#   --ingress external --target-port 80 `
#   --cpu 0.25 --memory 0.5Gi --min-replicas 0 --max-replicas 1 `
#   --env-vars BACKEND_URL=http://practica-api
#
# URL pública de la app:
# az containerapp show --name practica-web --resource-group $GRUPO --query properties.configuration.ingress.fqdn -o tsv
# Comprobación: https://<esa-url>/api/salud debe responder {"estado":"ok",...}

# ---------------------------------------------------------------- Actualizar tras un nuevo push a main
# az containerapp update --name practica-api --resource-group $GRUPO --image ghcr.io/$ORG/practica-confianza-backend:latest
# az containerapp update --name practica-web --resource-group $GRUPO --image ghcr.io/$ORG/practica-confianza-frontend:latest

# ---------------------------------------------------------------- Borrar todo (deja de existir cualquier costo)
# az group delete --name $GRUPO --yes --no-wait
