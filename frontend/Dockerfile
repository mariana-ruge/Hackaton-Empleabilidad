FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
# La plantilla se convierte en /etc/nginx/conf.d/default.conf al arrancar, sustituyendo ${BACKEND_URL}.
# Solo se sustituyen variables definidas: $uri, $host, etc. de nginx quedan intactas.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
# Por defecto, el servicio "backend" de Docker Compose y de Kubernetes. En Azure Container Apps se cambia con --env-vars BACKEND_URL=https://...
ENV BACKEND_URL=http://backend:3000
COPY --from=builder /app/dist/practica-confianza-frontend/browser /usr/share/nginx/html
EXPOSE 80
