# When “High Quality” Tracks “In Domain”: A Data-Readiness Case Study in Technical Retrieval

**Jooyoung Lim\*, Kyubum Hwang\*, Hayoung Oh†** — Sungkyunkwan University (LAMDA Lab)
\* Equal contribution · † Corresponding author

NeurIPS 2026 Workshop on **AI Data Readiness for Scientific Discovery (AIDaR)** · Paris, France · non-archival

**Project page:** https://jyoung19.github.io/data-readiness/ · **NeurIPS page:** https://neurips.cc/virtual/2026/loc/paris/162373

## Summary

We re-analyse an industrial retrieval study in Korean power engineering in which a 1B-token corpus was
scored by an LLM-assisted rubric, split into low/medium/high tiers, and used for staged continued
pretraining and staged contrastive fine-tuning of a multilingual retriever.

- **Domain confounding.** Power-engineering abstracts are 34.0% of the corpus but 55.2% of the high tier (1.62×).
- **Terminal subset.** The high tier alone reaches 0.92 HitRate@10 against 0.93 for the full staged schedule,
  at 40% of the pretraining tokens. The gap is below what the evaluation resolves; it is not a claim of equivalence.
- **Intrinsic vs. task metrics.** Pseudo-perplexity falls monotonically across stages (116.2 → 50.1 → 20.5)
  while HitRate@10 does not (0.88 → 0.82 → 0.93).

These are case-specific observations, bounded by an experimental record that gives neither seeds nor per-query outcomes.

## Repository contents

| Path | What it is |
|---|---|
| `index.html`, `assets/` | Static project page (no build step, no external libraries) |
| `paper/` | Camera-ready paper PDF |
| `poster/` | Workshop poster (PDF, 610 × 850 mm) |
| `data/` | Aggregate values **as reported in the paper** (Tables 2–4, §4) as CSV, plus files derived from them |
| `analysis/reanalysis.py` | **New** re-analysis code that recomputes the paper's composition, budget and bound figures from `data/` |

### What is *not* here

The industrial remote-monitoring reports and queries are private records and cannot be released.
The source study's training, scoring and evaluation code, checkpoints and logs are unavailable.
`analysis/reanalysis.py` is not that code: it only performs arithmetic on aggregate values printed in the paper.

## Reproduce the derived figures

```bash
python analysis/reanalysis.py           # prints every figure and checks it against the paper
python analysis/reanalysis.py --write   # also writes data/derived_*.csv
```

Standard library only (Python 3.9+).

## Local preview

Open `index.html` directly in a browser, or serve the folder:

```bash
python -m http.server 8000   # then open http://localhost:8000/
```

## Citation

```bibtex
@inproceedings{lim2026highquality,
  title     = {When ``High Quality'' Tracks ``In Domain'': A Data-Readiness
               Case Study in Technical Retrieval},
  author    = {Lim, Jooyoung and Hwang, Kyubum and Oh, Hayoung},
  booktitle = {NeurIPS 2026 Workshop on AI Data Readiness for
               Scientific Discovery (AIDaR)},
  address   = {Paris, France},
  year      = {2026},
  note      = {Non-archival workshop paper}
}
```

## Acknowledgments

Supported by the Sports and Tourism R&D Program through the Korea Creative Content Agency (KOCCA),
funded by the Ministry of Culture, Sports and Tourism in 2024 (grant number RS-2024-00344893).
