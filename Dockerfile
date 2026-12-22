# syntax=docker/dockerfile:1

# ---------- 1. Сборка фронтенда ----------
FROM node:24-alpine AS build
WORKDIR /app

# Сначала манифесты — слой зависимостей кэшируется, пока не менялся lock-файл
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --no-audit --no-fund

COPY client client
RUN npm run build

# ---------- 2. Продакшен-образ (API + собранный фронтенд) ----------
FROM node:24-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000

COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY server/src server/src
COPY --from=build /app/client/dist client/dist

# SQLite-файл moodly.db хранится в /app/server/data
# (или в DATA_DIR / DATABASE_PATH, если задать их в переменных окружения).
# На Railway подключите сюда постоянный Volume, иначе база исчезнет при редеплое.
VOLUME ["/app/server/data"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1

CMD ["npm", "start"]
