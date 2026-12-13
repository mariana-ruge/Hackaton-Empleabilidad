# Despliegue en Azure

## Opción sin costo (hackatón): Azure Container Apps

Guía comentada paso a paso en [scripts/desplegar-azure.ps1](../scripts/desplegar-azure.ps1): frontend y backend en Container Apps (escalan a cero, dentro de la cuota gratis), PostgreSQL Flexible B1ms (gratis 12 meses) e imágenes en GitHub Container Registry. Con **Azure for Students** no se pide tarjeta. AKS (abajo) no es gratis: cobra las máquinas de los nodos.

- El frontend reenvía `/api` a `BACKEND_URL` (variable de entorno de su imagen; por defecto `http://backend:3000`).
- La base de Azure exige `?sslmode=require` y habilitar la extensión `pgcrypto` (`azure.extensions`).
- El esquema y los datos de la demo se cargan una vez con `psql`; en Docker lo hace `db/init/`.
- Backend con una sola réplica: las prácticas en curso viven en memoria.

## Producción: AKS

| Componente | Servicio sugerido |
|---|---|
| Contenedores | Azure Kubernetes Service (manifiestos en `k8s/`) o Azure Container Apps |
| Base de datos | Azure Database for PostgreSQL – Flexible Server (v16), con `sslmode=require` |
| Secretos | Azure Key Vault + Secrets Store CSI driver (reemplaza `k8s/02-secret.example.yaml`) |
| Imágenes | GitHub Container Registry (CI) o Azure Container Registry |
| Entrada | NGINX Ingress con TLS (cert-manager) o Application Gateway |
| Identidad | Microsoft Entra ID ([identidad.md](identidad.md)) |
| Observabilidad | Azure Monitor / Container Insights; los logs de Nest no incluyen el texto de las conversaciones |

## Pasos

```powershell
az aks get-credentials -g <grupo> -n <cluster>
kubectl apply -f k8s/00-namespace.yaml -f k8s/01-configmap.yaml
kubectl -n practica-confianza create secret generic practica-confianza-secretos `
  --from-literal=DATABASE_URL="postgresql://...?sslmode=require" `
  --from-literal=GEMINI_API_KEY="..."
kubectl apply -f k8s/10-backend.yaml -f k8s/20-frontend.yaml -f k8s/30-ingress.yaml
```

Esquema inicial: ejecutar `db/init/01_esquema.sql` una vez contra la base. En producción **no** se carga `db/seed` (datos sintéticos).

## Notas

- Las prácticas en curso viven en memoria del pod; el ingress usa afinidad por cookie. Para más réplicas sin afinidad, mover `ConversacionStore` a Redis (Azure Cache for Redis): es un puerto, solo cambia el adaptador.
- `IA_PROVEEDOR=demo` permite operar sin proveedor externo mientras se aprueba el uso de IA.
