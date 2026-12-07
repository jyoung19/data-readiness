# data/

Aggregate values **as reported in the paper** (camera-ready, NeurIPS 2026 AIDaR Workshop).
No new experiment was run, and no per-document, per-query or industrial record is included.

| File | Source in the paper |
|---|---|
| `table4_source_by_tier_tokens.csv` | Appendix C, Table 4 (tokens in millions, by source and readiness tier) |
| `table3_full_ablation.csv` | Appendix A, Table 3 (complete ablation as reported in the source study) |
| `table2_selected_results.csv` | §2–4, Table 2 (rows 1, 4, 7, 13, 14 of Table 3, with CPT token budgets) |
| `pseudo_perplexity_vs_hitrate.csv` | §4, "Intrinsic metrics and retrieval outcomes" |
| `derived_*.csv` | Written by `analysis/reanalysis.py` from the files above |

Notes carried over from the paper:

- The source study's two tables disagree slightly on corpus totals (1,009M vs. 338M/343M for abstracts).
  All composition figures use the source-by-tier table (Table 4).
- The source study does not identify which evaluation set the ablation reports (Appendix E),
  and gives no seeds, variance or per-query outcomes. Differences of a few points are descriptive, not inferential.
- `S1;S2` means the full easy-to-hard fine-tuning curriculum (S1 then S2).
