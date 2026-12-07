"""Re-derive the composition and budget figures of the paper from its reported tables.

This script is NEW re-analysis code written for the project page. It is NOT the
training, scoring or evaluation code of the source study, which is unavailable.
It only does arithmetic on aggregate values printed in the paper:

  * Table 4 (Appendix C)  -> Table 1 shares and enrichment, stage-pool shares
  * Appendix B            -> pretraining token budget (40.0%)
  * Appendix C            -> holdout sensitivity bounds
  * Appendix E            -> precision bound for a HitRate@10 difference (n = 120, if that set applies)

Usage (standard library only, Python 3.9+):

    python analysis/reanalysis.py            # print results, check them against the paper
    python analysis/reanalysis.py --write    # also write data/derived_*.csv
"""

from __future__ import annotations

import argparse
import csv
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

# Values as printed in the paper, used only to check the arithmetic below.
PAPER = {
    "corpus_total_M": 1009,
    "high_total_M": 411,
    "corpus_share_pct": {
        "Power-engineering abstracts": 34.0,
        "Korean scientific paper QA": 12.0,
        "Korean-English technical translation": 8.9,
        "Book corpus": 33.7,
        "Encyclopedia text": 11.4,
    },
    "high_share_pct": {
        "Power-engineering abstracts": 55.2,
        "Korean scientific paper QA": 18.5,
        "Korean-English technical translation": 2.7,
        "Book corpus": 16.3,
        "Encyclopedia text": 7.3,
    },
    "enrichment": {
        "Power-engineering abstracts": 1.62,
        "Korean scientific paper QA": 1.54,
        "Korean-English technical translation": 0.30,
        "Book corpus": 0.48,
        "Encyclopedia text": 0.64,
    },
    "pe_share_by_tier_pct": {"High": 55.2, "Medium": 20.0, "Low": 17.4},
    "pe_share_stage1_pool_pct": 19.4,
    "stage_contrast_factor": 2.8,
    "general_corpus_pct": 45.1,
    "general_high_pct": 23.6,
    "high_stage_budget_pct": 40.0,
    "stage2_share_bounds_pct": (52.9, 58.1),
    "stage1_share_bounds_pct": (17.7, 19.8),
    "precision_bound_points": 3.7,
}

# Pretraining budgets and holdout, as reported (§2, Appendix B/C).
STAGE1_TOKENS_M = 586
STAGE2_TOKENS_M = 391
HOLDOUT_MEDIUM_M = 12
HOLDOUT_HIGH_M = 20
TARGET_SOURCE = "Power-engineering abstracts"
GENERAL_SOURCES = ("Book corpus", "Encyclopedia text")


def load_table4() -> list[dict]:
    with open(DATA / "table4_source_by_tier_tokens.csv", newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        for k in ("high_M", "medium_M", "low_M", "total_M"):
            r[k] = int(r[k])
        assert r["high_M"] + r["medium_M"] + r["low_M"] == r["total_M"], r["source"]
    return rows


def pct(a: float, b: float) -> float:
    return 100.0 * a / b


def check(label: str, got: float, want: float, places: int = 1) -> bool:
    ok = round(got, places) == round(want, places)
    print(f"  [{'OK' if ok else 'MISMATCH'}] {label}: computed {got:.{places}f}, paper {want}")
    return ok


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true", help="write data/derived_*.csv")
    args = ap.parse_args()

    rows = load_table4()
    T = sum(r["total_M"] for r in rows)
    H = sum(r["high_M"] for r in rows)
    M = sum(r["medium_M"] for r in rows)
    L = sum(r["low_M"] for r in rows)
    ok = True

    print("Totals (Table 4)")
    ok &= check("corpus tokens (M)", T, PAPER["corpus_total_M"], 0)
    ok &= check("high-tier tokens (M)", H, PAPER["high_total_M"], 0)

    print("\nTable 1: corpus share, high-tier share, enrichment")
    composition = []
    for r in rows:
        s = r["source"]
        cs, hs = pct(r["total_M"], T), pct(r["high_M"], H)
        # Enrichment is taken as the ratio of the two rounded shares, as printed in Table 1.
        enr = round(hs, 1) / round(cs, 1)
        ok &= check(f"{s} corpus %", cs, PAPER["corpus_share_pct"][s])
        ok &= check(f"{s} high-tier %", hs, PAPER["high_share_pct"][s])
        ok &= check(f"{s} enrichment", enr, PAPER["enrichment"][s], 2)
        composition.append({"source": s, "tokens_M": r["total_M"], "corpus_share_pct": round(cs, 1),
                            "high_tier_share_pct": round(hs, 1), "enrichment_x": round(enr, 2)})

    print("\nGeneral-purpose sources (book + encyclopedia), Appendix B")
    g_t = sum(r["total_M"] for r in rows if r["source"] in GENERAL_SOURCES)
    g_h = sum(r["high_M"] for r in rows if r["source"] in GENERAL_SOURCES)
    ok &= check("general share of corpus %", pct(g_t, T), PAPER["general_corpus_pct"])
    ok &= check("general share of high tier %", pct(g_h, H), PAPER["general_high_pct"])

    print("\nPower-engineering share by tier and by stage pool (Appendix C, before holdout)")
    pe = next(r for r in rows if r["source"] == TARGET_SOURCE)
    by_tier = {"High": pct(pe["high_M"], H), "Medium": pct(pe["medium_M"], M), "Low": pct(pe["low_M"], L)}
    for k, v in by_tier.items():
        ok &= check(f"{k} tier", v, PAPER["pe_share_by_tier_pct"][k])
    s1_pe, s1_tot = pe["medium_M"] + pe["low_M"], M + L
    s1 = pct(s1_pe, s1_tot)
    ok &= check(f"stage-1 pool (low+medium, {s1_pe}/{s1_tot})", s1, PAPER["pe_share_stage1_pool_pct"])
    ok &= check("stage-2 / stage-1 factor", by_tier["High"] / s1, PAPER["stage_contrast_factor"])

    print("\nPretraining token budget (Appendix B)")
    budget = pct(STAGE2_TOKENS_M, STAGE1_TOKENS_M + STAGE2_TOKENS_M)
    ok &= check(f"high stage {STAGE2_TOKENS_M}/{STAGE1_TOKENS_M + STAGE2_TOKENS_M}", budget, PAPER["high_stage_budget_pct"])

    print("\nHoldout sensitivity (Appendix C): holdout assigned entirely to / away from the abstracts")
    assert H - HOLDOUT_HIGH_M == STAGE2_TOKENS_M and s1_tot - HOLDOUT_MEDIUM_M == STAGE1_TOKENS_M
    s2_lo = pct(pe["high_M"] - HOLDOUT_HIGH_M, STAGE2_TOKENS_M)
    s2_hi = pct(pe["high_M"], STAGE2_TOKENS_M)
    s1_lo = pct(s1_pe - HOLDOUT_MEDIUM_M, STAGE1_TOKENS_M)
    s1_hi = pct(s1_pe, STAGE1_TOKENS_M)
    ok &= check("stage-2 share, lower bound", s2_lo, PAPER["stage2_share_bounds_pct"][0])
    ok &= check("stage-2 share, upper bound", s2_hi, PAPER["stage2_share_bounds_pct"][1])
    ok &= check("stage-1 share, lower bound", s1_lo, PAPER["stage1_share_bounds_pct"][0])
    ok &= check("stage-1 share, upper bound", s1_hi, PAPER["stage1_share_bounds_pct"][1])

    print("\nPrecision bound (Appendix E), only if the ablation reports the 120-query industrial set")
    n = 120
    p_staged, p_aggr = 0.93, 0.89
    se = math.sqrt(p_staged * (1 - p_staged) / n + p_aggr * (1 - p_aggr) / n)
    ok &= check("unpaired binomial SE of a 4-point difference (points)", 100 * se, PAPER["precision_bound_points"])
    print(f"  4 points of HitRate@10 over n={n} queries = {0.04 * n:.1f} queries")
    print("  This is a derived precision bound, not a significance test (no per-query outcomes are available).")

    if args.write:
        with open(DATA / "derived_table1_composition.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(composition[0]))
            w.writeheader()
            w.writerows(composition)
        with open(DATA / "derived_stage_pool_shares.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            w.writerow(["pool", "pe_share_pct_before_holdout", "lower_bound_pct_after_holdout", "upper_bound_pct_after_holdout"])
            w.writerow(["Corpus (all tiers)", round(pct(pe["total_M"], T), 1), "", ""])
            w.writerow(["Stage 1 pool (low+medium)", round(s1, 1), round(s1_lo, 1), round(s1_hi, 1)])
            w.writerow(["Stage 2 pool (high)", round(by_tier["High"], 1), round(s2_lo, 1), round(s2_hi, 1)])
        print("\nWrote data/derived_table1_composition.csv and data/derived_stage_pool_shares.csv")

    print("\nALL CHECKS MATCH THE PAPER" if ok else "\nSOME VALUES DO NOT MATCH THE PAPER")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
