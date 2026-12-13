# Se construye desde la raíz del repo (ver docker-compose.yml): necesita backend/, content/ y db/queries/
FROM node:22-alpine AS builder
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json* ./
RUN npm ci || npm install
COPY backend ./
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY --from=builder /app/backend/dist ./dist
COPY content /app/content
COPY db/queries /app/db/queries
ENV CONTENT_DIR=/app/content QUERIES_DIR=/app/db/queries
EXPOSE 3000
USER node
CMD ["node", "dist/main.js"]
