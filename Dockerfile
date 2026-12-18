# syntax=docker/dockerfile:1

# ---------- Etapa 1: dependencias de producción ----------
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# ---------- Etapa 2: imagen final ----------
FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=8080 \
    LOG_DIR=/app/logs \
    UPLOAD_DIR=/app/uploads
WORKDIR /app

# Solo se copia lo necesario para ejecutar: node_modules de producción + código fuente.
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src

RUN mkdir -p logs uploads/documents uploads/receipts uploads/proofs \
    && chown -R node:node logs uploads

# No correr como root
USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1

CMD ["node", "src/server.js"]
