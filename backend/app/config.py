from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    supabase_url: str = ""
    supabase_service_key: str = ""
    gemini_api_key: str = ""
    ai_service_url: str = ""
    ai_service_api_key: str = ""

    # "demo" = pemindai tiruan (tanpa AI, skor tertulis di demo_runner.py)
    # "live" = agen Gemini buatan Anggota 3 (app/agent/runner.py)
    agent_mode: str = "demo"
    # Host toko simulasi yang menjadi situs resmi (pembanding).
    official_host: str = "glowra-official"

    # Host toko simulasi (basis URL, tanpa slash di akhir).
    sim_base_url: str = "http://localhost:8000/sim"
    # Daftar izin ketat anti-SSRF: hanya 6 situs simulasi milik tim.
    allowed_scan_hosts: str = (
        "glowra-official,glowra-mitra-bandung,glowra-store-surabaya,"
        "glowrabotanika-promo-cod,flashsale-glowra-id,glowra-diskon-dead"
    )

    risk_threshold_hitl: int = 60
    approval_token_ttl_seconds: int = 600
    runs_per_hour_limit: int = 3
    cors_origins: str = "http://localhost:3000"

    @property
    def allowed_hosts(self) -> set[str]:
        return {h.strip() for h in self.allowed_scan_hosts.split(",") if h.strip()}

    @property
    def allowed_hosts_ordered(self) -> list[str]:
        return [h.strip() for h in self.allowed_scan_hosts.split(",") if h.strip()]

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
