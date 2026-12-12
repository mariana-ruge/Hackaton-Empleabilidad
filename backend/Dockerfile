FROM node:22-alpine AS builder
WORKDIR /app
COPY backend/package.json ./backend/
RUN cd backend && npm install
COPY backend ./backend
COPY content ./content
RUN cd backend && npm run build

FROM node:22-alpine
WORKDIR /app
COPY --from=builder /app/backend/node_modules ./backend/node_modules
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/backend/package.json ./backend/package.json
COPY --from=builder /app/content ./content
EXPOSE 3000
WORKDIR /app/backend
CMD ["node", "dist/main.js"]
