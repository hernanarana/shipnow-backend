# imagen liviana de Node 22
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# primero solo las dependencias (asi Docker reutiliza esta capa si no cambian)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# despues el codigo
COPY src ./src

# carpetas de logs y uploads con permisos para el usuario node (no corre como root)
RUN mkdir -p logs uploads && chown -R node:node /app
USER node

EXPOSE 8080

# docker marca el contenedor como "unhealthy" si /api/health no responde 200
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-8080}/api/health" > /dev/null || exit 1

CMD ["npm", "start"]
