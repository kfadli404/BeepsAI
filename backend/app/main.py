import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.config import get_settings
from app.routers import dev, domain, findings, runs, sim, views

app = FastAPI(title="Beeps AI API", version="0.3.0")

app.state.limiter = runs.limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_list,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(runs.router)
app.include_router(findings.router)
app.include_router(views.router)
app.include_router(domain.router)
if os.getenv("ENABLE_DEV_ROUTES", "1") == "1":
    app.include_router(dev.router)

# Route 503 untuk glowra-diskon-dead: HARUS sebelum mount /sim di bawah.
app.include_router(sim.router)

# Toko simulasi disajikan sebagai file statis di /sim/<host>/
SIM_DIR = Path(__file__).resolve().parents[2] / "sim-stores"
app.mount("/sim", StaticFiles(directory=str(SIM_DIR), html=True), name="sim")


@app.get("/health")
def health():
    return {"ok": True}
