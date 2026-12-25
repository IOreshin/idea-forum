# ---------- 1. Сборка фронтенда ----------
FROM node:22-alpine AS frontend
WORKDIR /src
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./

# Переменные Vite зашиваются в бандл на этапе сборки
ARG VITE_BASE=/idea-forum/
ARG VITE_API_URL=/idea-forum
ARG VITE_DEBUG=false
RUN npm run build

# ---------- 2. Рантайм: API + статика ----------
FROM python:3.13-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 \
    ENV=production \
    STATIC_DIR=/app/static \
    ISSUES_STATIC_PATH=/data/uploads \
    DATABASE_URL=sqlite+aiosqlite:////data/idea-forum.db

COPY api/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY api/ ./
COPY --from=frontend /src/dist ./static

# Тот же префикс, с которым собран фронтенд
ARG VITE_BASE=/idea-forum/
ENV BASE_PATH=$VITE_BASE

VOLUME ["/data"]
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/health', timeout=2)"
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
