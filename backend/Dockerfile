# Backend SigiMerek: FastAPI + Playwright (Chromium) untuk Google Cloud Run
FROM mcr.microsoft.com/playwright/python:v1.49.1-jammy

WORKDIR /srv/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ .
COPY sim-stores/ /srv/sim-stores/

ENV PORT=8080
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
