from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.config import get_settings
from app.routers import findings, runs

app = FastAPI(title="Beeps AI API", version="0.1.0")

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

# 6 toko simulasi disajikan sebagai file statis di /sim/<host>/
app.mount("/sim", StaticFiles(directory="../sim-stores", html=True), name="sim")


@app.get("/health")
def health():
    return {"ok": True}
