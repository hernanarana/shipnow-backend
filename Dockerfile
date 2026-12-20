# ---------- etapa 1: dependencias ----------
# instala solo las dependencias de produccion; nada de esta etapa (cache de npm, etc.) pasa a la imagen final
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# ---------- etapa 2: imagen final ----------
FROM node:22-alpine AS runtime
ENV NODE_ENV=production \
    PORT=8080
WORKDIR /app

# solo lo necesario para correr: node_modules de produccion, package.json y el codigo
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src

# carpetas de logs y uploads con permisos para el usuario node (no corre como root)
RUN mkdir -p logs uploads && chown node:node logs uploads
USER node

EXPOSE 8080

# docker marca el contenedor como "unhealthy" si /api/health no responde 200
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1

CMD ["node", "src/server.js"]
