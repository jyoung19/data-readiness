/* Charts and interactions for the project page.
 * All values are copied from the paper's tables (see data/*.csv); nothing is computed
 * here except shares already reported in the paper. No external libraries. */
(function () {
  "use strict";

  // ---------- Data (mirrors data/*.csv) ----------
  const COMPOSITION = [ // Table 1 / data/derived_table1_composition.csv
    { source: "Power-engineering abstracts", corpus: 34.0, high: 55.2, enrich: 1.62, tokens: 343 },
    { source: "Korean scientific paper QA", corpus: 12.0, high: 18.5, enrich: 1.54, tokens: 121 },
    { source: "Korean–English tech. translation", corpus: 8.9, high: 2.7, enrich: 0.30, tokens: 90 },
    { source: "Book corpus", corpus: 33.7, high: 16.3, enrich: 0.48, tokens: 340 },
    { source: "Encyclopedia text", corpus: 11.4, high: 7.3, enrich: 0.64, tokens: 115 },
  ];
  const PE_BY_TIER = [ // Appendix C
    { tier: "Low tier", share: 17.4, frac: "23 / 132M", color: "var(--c-low)" },
    { tier: "Medium tier", share: 20.0, frac: "93 / 466M", color: "var(--c-mid)" },
    { tier: "High tier", share: 55.2, frac: "227 / 411M", color: "var(--c-high)" },
  ];
  const PE_CORPUS = 34.0;
  const HOLDOUT = [ // Appendix C / data/derived_stage_pool_shares.csv
    { pool: "Stage 1 pool (low + medium)", point: 19.4, lo: 17.7, hi: 19.8 },
    { pool: "Stage 2 pool (high)", point: 55.2, lo: 52.9, hi: 58.1 },
  ];
  const TABLE2 = [ // Table 2 / data/table2_selected_results.csv
    { name: "Base retriever, no adaptation", cpt: null, hit: 0.82, recall: 0.60, mrr: 0.54, row: 1 },
    { name: "FT S1,S2 only", cpt: 0, hit: 0.88, recall: 0.63, mrr: 0.62, row: 4 },
    { name: "CPT aggregated + FT S1,S2", cpt: 977, hit: 0.89, recall: 0.66, mrr: 0.66, row: 7 },
    { name: "CPT high tier only + FT S1,S2", cpt: 391, hit: 0.92, recall: 0.66, mrr: 0.69, row: 13, focus: true },
    { name: "CPT staged (S1→S2) + FT S1,S2", cpt: 977, hit: 0.93, recall: 0.68, mrr: 0.70, row: 14, focus: true },
  ];
  const TABLE3 = [ // Appendix A, Table 3 / data/table3_full_ablation.csv
    [1, "Base model", 0.82, 0.60, 0.54],
    [2, "Base + FT S1", 0.81, 0.58, 0.54],
    [3, "Base + FT S2", 0.88, 0.63, 0.61],
    [4, "Base + FT S1,S2", 0.88, 0.63, 0.62],
    [5, "CPT + FT S1", 0.78, 0.55, 0.49],
    [6, "CPT + FT S2", 0.87, 0.63, 0.63],
    [7, "CPT + FT S1,S2", 0.89, 0.66, 0.66],
    [8, "CPT S1 + FT S1", 0.74, 0.53, 0.45],
    [9, "CPT S1 + FT S2", 0.86, 0.65, 0.61],
    [10, "CPT S1 + FT S1,S2", 0.82, 0.61, 0.57],
    [11, "CPT S2 + FT S1", 0.74, 0.53, 0.45],
    [12, "CPT S2 + FT S2", 0.90, 0.64, 0.67],
    [13, "CPT S2 + FT S1,S2", 0.92, 0.66, 0.69],
    [14, "CPT S1,S2 + FT S1,S2", 0.93, 0.68, 0.70],
  ].map(([row, setting, hit, recall, mrr]) => ({ row, setting, hit, recall, mrr, sel: [1, 4, 7, 13, 14].includes(row) }));
  const STAGES = [ // §4, with FT S1,S2 held fixed (Table 3 rows 4, 10, 14)
    { label: "No CPT", ppl: 116.2, hit: 0.88 },
    { label: "After stage 1", ppl: 50.1, hit: 0.82 },
    { label: "After stage 2", ppl: 20.5, hit: 0.93 },
  ];
  const METRIC_NAME = { hit: "HitRate@10", recall: "Recall@10", mrr: "MRR@10" };

  // ---------- Helpers ----------
  const NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function text(parent, x, y, str, attrs) {
    const t = el("text", Object.assign({ x, y }, attrs || {}), parent);
    t.textContent = str;
    return t;
  }
  function newSvg(container, w, h) {
    container.textContent = "";
    const s = el("svg", { viewBox: `0 0 ${w} ${h}`, width: w, height: h, "aria-hidden": "true", focusable: "false" }, container);
    return s;
  }
  // Bar with 4px rounded data-end, square at the baseline (horizontal, growing right).
  function hbar(parent, x, y, w, h, fill) {
    const r = Math.min(4, w / 2, h / 2);
    if (w <= 0) return el("rect", { x, y, width: 0, height: h }, parent);
    const d = `M${x},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} H${x} Z`;
    return el("path", { d, fill, class: "mark" }, parent);
  }
  function fmtPct(v) { return v.toFixed(1) + "%"; }
  function fmt2(v) { return v.toFixed(2); }

  // ---------- Tooltip ----------
  const tip = document.getElementById("tooltip");
  function showTip(html, x, y) {
    tip.innerHTML = html;
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    let left = x + 14, top = y - r.height - 10;
    if (left + r.width > window.innerWidth - 8) left = x - r.width - 14;
    if (left < 8) left = 8;
    if (top < 8) top = y + 18;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  }
  function hideTip() { tip.hidden = true; }
  function interactive(g, html, chartEl) {
    g.setAttribute("data-tip", "");
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "img");
    g.setAttribute("aria-label", html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
    const on = (x, y) => { g.classList.add("hover"); chartEl.classList.add("dim"); showTip(html, x, y); };
    const off = () => { g.classList.remove("hover"); chartEl.classList.remove("dim"); hideTip(); };
    g.addEventListener("pointermove", (e) => on(e.clientX, e.clientY));
    g.addEventListener("pointerleave", off);
    g.addEventListener("focus", () => { const b = g.getBoundingClientRect(); on(b.left + b.width / 2, b.top); });
    g.addEventListener("blur", off);
  }
  window.addEventListener("scroll", hideTip, { passive: true });

  function xGrid(svg, x0, x1, y0, y1, ticks, scale, fmt) {
    const g = el("g", { class: "grid" }, svg);
    ticks.forEach((t, i) => {
      const x = scale(t);
      el("line", { x1: x, x2: x, y1: y0, y2: y1 }, g);
      text(svg, i === 0 ? x - 2 : x, y1 + 16, fmt(t), { "text-anchor": i === 0 ? "start" : "middle" });
    });
    el("line", { x1: x0, x2: x0, y1: y0, y2: y1, class: "baseline" }, svg);
  }

  // ---------- Chart 1: composition ----------
  function drawComposition(c) {
    const W = c.clientWidth, pad = { l: 4, r: 52 }, barH = 13, gap = 2, labelH = 20, groupGap = 16;
    const H = COMPOSITION.length * (labelH + barH * 2 + gap + groupGap) + 22;
    const svg = newSvg(c, W, H);
    const max = 60, sx = (v) => pad.l + (v / max) * (W - pad.l - pad.r);
    const plotBottom = H - 22;
    xGrid(svg, pad.l, W - pad.r, 0, plotBottom, [0, 20, 40, 60], sx, (t) => t + "%");
    COMPOSITION.forEach((d, i) => {
      const y = i * (labelH + barH * 2 + gap + groupGap);
      const g = el("g", {}, svg);
      text(g, pad.l, y + 14, d.source, { class: "lbl" });
      el("rect", { x: pad.l, y: y + labelH - 2, width: W - pad.l, height: barH * 2 + gap + 4, class: "hit" }, g);
      hbar(g, pad.l, y + labelH, sx(d.corpus) - pad.l, barH, "var(--c-ref)");
      text(g, sx(d.corpus) + 6, y + labelH + barH - 2, fmtPct(d.corpus), { class: "val" });
      hbar(g, pad.l, y + labelH + barH + gap, sx(d.high) - pad.l, barH, "var(--c-high)");
      text(g, sx(d.high) + 6, y + labelH + barH * 2 + gap - 2, fmtPct(d.high), { class: "val" });
      interactive(g, `<b>${d.source}</b><br>${d.tokens}M tokens<br>Full corpus: ${fmtPct(d.corpus)}<br>High-quality tier: ${fmtPct(d.high)}<br>Enrichment: ${fmt2(d.enrich)}×`, c);
    });
  }

  // ---------- Chart 2: enrichment ----------
  function drawEnrichment(c) {
    const data = COMPOSITION.slice().sort((a, b) => b.enrich - a.enrich);
    const W = c.clientWidth, pad = { l: 4, r: 46 }, barH = 16, labelH = 20, rowGap = 14;
    const H = data.length * (labelH + barH + rowGap) + 22;
    const svg = newSvg(c, W, H);
    const max = 2, sx = (v) => pad.l + (v / max) * (W - pad.l - pad.r);
    const plotBottom = H - 22;
    xGrid(svg, pad.l, W - pad.r, 0, plotBottom, [0, 0.5, 1, 1.5, 2], sx, (t) => t + "×");
    el("line", { x1: sx(1), x2: sx(1), y1: 0, y2: plotBottom, class: "ref-line" }, svg);
    data.forEach((d, i) => {
      const y = i * (labelH + barH + rowGap);
      const g = el("g", {}, svg);
      text(g, pad.l, y + 14, d.source, { class: "lbl" });
      el("rect", { x: pad.l, y: y + labelH - 2, width: W - pad.l, height: barH + 4, class: "hit" }, g);
      hbar(g, pad.l, y + labelH, sx(d.enrich) - pad.l, barH, d.enrich > 1 ? "var(--c-high)" : "var(--c-ref)");
      text(g, sx(d.enrich) + 6, y + labelH + barH - 3, fmt2(d.enrich) + "×", { class: "val" });
      interactive(g, `<b>${d.source}</b><br>High-tier share ${fmtPct(d.high)} ÷ corpus share ${fmtPct(d.corpus)}<br>= ${fmt2(d.enrich)}× ${d.enrich > 1 ? "(over-represented)" : "(under-represented)"}`, c);
    });
    text(svg, sx(1) + 4, plotBottom - 4, "1× = parity", { class: "axis-title" });
  }

  // ---------- Chart 3: PE share by tier ----------
  function drawTiers(c) {
    const W = c.clientWidth, pad = { l: 4, r: 52 }, barH = 20, labelH = 20, rowGap = 14;
    const H = PE_BY_TIER.length * (labelH + barH + rowGap) + 40;
    const svg = newSvg(c, W, H);
    const max = 60, sx = (v) => pad.l + (v / max) * (W - pad.l - pad.r);
    const top = 18, plotBottom = H - 22;
    xGrid(svg, pad.l, W - pad.r, top, plotBottom, [0, 20, 40, 60], sx, (t) => t + "%");
    PE_BY_TIER.forEach((d, i) => {
      const y = top + i * (labelH + barH + rowGap);
      const g = el("g", {}, svg);
      text(g, pad.l, y + 14, d.tier, { class: "lbl" });
      el("rect", { x: pad.l, y: y + labelH - 2, width: W - pad.l, height: barH + 4, class: "hit" }, g);
      hbar(g, pad.l, y + labelH, sx(d.share) - pad.l, barH, d.color);
      text(g, sx(d.share) + 6, y + labelH + barH - 5, fmtPct(d.share), { class: "val" });
      interactive(g, `<b>${d.tier}</b><br>Power-engineering abstracts: ${d.frac} tokens<br>= ${fmtPct(d.share)} of the tier`, c);
    });
    el("line", { x1: sx(PE_CORPUS), x2: sx(PE_CORPUS), y1: top - 4, y2: plotBottom, class: "ref-line" }, svg);
    text(svg, sx(PE_CORPUS), top - 8, `Corpus ${fmtPct(PE_CORPUS)}`, { "text-anchor": "middle", class: "axis-title" });
  }

  // ---------- Chart 4: holdout sensitivity ----------
  function drawHoldout(c) {
    const W = c.clientWidth, narrow = W < 440, pad = { l: 4, r: 16 }, rowH = narrow ? 78 : 64, top = 22;
    const H = top + HOLDOUT.length * rowH + 26;
    const svg = newSvg(c, W, H);
    const max = 70, sx = (v) => pad.l + (v / max) * (W - pad.l - pad.r);
    const plotBottom = H - 22;
    xGrid(svg, pad.l, W - pad.r, top, plotBottom, [0, 10, 20, 30, 40, 50, 60, 70], sx, (t) => (W < 420 && t % 20 ? "" : t + "%"));
    el("line", { x1: sx(PE_CORPUS), x2: sx(PE_CORPUS), y1: top - 4, y2: plotBottom, class: "ref-line" }, svg);
    text(svg, sx(PE_CORPUS), top - 8, `Corpus ${fmtPct(PE_CORPUS)}`, { "text-anchor": "middle", class: "axis-title" });
    HOLDOUT.forEach((d, i) => {
      const y = top + i * rowH;
      const g = el("g", {}, svg);
      const cy = y + (narrow ? 54 : 40);
      const t = text(g, pad.l, y + 18, d.pool + "  ", { class: "lbl" });
      const v = el("tspan", narrow ? { class: "val", x: pad.l, dy: 17 } : { class: "val" }, t);
      v.textContent = `${fmtPct(d.point)} (range ${d.lo}–${d.hi}%)`;
      el("rect", { x: pad.l, y: y + 2, width: W - pad.l - pad.r, height: rowH - 6, class: "hit" }, g);
      el("rect", { x: sx(d.lo) - 5, y: cy - 5, width: sx(d.hi) - sx(d.lo) + 10, height: 10, rx: 5, fill: "var(--c-low)", class: "mark" }, g);
      el("circle", { cx: sx(d.point), cy, r: 6, fill: "var(--c-high)", stroke: "#fff", "stroke-width": 2, class: "mark" }, g);
      interactive(g, `<b>${d.pool}</b><br>Power-engineering share before holdout: ${fmtPct(d.point)}<br>After any assignment of the holdout: ${d.lo}–${d.hi}%`, c);
    });
  }

  // ---------- Chart 5: retrieval (metric switch) ----------
  let currentMetric = "hit";
  function drawRetrieval(c) {
    const m = currentMetric;
    const W = c.clientWidth, pad = { l: 4, r: 40 }, barH = 18, labelH = 20, rowGap = 12;
    const H = TABLE2.length * (labelH + barH + rowGap) + 22;
    const svg = newSvg(c, W, H);
    const sx = (v) => pad.l + v * (W - pad.l - pad.r);
    const plotBottom = H - 22;
    xGrid(svg, pad.l, W - pad.r, 0, plotBottom, [0, 0.2, 0.4, 0.6, 0.8, 1], sx, (t) => t.toFixed(1));
    TABLE2.forEach((d, i) => {
      const y = i * (labelH + barH + rowGap);
      const g = el("g", {}, svg);
      const lbl = d.name + (d.cpt ? ` · ${d.cpt}M CPT tokens` : "");
      text(g, pad.l, y + 14, W < 460 ? d.name : lbl, { class: "lbl" });
      el("rect", { x: pad.l, y: y + labelH - 2, width: W - pad.l, height: barH + 4, class: "hit" }, g);
      hbar(g, pad.l, y + labelH, sx(d[m]) - pad.l, barH, d.focus ? "var(--c-high)" : "var(--c-low)");
      text(g, sx(d[m]) + 6, y + labelH + barH - 4, fmt2(d[m]), { class: "val" });
      const cpt = d.cpt === null ? "—" : d.cpt === 0 ? "0" : d.cpt + "M";
      interactive(g, `<b>${d.name}</b><br>CPT tokens: ${cpt}<br>HitRate@10 ${fmt2(d.hit)} · Recall@10 ${fmt2(d.recall)} · MRR@10 ${fmt2(d.mrr)}<br><span style="opacity:.8">Table 3, row ${d.row}</span>`, c);
    });
    c.setAttribute("aria-label", `Bar chart of ${METRIC_NAME[m]} for five conditions: ` +
      TABLE2.map((d) => `${d.name} ${fmt2(d[m])}`).join("; ") + ".");
  }
  function fillTable2() {
    const body = document.getElementById("table2-body");
    body.innerHTML = TABLE2.map((d) => `<tr><th scope="row">${d.name}</th><td class="num">${d.cpt === null ? "—" : d.cpt === 0 ? "0" : d.cpt + "M"}</td><td class="num">${fmt2(d.hit)}</td><td class="num">${fmt2(d.recall)}</td><td class="num">${fmt2(d.mrr)}</td></tr>`).join("");
  }
  function setupMetricSwitch() {
    const btns = document.querySelectorAll(".segmented [data-metric]");
    btns.forEach((b, idx) => {
      b.addEventListener("click", () => select(b));
      b.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const next = btns[(idx + (e.key === "ArrowRight" ? 1 : btns.length - 1)) % btns.length];
        select(next); next.focus();
      });
    });
    function select(b) {
      btns.forEach((x) => { x.setAttribute("aria-checked", String(x === b)); x.tabIndex = x === b ? 0 : -1; });
      currentMetric = b.dataset.metric;
      drawRetrieval(document.getElementById("chart-retrieval"));
    }
    btns.forEach((x) => { x.tabIndex = x.getAttribute("aria-checked") === "true" ? 0 : -1; });
  }

  // ---------- Chart 6: token budget ----------
  function drawBudget(c) {
    const data = [
      { name: "CPT high tier only", tokens: 391, hit: 0.92, focus: true },
      { name: "CPT aggregated pool", tokens: 977, hit: 0.89 },
      { name: "CPT staged (S1→S2)", tokens: 977, hit: 0.93 },
    ];
    const W = c.clientWidth, pad = { l: 4, r: 54 }, barH = 20, labelH = 20, rowGap = 14;
    const H = data.length * (labelH + barH + rowGap) + 22;
    const svg = newSvg(c, W, H);
    const max = 1000, sx = (v) => pad.l + (v / max) * (W - pad.l - pad.r);
    const plotBottom = H - 22;
    xGrid(svg, pad.l, W - pad.r, 0, plotBottom, [0, 250, 500, 750, 1000], sx, (t) => t + "M");
    data.forEach((d, i) => {
      const y = i * (labelH + barH + rowGap);
      const g = el("g", {}, svg);
      text(g, pad.l, y + 14, `${d.name} · HitRate@10 ${fmt2(d.hit)}`, { class: "lbl" });
      el("rect", { x: pad.l, y: y + labelH - 2, width: W - pad.l, height: barH + 4, class: "hit" }, g);
      hbar(g, pad.l, y + labelH, sx(d.tokens) - pad.l, barH, d.focus ? "var(--c-high)" : "var(--c-low)");
      text(g, sx(d.tokens) + 6, y + labelH + barH - 5, d.tokens + "M", { class: "val" });
      interactive(g, `<b>${d.name}</b><br>${d.tokens}M pretraining tokens${d.focus ? " (40.0% of 977M)" : ""}<br>HitRate@10 with FT S1,S2: ${fmt2(d.hit)}`, c);
    });
  }

  // ---------- Charts 7–8: stage line charts (separate scales, never dual-axis) ----------
  function drawStageLine(c, key, domain, ticks, fmt, name) {
    const W = c.clientWidth, H = 230, pad = { l: 44, r: 28, t: 26, b: 34 };
    const svg = newSvg(c, W, H);
    const sx = (i) => pad.l + 20 + i * ((W - pad.l - pad.r - 40) / (STAGES.length - 1));
    const sy = (v) => pad.t + (1 - (v - domain[0]) / (domain[1] - domain[0])) * (H - pad.t - pad.b);
    const g0 = el("g", { class: "grid" }, svg);
    ticks.forEach((t) => {
      el("line", { x1: pad.l, x2: W - pad.r, y1: sy(t), y2: sy(t) }, g0);
      text(svg, pad.l - 8, sy(t) + 4, fmt(t), { "text-anchor": "end" });
    });
    el("line", { x1: pad.l, x2: W - pad.r, y1: H - pad.b, y2: H - pad.b, class: "baseline" }, svg);
    const pts = STAGES.map((d, i) => [sx(i), sy(d[key])]);
    el("polyline", { points: pts.map((p) => p.join(",")).join(" "), fill: "none", stroke: "var(--c-high)", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
    STAGES.forEach((d, i) => {
      const [x, y] = pts[i];
      text(svg, x, H - pad.b + 20, d.label, { "text-anchor": "middle" });
      const g = el("g", {}, svg);
      el("rect", { x: x - 30, y: pad.t - 20, width: 60, height: H - pad.t - pad.b + 20, class: "hit" }, g);
      el("circle", { cx: x, cy: y, r: 5, fill: "var(--c-high)", stroke: "#fff", "stroke-width": 2, class: "mark" }, g);
      text(g, x, y - 12, fmt(d[key]), { class: "val", "text-anchor": "middle" });
      interactive(g, `<b>${d.label}</b><br>${name}: ${fmt(d[key])}`, c);
    });
  }

  // ---------- Ablation table ----------
  const sortState = { key: "row", dir: "asc" };
  function renderAblation() {
    const onlySel = document.getElementById("only-selected").checked;
    let rows = TABLE3.filter((r) => !onlySel || r.sel);
    const k = sortState.key, s = sortState.dir === "asc" ? 1 : -1;
    rows = rows.slice().sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : a.row - b.row) * s);
    const cell = (v) => `<td class="num"><span class="cell"><span class="mini" style="width:${Math.round(v * 70)}px" aria-hidden="true"></span>${fmt2(v)}</span></td>`;
    document.getElementById("ablation-body").innerHTML = rows.map((r) =>
      `<tr class="${r.sel ? "sel" : ""}"><td>${r.row}</td><td class="setting">${r.setting}${r.sel ? '<span class="tag">Table 2</span>' : ""}</td>${cell(r.hit)}${cell(r.recall)}${cell(r.mrr)}</tr>`).join("");
    document.querySelectorAll("#ablation-table th button").forEach((b) => {
      if (b.dataset.sort === k) b.setAttribute("data-dir", sortState.dir); else b.removeAttribute("data-dir");
      const th = b.closest("th");
      th.setAttribute("aria-sort", b.dataset.sort === k ? (sortState.dir === "asc" ? "ascending" : "descending") : "none");
    });
  }
  function setupAblation() {
    document.querySelectorAll("#ablation-table th button").forEach((b) => {
      b.addEventListener("click", () => {
        const key = b.dataset.sort;
        if (sortState.key === key) sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
        else { sortState.key = key; sortState.dir = ["hit", "recall", "mrr"].includes(key) ? "desc" : "asc"; }
        renderAblation();
      });
    });
    document.getElementById("only-selected").addEventListener("change", renderAblation);
    renderAblation();
  }

  // ---------- BibTeX copy ----------
  function setupCopy() {
    const btn = document.getElementById("copy-bibtex"), status = document.getElementById("copy-status");
    btn.addEventListener("click", async () => {
      const txt = document.getElementById("bibtex-code").textContent;
      let ok = false;
      try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) {
        const ta = document.createElement("textarea");
        ta.value = txt; document.body.appendChild(ta); ta.select();
        try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
        ta.remove();
      }
      btn.textContent = ok ? "Copied" : "Select and copy";
      status.textContent = ok ? "BibTeX copied to clipboard" : "Copy failed; select the text manually";
      setTimeout(() => { btn.textContent = "Copy"; }, 1800);
    });
  }

  // ---------- Boot ----------
  const charts = [
    ["chart-composition", drawComposition],
    ["chart-enrichment", drawEnrichment],
    ["chart-tiers", drawTiers],
    ["chart-holdout", drawHoldout],
    ["chart-retrieval", drawRetrieval],
    ["chart-budget", drawBudget],
    ["chart-ppl", (c) => drawStageLine(c, "ppl", [0, 130], [0, 40, 80, 120], (v) => v.toFixed(v % 1 ? 1 : 0), "Pseudo-perplexity")],
    ["chart-hit", (c) => drawStageLine(c, "hit", [0.78, 0.96], [0.80, 0.85, 0.90, 0.95], fmt2, "HitRate@10")],
  ];
  function drawAll() {
    charts.forEach(([id, fn]) => { const c = document.getElementById(id); if (c && c.clientWidth) fn(c); });
  }
  function boot() {
    fillTable2();
    setupMetricSwitch();
    setupAblation();
    setupCopy();
    drawAll();
    let last = window.innerWidth, t;
    window.addEventListener("resize", () => {
      clearTimeout(t);
      t = setTimeout(() => { if (window.innerWidth !== last) { last = window.innerWidth; drawAll(); } }, 120);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
