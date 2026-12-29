"""Kontrak request & response untuk Beeps AI Agent Service (Google Cloud Run)."""

from typing import Literal

from pydantic import BaseModel, Field

VerdictType = Literal[
    "fake_shop",
    "counterfeit_listing",
    "typosquat_domain",
    "impersonation_profile",
    "authorized_retailer",
    "unauthorized_reseller",
    "legitimate_unrelated",
    "unreachable",
]

CheckType = Literal[
    "fake_shops",
    "typosquat_domains",
    "crt_subdomains",
    "marketplace_listings",
]


class BrandProfile(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=120)
    official_url: str | None = None
    official_domains: list[str] = Field(default_factory=list)
    product_keywords: list[str] = Field(default_factory=list)
    price_min: int | None = None
    price_max: int | None = None
    brand_context: str = ""
    ignored_domains: list[str] = Field(default_factory=list)
    country_code: str = "id"


class AnalyzeSitePayload(BaseModel):
    """Data satu situs yang sudah di-crawl (dipakai untuk /v1/analyze & mode demo)."""

    host: str
    url: str
    title: str | None = None
    text: str = ""
    http_status: int | None = None
    screenshot_base64: str | None = None
    discovered_via: str = "manual"
    page_signals: list[str] = Field(default_factory=list)


class AnalyzeRequest(BaseModel):
    """Endpoint /v1/analyze: analisis 1 situs target terhadap profil brand (+ opsional situs resmi)."""

    instruction: str = "Cari situs tiruan, promo COD palsu, dan penyalahgunaan merek."
    brand: BrandProfile
    official_text: str = ""
    official_screenshot_base64: str | None = None
    target: AnalyzeSitePayload
    min_risk_score: int = Field(default=60, ge=0, le=100)


class RiskBreakdown(BaseModel):
    domain_similarity: int = Field(default=0, ge=0, le=25)
    visual_brand_copy: int = Field(default=0, ge=0, le=25)
    price_offer_anomaly: int = Field(default=0, ge=0, le=25)
    identity_contact_mismatch: int = Field(default=0, ge=0, le=25)


class FindingResult(BaseModel):
    host: str
    url: str
    discovered_via: str
    verdict: VerdictType
    verdict_label: str
    is_infringement: bool
    risk_score: int = Field(ge=0, le=100)
    confidence: Literal["low", "medium", "high"] = "medium"
    breakdown: RiskBreakdown = Field(default_factory=RiskBreakdown)
    reasons: list[str] = Field(default_factory=list)
    evidence_signals: list[str] = Field(default_factory=list)
    page_signals: list[str] = Field(default_factory=list)
    offer: str = ""
    report_reason: str = ""
    recommended_action: str = ""
    http_status: int | None = None
    ip_address: str | None = None
    screenshot_sha256: str | None = None
    screenshot_base64: str | None = None
    error: str | None = None
    checked_at: str


class PatrolRequest(BaseModel):
    """Endpoint /v1/patrol: end-to-end discovery + safe crawl + multimodal Gemini untuk brand apa pun."""

    model_config = {
        "json_schema_extra": {
            "example": {
                "instruction": "Cari situs tiruan, fake webshop, dan typosquatting yang menyalahgunakan merek ini.",
                "brand": {
                    "brand_name": "HMNS",
                    "official_url": "https://hmnsperfume.com/id",
                    "official_domains": ["hmnsperfume.com"],
                    "product_keywords": ["Orgasm", "Farhampton"],
                    "price_min": 250000,
                    "price_max": 650000,
                    "brand_context": "Parfum lokal Indonesia",
                    "ignored_domains": [],
                    "country_code": "id",
                },
                "checks": ["fake_shops", "typosquat_domains", "marketplace_listings"],
                "max_candidates": 5,
                "min_risk_score": 60,
                "include_screenshots": False,
            }
        }
    }

    instruction: str = "Cari situs tiruan, fake webshop, dan typosquatting yang menyalahgunakan merek ini."
    brand: BrandProfile
    checks: list[CheckType] = Field(
        default_factory=lambda: ["fake_shops", "typosquat_domains", "marketplace_listings"]
    )
    max_candidates: int = Field(default=6, ge=1, le=50)
    min_risk_score: int = Field(default=60, ge=0, le=100)
    include_screenshots: bool = False


class DiscoveredCandidate(BaseModel):
    url: str
    host: str
    discovered_via: str
    ip_address: str | None = None
    snippet: str = ""


class PatrolSummary(BaseModel):
    brand_name: str
    candidates_discovered: int
    candidates_screened: int
    infringements_found: int
    unreachable_count: int
    duration_ms: int
    model: str
    discovery_sources: dict[str, int] = Field(default_factory=dict)


class PatrolResponse(BaseModel):
    summary: PatrolSummary
    official_profile_extracted: dict = Field(default_factory=dict)
    findings: list[FindingResult] = Field(default_factory=list)
