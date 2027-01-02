"""Jalankan: python tests/test_domain_score.py  (atau pytest)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.domain_score import normalize, scan_many, score_domain  # noqa: E402

OFF = "ronastudio.id"
PARTNERS = ["tokorona.id"]


def s(t, **k):
    return score_domain(OFF, t, PARTNERS, **k)


def test_figma_example():
    r = s("ronastudio-promo.id")
    assert r["score"] == 80 and r["level"] == "high"
    assert r["breakdown"] == {"outside": 60, "similar": 20, "inserted": 0, "intl": 0}
    assert r["verdict"] == "Nama mirip, domain berbeda"


def test_official_and_partner():
    assert s("ronastudio.id")["kind"] == "official" and s("ronastudio.id")["score"] == 0
    assert s("https://www.RonaStudio.id/promo?x=1")["kind"] == "official"
    assert s("tokorona.id")["kind"] == "partner" and s("tokorona.id")["score"] == 0


def test_typosquat_and_lookalike():
    assert s("ronastudlo.id")["breakdown"]["similar"] == 20      # i -> l
    assert s("r0nastudio.id")["breakdown"]["similar"] == 20      # o -> 0
    assert s("ronastudio.co.id")["breakdown"]["similar"] == 20   # tld lain
    assert s("ronastudi.id")["breakdown"]["similar"] == 20       # huruf hilang


def test_inserted_and_intl():
    r = s("ronastudio.id.promo-murah.com")
    assert r["breakdown"]["inserted"] == 10 and r["score"] == 90
    r = s("rοnastudio.id")  # 'ο' Yunani
    assert r["breakdown"]["intl"] == 10
    assert s("xn--ronastudio-9lb.id")["breakdown"]["intl"] == 10


def test_unrelated_domain_is_outside_only():
    r = s("toko-sepatu.com")
    assert r["score"] == 60 and r["breakdown"]["similar"] == 0
    assert r["verdict"] == "Domain di luar daftar resmi"


def test_invalid():
    assert s("bukan domain")["kind"] == "invalid"
    assert s("localhost")["kind"] == "invalid"


def test_normalize():
    assert normalize("HTTP://www.Contoh.ID:8080/a/b") == "contoh.id"
    assert normalize("") == ""


def test_bulk_dedup_keywords_limit():
    doms = ["ronastudio-promo.id", "ronastudio-promo.id", "ronastudio.id", "tokorona.id", "toko-sepatu.com"]
    r = scan_many(OFF, doms, PARTNERS)
    assert len(r["items"]) == 4
    r = scan_many(OFF, doms, PARTNERS, ["promo", "diskon"])
    hosts = [i["target"] for i in r["items"]]
    assert "toko-sepatu.com" not in hosts and "ronastudio-promo.id" in hosts
    assert "ronastudio.id" in hosts and "tokorona.id" in hosts  # resmi dan mitra tetap tampil
    many = [f"situs{n}-ronastudio.id" for n in range(150)]
    assert len(scan_many(OFF, many)["items"]) == 100


if __name__ == "__main__":
    fails = 0
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            try:
                fn(); print("PASS", name)
            except AssertionError as e:
                fails += 1; print("FAIL", name, e)
    sys.exit(1 if fails else 0)
