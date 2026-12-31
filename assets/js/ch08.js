// Chapter 8 (Frequency Response): Bode plots, sinusoidal responses,
// resonance, vibration modes, and the drawings for the demos.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, fmt, el, mathText, sansText, arrowMarker, nextId, hatch, springPath, planeAxes } from "./me3017.js";
import { polyEval, polyMul, tf } from "./tf.js";

const SANS_FONT = '"Roboto", "Helvetica Neue", Arial, sans-serif';

function svgBox(width, height, title) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = title;
  return svg;
}

// ---------------------------------------------------------------------------
// Frequency response
// ---------------------------------------------------------------------------

const cdiv = ([a, b], [c, d]) => { const q = c * c + d * d; return [(a * c + b * d) / q, (b * c - a * d) / q]; };

/** G(jω) as [re, im] for a transfer function { num, den }. */
export function freqResp(g, w) {
  return cdiv(polyEval(g.num, [0, w]), polyEval(g.den, [0, w]));
}

/** n frequencies spaced evenly in log10 between 10^a and 10^b. */
export const logspace = (a, b, n = 400) => Array.from({ length: n }, (_, i) => 10 ** (a + ((b - a) * i) / (n - 1)));

/** Number of trailing zero coefficients, so the multiplicity of the root at s = 0. */
function originOrder(p) {
  let n = 0;
  for (let i = p.length - 1; i > 0 && Math.abs(p[i]) < 1e-14; i--) n++;
  return n;
}

/**
 * Gain (dB) and unwrapped phase (degrees) of g at the frequencies w.
 * The phase starts on the branch nearest 90° times (zeros - poles at the origin).
 */
export function bode(g, w) {
  const mag = [], phase = [];
  let prev = null;
  const start = 90 * (originOrder(g.num) - originOrder(g.den));
  for (const wi of w) {
    const [re, im] = freqResp(g, wi);
    mag.push(20 * Math.log10(Math.hypot(re, im)));
    let p = (Math.atan2(im, re) * 180) / Math.PI;
    const ref = prev === null ? start : prev;
    while (p - ref > 180) p -= 360;
    while (p - ref <= -180) p += 360;
    phase.push(p);
    prev = p;
  }
  return { w, mag, phase };
}

/** Gain |G(jω)| and phase ∠G(jω) in degrees at one frequency (phase in (-180, 180]). */
export function gainPhase(g, w) {
  const [re, im] = freqResp(g, w);
  return { gain: Math.hypot(re, im), phase: (Math.atan2(im, re) * 180) / Math.PI };
}

// ---------------------------------------------------------------------------
// Basic factors and their straight-line asymptotes
// A factor is one of
//   { type: "gain", K }            K
//   { type: "origin", n }          s^n (n < 0 for integrators)
//   { type: "pole", wc }           1 / (s/wc + 1)
//   { type: "zero", wc }           s/wc + 1
//   { type: "pair", wn, zeta }     wn² / (s² + 2 zeta wn s + wn²)
// ---------------------------------------------------------------------------

const lg = Math.log10;

/** Straight-line (asymptotic) gain in dB and phase in degrees of one factor at w. */
export function factorAsymptote(f, w) {
  switch (f.type) {
    case "gain": return { mag: 20 * lg(Math.abs(f.K)), phase: f.K < 0 ? -180 : 0 };
    case "origin": return { mag: 20 * f.n * lg(w), phase: 90 * f.n };
    case "pole":
    case "zero": {
      const s = f.type === "zero" ? 1 : -1, r = w / f.wc;
      const phase = r <= 0.1 ? 0 : r >= 10 ? 90 * s : 45 * s * (lg(r) + 1);
      return { mag: r <= 1 ? 0 : 20 * s * lg(r), phase };
    }
    case "pair": {
      const r = w / f.wn;
      const phase = r <= 0.1 ? 0 : r >= 10 ? -180 : -90 * (lg(r) + 1);
      return { mag: r <= 1 ? 0 : -40 * lg(r), phase };
    }
    default: throw new Error(`unknown factor ${f.type}`);
  }
}

/** Exact gain in dB and phase in degrees of one factor at w (phase continuous in w). */
export function factorExact(f, w) {
  const deg = 180 / Math.PI;
  switch (f.type) {
    case "gain": return { mag: 20 * lg(Math.abs(f.K)), phase: f.K < 0 ? -180 : 0 };
    case "origin": return { mag: 20 * f.n * lg(w), phase: 90 * f.n };
    case "pole":
    case "zero": {
      const s = f.type === "zero" ? 1 : -1, r = w / f.wc;
      return { mag: 10 * s * lg(1 + r * r), phase: s * Math.atan(r) * deg };
    }
    case "pair": {
      const r = w / f.wn;
      return { mag: -10 * lg((1 - r * r) ** 2 + (2 * f.zeta * r) ** 2), phase: -Math.atan2(2 * f.zeta * r, 1 - r * r) * deg };
    }
    default: throw new Error(`unknown factor ${f.type}`);
  }
}

/** Sum of the factors' curves at the frequencies w: { w, mag, phase }. */
export function factorCurves(factors, w, { exact = true } = {}) {
  const fn = exact ? factorExact : factorAsymptote;
  const mag = w.map(() => 0), phase = w.map(() => 0);
  for (const f of factors) {
    w.forEach((wi, i) => { const r = fn(f, wi); mag[i] += r.mag; phase[i] += r.phase; });
  }
  return { w, mag, phase };
}

/** Transfer function of one factor. */
export function factorTF(f) {
  switch (f.type) {
    case "gain": return tf([f.K], [1]);
    case "origin": {
      const p = [1, ...new Array(Math.abs(f.n)).fill(0)];
      return f.n >= 0 ? tf(p, [1]) : tf([1], p);
    }
    case "pole": return tf([1], [1 / f.wc, 1]);
    case "zero": return tf([1 / f.wc, 1], [1]);
    case "pair": return tf([f.wn * f.wn], [1, 2 * f.zeta * f.wn, f.wn * f.wn]);
    default: throw new Error(`unknown factor ${f.type}`);
  }
}

/** Product of the factors as one transfer function. */
export function factorsTF(factors) {
  return factors.map(factorTF).reduce((g, h) => tf(polyMul(g.num, h.num), polyMul(g.den, h.den)), tf([1], [1]));
}

const num3 = (v) => Number(v.toPrecision(3)).toString();

/** Short text for one factor, such as "1/(0.5s + 1)". */
export function factorText(f) {
  switch (f.type) {
    case "gain": return num3(f.K);
    case "origin": {
      const p = Math.abs(f.n) === 1 ? "s" : `s${["", "", "²", "³", "⁴"][Math.abs(f.n)]}`;
      return f.n > 0 ? p : f.n < 0 ? `1/${p}` : "1";
    }
    case "pole": return `1/(${f.wc === 1 ? "" : num3(1 / f.wc)}s + 1)`;
    case "zero": return `(${f.wc === 1 ? "" : num3(1 / f.wc)}s + 1)`;
    case "pair": return `${num3(f.wn * f.wn)}/(s² + ${num3(2 * f.zeta * f.wn)}s + ${num3(f.wn * f.wn)})`;
    default: return "?";
  }
}

// ---------------------------------------------------------------------------
// Bode plot: gain and phase panels over a shared logarithmic frequency axis
// ---------------------------------------------------------------------------

const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
export const pow10Text = (k) => `10${String(k).split("").map((c) => SUP[c]).join("")}`;

function stepTicks(lo, hi, steps, maxTicks = 7) {
  const span = hi - lo;
  const step = steps.find((s) => span / s <= maxTicks) || steps[steps.length - 1];
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.abs(v) < 1e-9 ? 0 : v);
  return { step, ticks: out };
}

function autoDomain(arrays, steps, pad, minSpan) {
  let lo = Infinity, hi = -Infinity;
  for (const a of arrays) for (const v of a) if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (!isFinite(lo)) { lo = -1; hi = 1; }
  lo -= pad; hi += pad;
  if (hi - lo < minSpan) { const c = (hi + lo) / 2; lo = c - minSpan / 2; hi = c + minSpan / 2; }
  const span = hi - lo;
  const step = steps.find((s) => span / s <= 6) || steps[steps.length - 1];
  return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
}

/** Linear interpolation of y over log10(w), for sorted w. */
function interpLog(w, y, wq) {
  if (wq <= w[0]) return y[0];
  if (wq >= w[w.length - 1]) return y[y.length - 1];
  let lo = 0, hi = w.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (w[mid] <= wq) lo = mid; else hi = mid; }
  const a = (lg(wq) - lg(w[lo])) / (lg(w[hi]) - lg(w[lo]));
  return y[lo] + a * (y[hi] - y[lo]);
}

/**
 * Bode plot.
 *
 * series: [{ w, mag, phase, name, color, dash, width, kind, legend }], where
 *   kind is "line" (default), "points" (measured dots), or "stems" (gain only,
 *   drawn up from the bottom of the gain panel, for the harmonics of a signal).
 * Returns a <div> with .setMarker(w, { mag, phase }) to mark one frequency
 * (values default to series[markerIndex] there; pass w = null to hide it).
 * onPick(w) is called when the reader clicks a frequency.
 */
export function bodePlot({
  series = [], width = 640, height = 430, wDomain = [0.01, 100], magDomain = null, phaseDomain = null,
  showPhase = true, legend = true, xlabel = "frequency ω (rad/s)", magLabel = "gain (dB)", phaseLabel = "phase (°)",
  markerIndex = 0, markerColor = C.navy, onPick = null, title = "Bode plot", wUnit = "rad/s", wSymbol = "ω",
} = {}) {
  const wrap = document.createElement("div");
  wrap.style.position = "relative";
  wrap.style.maxWidth = `${width}px`;

  const named = series.filter((s) => s.name && s.legend !== false);
  if (legend && named.length > 1) {
    const row = document.createElement("div");
    row.style.cssText = `display:flex;gap:16px;flex-wrap:wrap;font:13px ${SANS_FONT};color:${C.navy};margin:2px 0 4px`;
    for (const s of named) {
      const item = document.createElement("span");
      item.style.cssText = "display:inline-flex;align-items:center;gap:6px";
      const sw = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      sw.setAttribute("width", 22); sw.setAttribute("height", 10);
      if (s.kind === "points") el("circle", { cx: 11, cy: 5, r: 4, fill: s.color, stroke: C.white, "stroke-width": 1 }, sw);
      else el("line", { x1: 1, y1: 5, x2: 21, y2: 5, stroke: s.color, "stroke-width": s.kind === "stems" ? 3 : 2.5, "stroke-dasharray": s.dash || null, "stroke-linecap": "round" }, sw);
      item.appendChild(sw);
      item.appendChild(document.createTextNode(s.name));
      row.appendChild(item);
    }
    wrap.appendChild(row);
  }

  const m = { top: 10, right: 18, bottom: 44, left: 62 };
  const gap = showPhase ? 22 : 0;
  const iw = width - m.left - m.right;
  const ihAll = height - m.top - m.bottom - gap;
  const magH = showPhase ? Math.round(ihAll * 0.55) : ihAll;
  const phH = ihAll - magH;
  const magTop = m.top, phTop = m.top + magH + gap;

  const [l0, l1] = [lg(wDomain[0]), lg(wDomain[1])];
  const sx = (w) => m.left + ((lg(w) - l0) / (l1 - l0)) * iw;
  const inRange = (s, key) => s[key] ? s[key].filter((_, i) => s.w[i] >= wDomain[0] && s.w[i] <= wDomain[1]) : [];
  const mD = magDomain || autoDomain(series.map((s) => inRange(s, "mag")), [5, 10, 20, 40, 60, 100], 3, 20);
  const pD = phaseDomain || autoDomain(series.map((s) => inRange(s, "phase")), [15, 30, 45, 90, 180], 5, 90);
  const syM = (v) => magTop + (1 - (v - mD[0]) / (mD[1] - mD[0])) * magH;
  const syP = (v) => phTop + (1 - (v - pD[0]) / (pD[1] - pD[0])) * phH;

  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.overflow = "visible";
  wrap.appendChild(svg);
  el("title", {}, svg).textContent = title;
  const defs = el("defs", {}, svg);

  const panels = [{ top: magTop, h: magH, D: mD, sy: syM, key: "mag", label: magLabel, steps: [5, 10, 20, 40, 60, 100] }];
  if (showPhase) panels.push({ top: phTop, h: phH, D: pD, sy: syP, key: "phase", label: phaseLabel, steps: [15, 30, 45, 90, 180] });

  for (const P of panels) {
    // Decade and minor grid lines.
    for (let k = Math.floor(l0); k <= Math.ceil(l1); k++) {
      for (let j = 1; j <= 9; j++) {
        const w = j * 10 ** k;
        if (w < wDomain[0] * 0.999 || w > wDomain[1] * 1.001) continue;
        el("line", { x1: sx(w), x2: sx(w), y1: P.top, y2: P.top + P.h, stroke: C.gray_light, "stroke-width": j === 1 ? 1 : 0.6, "stroke-opacity": j === 1 ? 1 : 0.6 }, svg);
      }
    }
    for (const v of stepTicks(P.D[0], P.D[1], P.steps, 6).ticks) {
      el("line", { x1: m.left, x2: m.left + iw, y1: P.sy(v), y2: P.sy(v), stroke: C.gray_light, "stroke-width": v === 0 ? 1.5 : 1 }, svg);
      sansText(svg, m.left - 8, P.sy(v), fmt(v), { anchor: "end", color: C.gray, size: 12 });
    }
    el("line", { x1: m.left, x2: m.left, y1: P.top, y2: P.top + P.h, stroke: C.navy }, svg);
    el("line", { x1: m.left, x2: m.left + iw, y1: P.top + P.h, y2: P.top + P.h, stroke: C.navy }, svg);
    const yl = sansText(svg, 16, P.top + P.h / 2, P.label, { anchor: "middle", size: 13 });
    yl.setAttribute("transform", `rotate(-90 16 ${P.top + P.h / 2})`);
    const clipId = nextId("bclip");
    el("rect", { x: m.left, y: P.top - 3, width: iw + 3, height: P.h + 6 }, el("clipPath", { id: clipId }, defs));
    P.g = el("g", { "clip-path": `url(#${clipId})` }, svg);
  }
  const bottomP = panels[panels.length - 1];
  for (let k = Math.ceil(l0 - 1e-9); k <= Math.floor(l1 + 1e-9); k++) {
    const x = sx(10 ** k);
    for (const P of panels) el("line", { x1: x, x2: x, y1: P.top + P.h, y2: P.top + P.h + 4, stroke: C.navy }, svg);
    sansText(svg, x, bottomP.top + bottomP.h + 17, pow10Text(k), { anchor: "middle", color: C.gray, size: 12 });
  }
  sansText(svg, m.left + iw / 2, height - 6, xlabel, { anchor: "middle", size: 13 });

  for (const s of series) {
    for (const P of panels) {
      const ys = s[P.key];
      if (!ys) continue;
      if (s.kind === "points") {
        s.w.forEach((w, i) => {
          if (w < wDomain[0] || w > wDomain[1]) return;
          el("circle", { cx: sx(w), cy: P.sy(ys[i]), r: 4.5, fill: s.color, stroke: C.white, "stroke-width": 1.5 }, P.g);
        });
      } else if (s.kind === "stems") {
        if (P.key !== "mag") continue;
        s.w.forEach((w, i) => {
          if (w < wDomain[0] || w > wDomain[1]) return;
          const x = sx(w) + (s.offset || 0);
          el("line", { x1: x, x2: x, y1: P.top + P.h, y2: P.sy(ys[i]), stroke: s.color, "stroke-width": s.width || 3, "stroke-linecap": "butt", "stroke-opacity": s.opacity ?? 1 }, P.g);
          el("circle", { cx: x, cy: P.sy(ys[i]), r: 3, fill: s.color, "fill-opacity": s.opacity ?? 1 }, P.g);
        });
      } else {
        const d = s.w.map((w, i) => `${i ? "L" : "M"}${sx(w).toFixed(1)},${P.sy(Math.max(P.D[0] - 1e3, Math.min(P.D[1] + 1e3, ys[i]))).toFixed(1)}`).join("");
        el("path", {
          d, fill: "none", stroke: s.color, "stroke-width": s.width || LINE.curve, "stroke-dasharray": s.dash || null,
          "stroke-opacity": s.opacity ?? 1, "stroke-linejoin": "round", "stroke-linecap": "round",
        }, P.g);
      }
    }
  }

  // Marker for one frequency.
  const marker = el("g", { display: "none" }, svg);
  const mLines = panels.map((P) => el("line", { y1: P.top, y2: P.top + P.h, stroke: markerColor, "stroke-width": 1.5, "stroke-dasharray": "5,4" }, marker));
  const mDots = panels.map(() => el("circle", { r: 6, fill: (series[markerIndex] || {}).color || markerColor, stroke: C.white, "stroke-width": 2 }, marker));
  const mText = panels.map(() => {
    const t = sansText(marker, 0, 0, "", { size: 13, weight: 700, color: markerColor });
    t.setAttribute("paint-order", "stroke"); t.setAttribute("stroke", C.white); t.setAttribute("stroke-width", 4);
    return t;
  });
  wrap.setMarker = (w, vals = {}) => {
    if (w === null || w === undefined || !(w >= wDomain[0] && w <= wDomain[1])) { marker.setAttribute("display", "none"); return; }
    const s = series[markerIndex];
    const x = sx(w);
    panels.forEach((P, i) => {
      mLines[i].setAttribute("x1", x); mLines[i].setAttribute("x2", x);
      const v = vals[P.key] ?? (s && s[P.key] ? interpLog(s.w, s[P.key], w) : null);
      if (v === null || !isFinite(v)) { mDots[i].setAttribute("visibility", "hidden"); mText[i].textContent = ""; return; }
      const y = Math.max(P.top, Math.min(P.top + P.h, P.sy(v)));
      mDots[i].setAttribute("visibility", "visible");
      mDots[i].setAttribute("cx", x); mDots[i].setAttribute("cy", y);
      const right = x < m.left + iw - 90;
      mText[i].setAttribute("x", right ? x + 10 : x - 10);
      mText[i].setAttribute("text-anchor", right ? "start" : "end");
      mText[i].setAttribute("y", y < P.top + 16 ? y + 14 : y - 12);
      mText[i].textContent = P.key === "mag" ? `${fmt(v, 3)} dB` : `${fmt(v, 3)}°`;
    });
    marker.setAttribute("display", "inline");
  };

  // Hover crosshair with a tooltip, and click to pick a frequency.
  const hover = el("g", { visibility: "hidden" }, svg);
  const hLines = panels.map((P) => el("line", { y1: P.top, y2: P.top + P.h, stroke: C.gray, "stroke-width": 1 }, hover));
  const tip = document.createElement("div");
  tip.className = "me-tooltip";
  tip.style.display = "none";
  wrap.appendChild(tip);
  const lineSeries = series.filter((s) => (s.kind || "line") === "line" && s.name);
  const overlay = el("rect", { x: m.left, y: m.top, width: iw, height: ihAll + gap, fill: "transparent", style: onPick ? "cursor:crosshair" : null }, svg);
  const wAt = (ev) => {
    const box = svg.getBoundingClientRect();
    const xv = ((ev.clientX - box.left) / box.width) * width;
    return 10 ** (l0 + Math.max(0, Math.min(1, (xv - m.left) / iw)) * (l1 - l0));
  };
  overlay.addEventListener("pointermove", (ev) => {
    const w = wAt(ev), box = svg.getBoundingClientRect();
    hLines.forEach((l) => { l.setAttribute("x1", sx(w)); l.setAttribute("x2", sx(w)); });
    hover.setAttribute("visibility", "visible");
    const lines = [`${wSymbol} = ${fmt(w)} ${wUnit}`];
    for (const s of lineSeries.slice(0, 3)) {
      const parts = [`${fmt(interpLog(s.w, s.mag, w), 3)} dB`];
      if (showPhase && s.phase) parts.push(`${fmt(interpLog(s.w, s.phase, w), 3)}°`);
      lines.push(`${s.name}: ${parts.join(", ")}`);
    }
    if (onPick) lines.push("click to choose this frequency");
    tip.innerHTML = lines.join("<br>");
    tip.style.display = "block";
    const left = (sx(w) / width) * box.width + 12;
    tip.style.left = `${Math.max(0, Math.min(left, box.width - tip.offsetWidth - 4))}px`;
    tip.style.top = `${ev.clientY - box.top - 10}px`;
  });
  overlay.addEventListener("pointerleave", () => { hover.setAttribute("visibility", "hidden"); tip.style.display = "none"; });
  if (onPick) overlay.addEventListener("click", (ev) => onPick(wAt(ev)));
  wrap.sx = sx;
  return wrap;
}

/**
 * Bode plot of a product of basic factors: the exact curve, the sum of the
 * straight-line asymptotes, and (optionally) each factor's asymptote.
 */
export function factorBode(factors, { wDomain = [0.01, 100], n = 400, showFactors = true, ...opts } = {}) {
  const w = logspace(lg(wDomain[0]), lg(wDomain[1]), n);
  const exact = factorCurves(factors, w, { exact: true });
  const asym = factorCurves(factors, w, { exact: false });
  const series = [{ ...exact, name: "exact", color: C.blue }];
  series.push({ ...asym, name: "sum of asymptotes", color: C.orange, dash: "7,5", width: 2.25 });
  if (showFactors) {
    factors.forEach((f, i) => {
      const c = factorCurves([f], w, { exact: false });
      series.push({ ...c, name: "asymptotes of each factor", legend: i === 0, color: C.gray, dash: "2,4", width: 1.75 });
    });
  }
  return bodePlot({ series, wDomain, ...opts });
}

/** Bode plot of one basic factor, with its exact curve and asymptotes. */
export function basicFactorPlot(kind, { width = 560, height = 320 } = {}) {
  const [label, factor, magDomain, phaseDomain] = {
    integrator: ["an integrator, 1/s", { type: "origin", n: -1 }, [-60, 60], [-135, 45]],
    differentiator: ["a differentiator, s", { type: "origin", n: 1 }, [-60, 60], [-45, 135]],
    first: ["a first-order system, 1/(Ts + 1) with T = 1 s", { type: "pole", wc: 1 }, [-60, 20], [-135, 45]],
    second: ["a second-order system with natural frequency 1 rad/s and damping ratio 0.2", { type: "pair", wn: 1, zeta: 0.2 }, [-80, 20], [-225, 45]],
  }[kind];
  const w = logspace(-2, 2, 400);
  return bodePlot({
    series: [
      { ...factorCurves([factor], w, { exact: true }), name: "exact", color: C.blue },
      { ...factorCurves([factor], w, { exact: false }), name: "asymptotes", color: C.orange, dash: "7,5", width: 2.25 },
    ],
    wDomain: [0.01, 100], magDomain, phaseDomain, width, height, title: `Bode plot of ${label}`,
  });
}

// ---------------------------------------------------------------------------
// Steady-state sinusoid: measure gain and phase from a simulated signal
// ---------------------------------------------------------------------------

/**
 * Amplitude and phase (degrees) of the ω-component of y over the last `periods`
 * full periods, by projecting y onto sin(ωt) and cos(ωt).
 */
export function lockIn(t, y, w, periods = 2) {
  const T = (2 * Math.PI) / w, tEnd = t[t.length - 1], t0 = tEnd - periods * T;
  let a = 0, b = 0, n = 0;
  for (let i = 0; i < t.length; i++) {
    if (t[i] < t0) continue;
    a += y[i] * Math.sin(w * t[i]); b += y[i] * Math.cos(w * t[i]); n++;
  }
  a *= 2 / n; b *= 2 / n;
  return { amp: Math.hypot(a, b), phase: (Math.atan2(b, a) * 180) / Math.PI };
}

// ---------------------------------------------------------------------------
// Live animation helpers
// ---------------------------------------------------------------------------

/** Returns () => true while node is on screen, so live demos pause when scrolled away. */
export function visibleFlag(node) {
  let vis = true;
  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver((es) => { vis = es[es.length - 1].isIntersecting; }).observe(node);
  }
  return () => vis && node.isConnected;
}

/**
 * Scrolling plot of several signals over the last `window` seconds.
 * Returns a <div> with .push(t, [y1, y2, ...]) and .reset().
 */
export function liveChart({ series, width = 640, height = 180, window: win = 6, yDomain = [-1, 1], ylabel = "" } = {}) {
  const wrap = document.createElement("div");
  wrap.style.maxWidth = `${width}px`;
  const row = document.createElement("div");
  row.style.cssText = `display:flex;gap:16px;flex-wrap:wrap;font:13px ${SANS_FONT};color:${C.navy};margin:2px 0 4px`;
  for (const s of series) {
    const item = document.createElement("span");
    item.style.cssText = "display:inline-flex;align-items:center;gap:6px";
    const sw = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    sw.setAttribute("width", 22); sw.setAttribute("height", 10);
    el("line", { x1: 1, y1: 5, x2: 21, y2: 5, stroke: s.color, "stroke-width": 2.5, "stroke-dasharray": s.dash || null }, sw);
    item.appendChild(sw); item.appendChild(document.createTextNode(s.name)); row.appendChild(item);
  }
  wrap.appendChild(row);
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  wrap.appendChild(svg);
  el("title", {}, svg).textContent = `Live plot of ${series.map((s) => s.name).join(" and ")} over the last ${win} seconds`;
  const m = { top: 8, right: 16, bottom: 38, left: 62 };
  const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
  const [y0, y1] = yDomain;
  const sy = (v) => m.top + (1 - (Math.max(y0, Math.min(y1, v)) - y0) / (y1 - y0)) * ih;
  for (const v of stepTicks(y0, y1, [0.5, 1, 2, 2.5, 5, 10, 20, 50], 5).ticks) {
    el("line", { x1: m.left, x2: m.left + iw, y1: sy(v), y2: sy(v), stroke: C.gray_light, "stroke-width": v === 0 ? 1.5 : 1 }, svg);
    sansText(svg, m.left - 8, sy(v), fmt(v), { anchor: "end", color: C.gray, size: 12 });
  }
  el("line", { x1: m.left, x2: m.left, y1: m.top, y2: m.top + ih, stroke: C.navy }, svg);
  el("line", { x1: m.left, x2: m.left + iw, y1: m.top + ih, y2: m.top + ih, stroke: C.navy }, svg);
  const yl = sansText(svg, 14, m.top + ih / 2, ylabel, { anchor: "middle", size: 13 });
  yl.setAttribute("transform", `rotate(-90 14 ${m.top + ih / 2})`);
  sansText(svg, m.left + iw / 2, height - 4, "time t (s)", { anchor: "middle", size: 13 });
  const ticks = el("g", {}, svg);
  const clipId = nextId("sclip");
  el("rect", { x: m.left, y: m.top - 6, width: iw + 8, height: ih + 12 }, el("clipPath", { id: clipId }, el("defs", {}, svg)));
  const plotG = el("g", { "clip-path": `url(#${clipId})` }, svg);
  const paths = series.map((s) => el("path", { fill: "none", stroke: s.color, "stroke-width": s.width || LINE.curve, "stroke-dasharray": s.dash || null, "stroke-linejoin": "round" }, plotG));
  let ts = [], ys = [];
  const draw = () => {
    ticks.replaceChildren();
    if (!ts.length) { paths.forEach((p) => p.setAttribute("d", "")); return; }
    const tEnd = Math.max(win, ts[ts.length - 1]), tStart = tEnd - win;
    const sx = (v) => m.left + ((v - tStart) / win) * iw;
    paths.forEach((p, j) => p.setAttribute("d", ts.map((tv, i) => `${i ? "L" : "M"}${sx(tv).toFixed(1)},${sy(ys[i][j]).toFixed(1)}`).join("")));
    for (let v = Math.ceil(tStart); v <= tEnd; v += 1) {
      el("line", { x1: sx(v), x2: sx(v), y1: m.top + ih, y2: m.top + ih + 5, stroke: C.navy }, ticks);
      sansText(ticks, sx(v), m.top + ih + 17, fmt(v), { anchor: "middle", color: C.gray, size: 12 });
    }
  };
  wrap.push = (t, vals) => {
    ts.push(t); ys.push(vals);
    while (ts.length > 2 && ts[0] < t - win - 0.2) { ts.shift(); ys.shift(); }
    draw();
  };
  wrap.reset = () => { ts = []; ys = []; draw(); };
  return wrap;
}

/** One RK4 step of x' = f(t, x). */
export function rk4Step(f, t, x, h) {
  const add = (a, b, c) => a.map((v, i) => v + c * b[i]);
  const k1 = f(t, x), k2 = f(t + h / 2, add(x, k1, h / 2)), k3 = f(t + h / 2, add(x, k2, h / 2)), k4 = f(t + h, add(x, k3, h));
  return x.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
}

// ---------------------------------------------------------------------------
// Drawings
// ---------------------------------------------------------------------------

/** A person like those on a restroom sign, standing with their feet at (x, y), h pixels tall. */
function signPerson(parent, x, y, h) {
  const g = el("g", { transform: `translate(${x},${y}) scale(${h / 40})` }, parent);
  el("circle", { cx: 0, cy: -35.5, r: 4.5, fill: C.navy }, g);
  el("rect", { x: -8.6, y: -29.5, width: 17.2, height: 7, rx: 3.4, fill: C.navy }, g); // shoulders
  el("rect", { x: -4.3, y: -29.5, width: 8.6, height: 16, fill: C.navy }, g);          // torso
  for (const s of [-1, 1]) {
    el("line", { x1: 7 * s, x2: 7 * s, y1: -26, y2: -15.5, stroke: C.navy, "stroke-width": 3.2, "stroke-linecap": "round" }, g);
    el("line", { x1: 2.4 * s, x2: 2.4 * s, y1: -15, y2: -1.9, stroke: C.navy, "stroke-width": 3.8, "stroke-linecap": "round" }, g);
  }
}

/** Three everyday questions about frequency response (replaces the deck's animated photos). */
export function vibrationGallery({ width = 660, height = 250 } = {}) {
  const svg = svgBox(width, height, "Three questions about shaking: a car on a rippled road, a footbridge swaying under walkers, and a loudspeaker whose woofer and tweeter make long and short sound waves");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("vg"));
  const headB = arrowMarker(svg, nextId("vgB"), C.blue);
  const panel = (i) => el("g", { transform: `translate(${i * 220},0)` }, svg);
  const caption = (g, a, b) => {
    sansText(g, 110, 214, a, { anchor: "middle", size: 12.5 });
    sansText(g, 110, 232, b, { anchor: "middle", size: 12.5 });
  };
  const fill = { fill: C.gold_light, stroke: C.black, "stroke-width": 1.75 };

  // Car on a rippled road.
  const a = panel(0);
  const road = [];
  for (let x = 10; x <= 210; x += 2) road.push(`${x === 10 ? "M" : "L"}${x},${(160 + 6 * Math.sin(((x - 10) / 40) * 2 * Math.PI)).toFixed(1)}`);
  el("path", { d: road.join("") + "L210,178 L10,178 Z", fill: C.gold_pale, stroke: "none" }, a);
  el("path", { d: road.join(""), fill: "none", stroke: C.black, "stroke-width": 1.75 }, a);
  const car = el("g", { transform: "translate(0,-6)" }, a);
  el("path", { d: "M176,140 L176,118 L146,116 L130,96 L86,96 L68,116 L52,120 L52,140 Z", ...fill }, car);
  el("path", { d: "M124,100 L90,100 L78,114 L136,114 Z", fill: C.glass, stroke: C.black, "stroke-width": 1.25 }, car);
  for (const x of [76, 152]) el("circle", { cx: x, cy: 150, r: 12, ...fill, fill: C.gold }, a);
  el("line", { x1: 192, y1: 102, x2: 192, y2: 76, stroke: C.blue, "stroke-width": 2, "marker-end": headB }, a);
  el("line", { x1: 192, y1: 102, x2: 192, y2: 128, stroke: C.blue, "stroke-width": 2, "marker-end": headB }, a);
  el("line", { x1: 30, y1: 60, x2: 80, y2: 60, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, a);
  mathText(a, 88, 60, "v", { size: 17, anchor: "start" });
  caption(a, "How bumpy a road", "can a car handle?");

  // Footbridge swaying in its first mode.
  const b = panel(1);
  el("line", { x1: 14, y1: 170, x2: 206, y2: 170, stroke: C.black, "stroke-width": 1.5 }, b);
  hatch(b, 14, 170, 50, 170, "below");
  hatch(b, 170, 170, 206, 170, "below");
  el("line", { x1: 30, y1: 120, x2: 190, y2: 120, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, b);
  const deck = [];
  for (let x = 30; x <= 190; x += 4) deck.push(`${x === 30 ? "M" : "L"}${x},${(120 + 16 * Math.sin(((x - 30) / 160) * Math.PI)).toFixed(1)}`);
  el("path", { d: deck.join(""), fill: "none", stroke: C.black, "stroke-width": 7, "stroke-linecap": "round" }, b);
  el("path", { d: deck.join(""), fill: "none", stroke: C.gold_light, "stroke-width": 4, "stroke-linecap": "round" }, b);
  for (const x of [30, 190]) el("path", { d: `M${x - 12},170 L${x},124 L${x + 12},170 Z`, ...fill }, b);
  // Walkers on the deck, drawn like the people on a restroom sign.
  for (const x of [70, 110, 150]) {
    const y = 120 + 16 * Math.sin(((x - 30) / 160) * Math.PI) - 4;
    signPerson(b, x, y, 34);
  }
  el("line", { x1: 110, y1: 66, x2: 110, y2: 90, stroke: C.blue, "stroke-width": 2, "marker-end": headB }, b);
  el("line", { x1: 110, y1: 66, x2: 110, y2: 42, stroke: C.blue, "stroke-width": 2, "marker-end": headB }, b);
  caption(b, "What rhythm of footsteps", "makes a bridge sway?");

  // Woofer and tweeter in one cabinet.
  const c = panel(2);
  const speaker = (x, y, r) => {
    el("circle", { cx: x, cy: y, r, fill: C.cream, stroke: C.black, "stroke-width": 1.5 }, c);
    el("circle", { cx: x, cy: y, r: r * 0.35, fill: C.gold, stroke: C.black, "stroke-width": 1.25 }, c);
  };
  el("rect", { x: 8, y: 40, width: 76, height: 130, rx: 4, ...fill }, c);
  speaker(46, 131, 30);
  speaker(46, 68, 14);
  const wave = (y, len, amp, color) => {
    const pts = [];
    for (let x = 90; x <= 204; x += 2) pts.push(`${x === 90 ? "M" : "L"}${x},${(y + amp * Math.sin(((x - 90) / len) * 2 * Math.PI)).toFixed(1)}`);
    el("path", { d: pts.join(""), fill: "none", stroke: color, "stroke-width": 2.25 }, c);
  };
  wave(131, 76, 18, C.blue);
  wave(68, 14, 7, C.orange);
  sansText(c, 147, 164, "low notes", { anchor: "middle", size: 11, color: C.gray });
  sansText(c, 147, 91, "high notes", { anchor: "middle", size: 11, color: C.gray });
  caption(c, "Why do loudspeakers", "have two sizes of cone?");
  return svg;
}

/**
 * Pendulum driven by a motor torque u at its pivot (Demo 8.1).
 * Returns an <svg> with .update({ theta, u, uMax }) (theta in radians).
 */
export function drivenPendulum({ width = 640, height = 250, rod = 160 } = {}) {
  const svg = svgBox(width, height, "Pendulum of mass m hanging from a motor that applies a torque u at the pivot; a dashed line marks the vertical");
  svg.classList.add("me-panel");
  const headB = arrowMarker(svg, nextId("dpB"), C.blue);
  const px = width / 2, py = 44;
  hatch(svg, px - 70, py - 26, px + 70, py - 26, "above");
  el("rect", { x: px - 22, y: py - 26, width: 44, height: 12, fill: C.gray_light, stroke: C.black, "stroke-width": 1.5 }, svg);
  el("line", { x1: px, y1: py, x2: px, y2: py + rod + 30, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
  const arm = el("g", {}, svg);
  el("line", { x1: 0, y1: 0, x2: 0, y2: rod, stroke: C.black, "stroke-width": 3 }, arm);
  el("circle", { cx: 0, cy: rod, r: 17, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, arm);
  mathText(arm, 0, rod + 1, "m", { size: 18 });
  el("circle", { cx: px, cy: py, r: 14, fill: C.gold, stroke: C.black, "stroke-width": 1.75 }, svg);
  el("circle", { cx: px, cy: py, r: 3, fill: C.black }, svg);
  const torque = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2.5, "marker-end": headB }, svg);
  const uLabel = mathText(svg, px - 44, py, "u", { size: 19, color: C.blue });
  sansText(svg, width - 20, height - 14, "angle drawn to scale", { anchor: "end", size: 11, color: C.gray });
  svg.update = ({ theta = 0, u = 0, uMax = 1 } = {}) => {
    arm.setAttribute("transform", `translate(${px},${py}) rotate(${(-theta * 180) / Math.PI})`);
    // Torque arrow: an arc on the left of the pivot, counterclockwise for u > 0, whose sweep shows |u|.
    const frac = Math.min(1, Math.abs(u) / uMax), r = 26;
    const sweep = (0.3 + 1.5 * frac), d = u >= 0 ? -1 : 1;
    const a0 = Math.PI - (d * sweep) / 2, a1 = Math.PI + (d * sweep) / 2;
    const P = (a) => [px + r * Math.cos(a), py + r * Math.sin(a)];
    const [x0, y0] = P(a0), [x1, y1] = P(a1);
    torque.setAttribute("d", `M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 ${d > 0 ? 1 : 0} ${x1.toFixed(1)},${y1.toFixed(1)}`);
    torque.setAttribute("visibility", frac > 0.04 ? "visible" : "hidden");
    uLabel.setAttribute("visibility", frac > 0.04 ? "visible" : "hidden");
  };
  svg.update({});
  return svg;
}

/**
 * Quarter-car model on a rippled road (Demo 8.5). The wheel follows the road
 * height p, and a spring k and damper b connect it to the body x.
 * Returns an <svg> with .update({ s, p, x }) where s is the distance driven (m)
 * and p, x are heights (m). Heights are exaggerated by vScale (px per m).
 */
export function quarterCarScene({ width = 640, height = 300, lambda = 4, amp = 0.02, hScale = 50, vScale = 600 } = {}) {
  const svg = svgBox(width, height, "Quarter-car model: a body of mass m sits on a spring k and a damper b above a wheel that rides on a rippled road of height p; x is the body height");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("qc"));
  const xc = 250, ground = 244, wheelR = 18, bodyRest = 70, bodyH = 46, bodyW = 150;
  const road = el("path", { fill: C.gold_pale, stroke: C.black, "stroke-width": 1.75 }, svg);
  el("line", { x1: 20, x2: width - 20, y1: ground, y2: ground, stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "5,4" }, svg);
  const wheel = el("g", {}, svg);
  el("circle", { cx: 0, cy: 0, r: wheelR, fill: C.gold, stroke: C.black, "stroke-width": LINE.schematic }, wheel);
  el("circle", { cx: 0, cy: 0, r: 4, fill: C.black }, wheel);
  const spring = el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  const dCyl = el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  const dRod = el("line", { stroke: C.black, "stroke-width": LINE.schematic }, svg);
  const dPiston = el("line", { stroke: C.black, "stroke-width": 3 }, svg);
  const axle = el("line", { stroke: C.black, "stroke-width": LINE.schematic }, svg);
  const body = el("g", {}, svg);
  el("rect", { x: xc - bodyW / 2, y: 0, width: bodyW, height: bodyH, rx: 6, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, body);
  mathText(body, xc, bodyH / 2 + 1, "m", { size: 24 });
  el("line", { x1: xc + bodyW / 2, x2: xc + bodyW / 2 + 40, y1: bodyH / 2, y2: bodyH / 2, stroke: C.black, "stroke-width": 1.5 }, body);
  // Reference marks for x and p at rest.
  el("line", { x1: xc + bodyW / 2 + 30, x2: xc + bodyW / 2 + 60, y1: bodyRest + bodyH / 2, y2: bodyRest + bodyH / 2, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "4,3" }, svg);
  const xArrow = el("line", { x1: xc + bodyW / 2 + 45, x2: xc + bodyW / 2 + 45, stroke: C.black, "stroke-width": 1.75, "marker-end": head }, svg);
  mathText(svg, xc + bodyW / 2 + 62, bodyRest + bodyH / 2 - 26, "x", { size: 20, anchor: "start" });
  mathText(svg, xc - 52, 160, "k", { size: 20 });
  mathText(svg, xc + 54, 160, "b", { size: 20 });
  mathText(svg, xc - 42, ground - 14, "p", { size: 20 });
  el("line", { x1: 90, x2: 150, y1: 40, y2: 40, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, svg);
  sansText(svg, 120, 26, "car moves this way", { anchor: "middle", size: 11, color: C.gray });
  sansText(svg, width - 20, height - 10, `heights exaggerated ${Math.round(vScale / hScale)}×`, { anchor: "end", size: 11, color: C.gray });
  svg.update = ({ s = 0, p = 0, x = 0 } = {}) => {
    const pts = [];
    for (let xp = 20; xp <= width - 20; xp += 3) {
      const sw = s + (xp - xc) / hScale;
      pts.push(`${xp === 20 ? "M" : "L"}${xp},${(ground - vScale * amp * Math.sin((2 * Math.PI * sw) / lambda)).toFixed(1)}`);
    }
    road.setAttribute("d", pts.join("") + `L${width - 20},${height - 30} L20,${height - 30} Z`);
    const wy = ground - vScale * p - wheelR;
    wheel.setAttribute("transform", `translate(${xc},${wy})`);
    const by = bodyRest - vScale * x;
    body.setAttribute("transform", `translate(0,${by})`);
    const top = by + bodyH, plate = wy - 26;
    axle.setAttribute("x1", xc - 30); axle.setAttribute("x2", xc + 30); axle.setAttribute("y1", plate); axle.setAttribute("y2", plate);
    spring.setAttribute("d", `M${xc},${wy} L${xc},${plate} M${xc - 30},${plate} ` + springPath(xc - 30, plate, xc - 30, top, { coils: 5, amp: 9, lead: 8 }).replace(/^M/, "L"));
    // Damper: cylinder on the wheel side, rod to the body.
    const cx = xc + 30, cylTop = plate - 46, half = 9;
    dCyl.setAttribute("d", `M${cx},${plate} L${cx},${plate - 2} M${cx - half},${cylTop} L${cx - half},${plate - 2} L${cx + half},${plate - 2} L${cx + half},${cylTop}`);
    const pistonY = Math.max(cylTop + 6, Math.min(plate - 8, top + 40));
    dPiston.setAttribute("x1", cx - half + 3); dPiston.setAttribute("x2", cx + half - 3);
    dPiston.setAttribute("y1", pistonY); dPiston.setAttribute("y2", pistonY);
    dRod.setAttribute("x1", cx); dRod.setAttribute("x2", cx); dRod.setAttribute("y1", top); dRod.setAttribute("y2", pistonY);
    const ry = bodyRest + bodyH / 2, ay = by + bodyH / 2;
    xArrow.setAttribute("y1", ry); xArrow.setAttribute("y2", ay);
    xArrow.setAttribute("visibility", Math.abs(ay - ry) > 6 ? "visible" : "hidden");
  };
  svg.update({});
  return svg;
}

/**
 * Two carts between two walls, joined by three equal springs (Demo 8.6).
 * Returns an <svg> with .update({ x1, x2, u, uMax }).
 */
export function threeSpringCarts({ width = 640, height = 190, pxPerMeter = 60 } = {}) {
  const svg = svgBox(width, height, "Two carts of mass m between two walls: spring k from the left wall to cart 1, spring k between the carts, and spring k from cart 2 to the right wall; a force u pushes cart 1");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("ts"));
  const headB = arrowMarker(svg, nextId("tsB"), C.blue);
  const ground = height - 26, wL = 30, wR = width - 30, w = 92, h = 60, top = ground - 20 - h;
  const rest1 = 170, rest2 = width - 170 - w, yS = top + h / 2;
  hatch(svg, wL, top - 24, wL, ground, "left");
  hatch(svg, wR, top - 24, wR, ground, "right");
  hatch(svg, wL - 10, ground, wR + 10, ground, "below");
  const springs = [0, 1, 2].map(() => el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg));
  const kLabels = [0, 1, 2].map(() => mathText(svg, 0, yS - 24, "k", { size: 19 }));
  const carts = [rest1, rest2].map((x0, i) => {
    const g = el("g", {}, svg);
    el("rect", { x: 0, y: top, width: w, height: h, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, g);
    for (const cx of [20, w - 20]) el("circle", { cx, cy: ground - 10, r: 10, fill: C.gold, stroke: C.black, "stroke-width": LINE.schematic }, g);
    mathText(g, w / 2, top + h / 2 + 1, i ? "m₂" : "m₁", { size: 21 });
    el("line", { x1: w / 2, y1: top, x2: w / 2, y2: top - 26, stroke: C.black, "stroke-width": 1.5 }, g);
    el("line", { x1: w / 2, y1: top - 20, x2: w / 2 + 32, y2: top - 20, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, g);
    mathText(g, w / 2 + 40, top - 20, i ? "x₂" : "x₁", { size: 18, anchor: "start" });
    return g;
  });
  const force = el("line", { y1: top + 7, y2: top + 7, stroke: C.blue, "stroke-width": 2.5, "marker-end": headB }, svg);
  const fLabel = mathText(svg, 0, top - 8, "u", { size: 18, color: C.blue });
  svg.update = ({ x1 = 0, x2 = 0, u = 0, uMax = 1 } = {}) => {
    const l1 = rest1 + x1 * pxPerMeter, l2 = rest2 + x2 * pxPerMeter;
    carts[0].setAttribute("transform", `translate(${l1},0)`);
    carts[1].setAttribute("transform", `translate(${l2},0)`);
    const ends = [[wL, l1], [l1 + w, l2], [l2 + w, wR]];
    ends.forEach(([a, b], i) => {
      springs[i].setAttribute("d", springPath(a, yS, b, yS, { coils: 5, amp: 10, lead: 12 }));
      kLabels[i].setAttribute("x", (a + b) / 2);
    });
    const len = uMax > 0 ? Math.min(1, Math.abs(u) / uMax) * 50 : 0;
    const vis = len > 2 ? "visible" : "hidden";
    force.setAttribute("visibility", vis); fLabel.setAttribute("visibility", vis);
    const x0 = l1 - 2 - len; // the force acts on the left side of cart 1, above the spring
    if (u >= 0) { force.setAttribute("x1", x0); force.setAttribute("x2", x0 + len); }
    else { force.setAttribute("x1", x0 + len); force.setAttribute("x2", x0); }
    fLabel.setAttribute("x", x0 + len / 2);
  };
  svg.update({});
  return svg;
}

/** A cartoon electric guitar: body centered at (x, y), neck pointing left and up. */
function cartoonGuitar(parent, x, y, { scale = 0.9, tilt = 18 } = {}) {
  const g = el("g", { transform: `translate(${x},${y}) rotate(${tilt}) scale(${scale})` }, parent);
  const line = { stroke: C.black, "stroke-width": 1.75, "stroke-linejoin": "round" };
  // Headstock with tuning pegs, then the neck with its frets.
  for (const px of [-107, -113.5, -120]) for (const side of [-1, 1]) el("line", { x1: px, x2: px, y1: 6 * side, y2: 13 * side, stroke: C.black, "stroke-width": 3, "stroke-linecap": "round" }, g);
  el("path", { d: "M-100,-4 L-104,-8.5 L-123,-9.5 Q-129,0 -123,9.5 L-104,8.5 L-100,4 Z", fill: C.gold_light, ...line }, g);
  el("rect", { x: -101, y: -4, width: 92, height: 8, fill: C.gold_light, ...line }, g);
  for (const px of [-92, -82, -73, -65, -57, -50, -43, -37]) el("line", { x1: px, x2: px, y1: -4, y2: 4, stroke: C.black, "stroke-width": 0.9 }, g);
  // Body with two horns, two pickups, a bridge, and two knobs.
  el("path", { d: "M-14,-5 C-20,-9 -24,-14 -33,-19 C-36,-29 -17,-28 -6,-21 C0,-17 4,-18 10,-22 C24,-31 42,-24 42,-1 C42,23 25,32 10,23 C4,19 -2,17 -8,21 C-17,28 -31,26 -28,18 C-24,13 -20,9 -14,5 Z", fill: C.gold, ...line }, g);
  el("rect", { x: -26, y: -4, width: 20, height: 8, fill: C.gold_light, ...line, "stroke-width": 1.25 }, g);
  for (const px of [-1, 10]) el("rect", { x: px, y: -8, width: 5, height: 16, fill: C.black }, g);
  el("rect", { x: 23, y: -7, width: 4, height: 14, fill: C.gray_light, stroke: C.black, "stroke-width": 1 }, g);
  for (const [kx, ky] of [[22, 15], [31, 11]]) el("circle", { cx: kx, cy: ky, r: 2.6, fill: C.cream, stroke: C.black, "stroke-width": 1 }, g);
  for (const sy of [-2.2, 0, 2.2]) el("line", { x1: -104, x2: 24, y1: sy, y2: sy, stroke: C.gray, "stroke-width": 0.6 }, g);
}

/**
 * Signal chain for the guitar example: a guitar, its pickup's waveform, the pedal G(s),
 * and the loudspeaker. Replaces the deck's photos of a guitar and a pedal.
 */
export function signalChain({ width = 640, height = 150 } = {}) {
  const svg = svgBox(width, height, "Signal chain: an electric guitar's pickup produces a waveform that enters the pedal G(s), whose output drives the amplifier's loudspeaker");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("sc"));
  const y = 66, yText = 130;
  const wave = (x0, amp, color, gain, lag) => {
    const d = [];
    for (let x = 0; x <= 84; x += 1) {
      let v = 0;
      for (let k = 1; k <= 12; k++) v += (gain(k) * Math.sin((2 * Math.PI * k * x) / 42 - lag(k))) / k;
      d.push(`${x ? "L" : "M"}${x0 + x},${(y - amp * v).toFixed(1)}`);
    }
    el("path", { d: d.join(""), fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round" }, svg);
  };
  const arrow = (x1, x2) => el("line", { x1, x2, y1: y, y2: y, stroke: C.black, "stroke-width": 1.75, "marker-end": head }, svg);
  const label = (x, t) => sansText(svg, x, yText, t, { anchor: "middle", size: 12, color: C.gray });

  // The guitar and the cable from its body.
  el("path", { d: `M154,86 C172,100 164,${y} 182,${y}`, fill: "none", stroke: C.black, "stroke-width": 1.75 }, svg);
  cartoonGuitar(svg, 124, 74);
  label(100, "guitar");
  // The pickup's signal, a sawtooth-like waveform made of harmonics.
  wave(182, 14, C.blue, () => 1, () => 0);
  label(224, "pickup signal");
  arrow(272, 312);
  // The pedal, a block like those in the block diagrams.
  el("rect", { x: 316, y: y - 30, width: 80, height: 60, fill: C.gold_light, stroke: C.black, "stroke-width": 1.75 }, svg);
  mathText(svg, 356, y - 7, "G(s)", { size: 20 });
  sansText(svg, 356, y + 16, "pedal", { anchor: "middle", size: 12 });
  arrow(396, 436);
  wave(442, 22, C.orange, (k) => 1 / Math.sqrt(1 + (k / 2) ** 2), (k) => Math.atan(k / 2));
  label(484, "filtered signal");
  // Loudspeaker.
  el("rect", { x: 562, y: y - 14, width: 14, height: 28, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, svg);
  el("path", { d: `M576,${y - 14} L600,${y - 32} L600,${y + 32} L576,${y + 14} Z`, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, svg);
  for (const r of [12, 22]) el("path", { d: `M${606 + r * 0.3},${y - r} A${r},${r} 0 0 1 ${606 + r * 0.3},${y + r}`, fill: "none", stroke: C.gray, "stroke-width": 1.5 }, svg);
  label(588, "amplifier");
  return svg;
}

// ---------------------------------------------------------------------------
// Sound
// ---------------------------------------------------------------------------

let audioCtx = null;
let nowPlaying = null;

/**
 * A plucked-string note sampled at fs (Hz), as the pickup would see it.
 * Harmonic k starts with amplitude amps[k-1] and frequency k f0, slightly
 * stretched as in a real (stiff) string, and decays with its own time constant:
 * high harmonics die out fastest, which is what makes a pluck sound like a pluck.
 * Each harmonic has a second, slightly detuned copy that decays more slowly
 * (the string vibrates in two planes), and a short burst of noise models the pick.
 */
export function pluckedNote(f0, amps, { fs = 44100, duration = 2.6, tau1 = 1.5, fDecay = 1200, stretch = 2e-5, pick = 0.3, seed = 3 } = {}) {
  const n = Math.round(duration * fs), x = new Float64Array(n);
  const modes = [];
  amps.forEach((a, i) => {
    const k = i + 1, fk = k * f0 * Math.sqrt(1 + stretch * k * k);
    if (fk > 0.45 * fs) return;
    const tau = tau1 / (1 + (fk / fDecay) ** 2);
    modes.push([0.7 * a, fk, tau], [0.3 * a, fk * 1.0008, 1.6 * tau]);
  });
  for (const [a, f, tau] of modes) {
    // Rotate a decaying phasor one sample at a time: z <- z r e^{jw}.
    const r = Math.exp(-1 / (tau * fs)), w = (2 * Math.PI * f) / fs;
    const cr = r * Math.cos(w), ci = r * Math.sin(w);
    let zr = 1, zi = 0;
    for (let j = 0; j < n; j++) {
      x[j] += a * zi;
      const t = zr * cr - zi * ci;
      zi = zr * ci + zi * cr;
      zr = t;
    }
  }
  // Pick noise: a few milliseconds of slightly smoothed random noise.
  let state = seed >>> 0, lp = 0;
  const rand = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 2 ** 31 - 1; };
  const nPick = Math.round(0.03 * fs);
  for (let j = 0; j < nPick && j < n; j++) {
    lp += 0.5 * (rand() - lp);
    x[j] += pick * lp * Math.exp(-j / (0.004 * fs));
  }
  // Soften the first 1.5 ms and fade out the last 0.3 s so the speaker does not click.
  const nIn = Math.round(0.0015 * fs), nOut = Math.round(0.3 * fs);
  for (let j = 0; j < nIn; j++) x[j] *= 0.5 - 0.5 * Math.cos((Math.PI * j) / nIn);
  for (let j = 0; j < nOut; j++) x[n - 1 - j] *= 0.5 - 0.5 * Math.cos((Math.PI * j) / nOut);
  return x;
}

/**
 * Run a sampled signal through G(s) (coefficients in descending powers of s).
 * Uses the bilinear (Tustin) transform, prewarped so the response at w0 (rad/s) is exact.
 */
export function filterSignal(G, x, fs, w0) {
  const n = G.den.length - 1;
  const num = [...Array(n + 1 - G.num.length).fill(0), ...G.num];
  const K = w0 ? w0 / Math.tan(w0 / (2 * fs)) : 2 * fs;
  // s^i -> K^i (1 - q)^i (1 + q)^(n-i) with q = z^-1, as polynomials in q (ascending).
  const mul = (a, b) => { const c = new Array(a.length + b.length - 1).fill(0); a.forEach((u, i) => b.forEach((v, j) => { c[i + j] += u * v; })); return c; };
  const pw = (p, m) => { let r = [1]; for (let i = 0; i < m; i++) r = mul(r, p); return r; };
  const toQ = (coef) => {
    const out = new Array(n + 1).fill(0);
    coef.forEach((c, idx) => {
      const i = n - idx;                       // power of s
      const term = mul(pw([1, -1], i), pw([1, 1], n - i));
      term.forEach((v, j) => { out[j] += c * K ** i * v; });
    });
    return out;
  };
  const b = toQ(num), a = toQ(G.den);
  const a0 = a[0];
  for (let i = 0; i <= n; i++) { b[i] /= a0; a[i] /= a0; }
  // Direct form II transposed.
  const y = new Float64Array(x.length), st = new Array(n + 1).fill(0);
  for (let j = 0; j < x.length; j++) {
    const yj = b[0] * x[j] + st[0];
    for (let i = 1; i <= n; i++) st[i - 1] = b[i] * x[j] - a[i] * yj + (st[i] || 0);
    st[n] = 0;
    y[j] = yj;
  }
  return y;
}

/** The audio context's sample rate, starting the context if needed (null if there is no Web Audio). */
export function audioRate() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  audioCtx = audioCtx || new Ctx();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx.sampleRate;
}

/** Play a sampled signal times scale, stopping whatever this page was playing. */
export function playSamples(x, scale = 0.3) {
  const fs = audioRate();
  if (!fs) return false;
  if (nowPlaying) { try { nowPlaying.stop(); } catch (e) { /* already stopped */ } }
  const buf = audioCtx.createBuffer(1, x.length, fs), ch = buf.getChannelData(0);
  for (let j = 0; j < x.length; j++) ch[j] = Math.max(-1, Math.min(1, scale * x[j]));
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  src.connect(audioCtx.destination);
  src.start();
  nowPlaying = src;
  return true;
}

// ---------------------------------------------------------------------------
// Nyquist plots, and the demo of a pendulum under delayed feedback
// ---------------------------------------------------------------------------

/**
 * The pendulum of Demo 8.2 under proportional feedback through a delay T:
 *   L(s) = K e^(-sT) / (J s^2 + b s + m g l),  J = m l^2.
 * Returns w -> [re, im] of L(jw).
 */
export function pendulumLoopFR({ m = 0.2, ell = 0.5, b = 0.1, K = 1, T = 0, g = 9.81 } = {}) {
  const J = m * ell * ell, k = m * g * ell;
  return (w) => {
    const dr = k - J * w * w, di = b * w, d2 = dr * dr + di * di;
    const gr = (K * dr) / d2, gi = (-K * di) / d2, c = Math.cos(w * T), s = Math.sin(w * T);
    return [gr * c + gi * s, gi * c - gr * s];
  };
}

/**
 * Clockwise encirclements of -1 by the whole Nyquist plot (w from -inf to inf)
 * of a strictly proper loop L whose value at w = 0 is real and greater than -1.
 * ws must start near 0 and end where |L| is small.
 */
export function encirclements(L, ws) {
  let total = 0, prev = null;
  for (const w of ws) {
    const [re, im] = L(w), a = Math.atan2(im, re + 1);
    if (prev !== null) { let d = a - prev; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); total += d; }
    prev = a;
  }
  // The negative frequencies mirror the positive ones, so they double the turning.
  return Math.round((-2 * total) / (2 * Math.PI));
}

/**
 * Nyquist plot of L, given as w -> [re, im], on the log-spaced frequencies ws.
 * Solid for w > 0 with arrows toward increasing w, dashed for w < 0, with the
 * unit circle and the point -1. Hover to read a frequency; onHover(w) reports it.
 * Returns a <div> with .setMarker(w) (null hides the marker).
 */
export function nyquistPlot(L, ws, { width = 380, height = 380, R = null, onHover = null, title = "Nyquist plot", critical = true, unitCircle = true, unit = "" } = {}) {
  const pts = ws.map((w) => [...L(w), w]);
  const big = Math.max(...pts.map(([re, im]) => Math.hypot(re, im)));
  const lim = R || [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20].find((v) => v >= 1.1 * Math.max(critical ? 1.3 : 0, big)) || 20;
  const ax = planeAxes({ width, height, xDomain: [-lim, lim], yDomain: [-lim, lim], xlabel: "Re", ylabel: "Im", title });
  const { svg, layer, sx, sy } = ax;
  const clipId = nextId("nqclip");
  el("rect", { x: sx(-lim), y: sy(lim), width: sx(lim) - sx(-lim), height: sy(-lim) - sy(lim) }, el("clipPath", { id: clipId }, el("defs", {}, svg)));
  layer.setAttribute("clip-path", `url(#${clipId})`);
  const r1 = sx(1) - sx(0);
  if (unitCircle) el("circle", { cx: sx(0), cy: sy(0), r: r1, fill: "none", stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "1.5,3.5" }, layer);
  const P = ([re, im]) => `${sx(re).toFixed(1)},${sy(im).toFixed(1)}`;
  el("path", { d: "M" + pts.map(([re, im]) => P([re, -im])).join("L"), fill: "none", stroke: C.blue, "stroke-width": 2, "stroke-dasharray": "6,5", opacity: 0.6 }, layer);
  el("path", { d: "M" + pts.map(P).join("L"), fill: "none", stroke: C.blue, "stroke-width": 2.5, "stroke-linejoin": "round" }, layer);
  // Arrowheads at a few points along the visible part of the solid curve.
  const vis = pts.filter(([re, im]) => Math.abs(re) < lim && Math.abs(im) < lim);
  const len = [0];
  for (let i = 1; i < vis.length; i++) len.push(len[i - 1] + Math.hypot(sx(vis[i][0]) - sx(vis[i - 1][0]), sy(vis[i][1]) - sy(vis[i - 1][1])));
  const total = len[len.length - 1];
  for (const f of [0.2, 0.5, 0.8]) {
    const i = len.findIndex((v) => v >= f * total);
    if (i < 1 || total < 40) continue;
    const [xa, ya] = [sx(vis[i - 1][0]), sy(vis[i - 1][1])], [xb, yb] = [sx(vis[i][0]), sy(vis[i][1])];
    const ang = Math.atan2(yb - ya, xb - xa), s = 8;
    const tip = [xb, yb], l = [xb - s * Math.cos(ang - 0.45), yb - s * Math.sin(ang - 0.45)], r = [xb - s * Math.cos(ang + 0.45), yb - s * Math.sin(ang + 0.45)];
    el("path", { d: `M${l[0]},${l[1]}L${tip[0]},${tip[1]}L${r[0]},${r[1]}Z`, fill: C.blue }, layer);
  }
  // The critical point -1.
  if (critical) {
    el("circle", { cx: sx(-1), cy: sy(0), r: 6, fill: C.emphasis, stroke: C.white, "stroke-width": 2 }, svg);
    sansText(svg, sx(-1), sy(0) + 16, "−1", { anchor: "middle", size: 13, color: C.emphasis, weight: 700 });
  }
  if (unit) sansText(svg, sx(-lim) + 6, sy(lim) + 12, unit, { size: 11, color: C.gray });
  // Marker: the phasor from the origin to L(jw).
  const mark = el("g", { visibility: "hidden" }, svg);
  const phasor = el("line", { stroke: C.navy, "stroke-width": 1.5 }, mark);
  const dot = el("circle", { r: 6, fill: C.gold, stroke: C.black, "stroke-width": 1.5 }, mark);
  const label = sansText(mark, 0, 0, "", { size: 12, color: C.navy });
  label.setAttribute("stroke", C.white); label.setAttribute("stroke-width", 3); label.setAttribute("paint-order", "stroke");
  const wrap = ax.wrap;
  wrap.setMarker = (w) => {
    if (w === null || w === undefined) { mark.setAttribute("visibility", "hidden"); return; }
    const [re, im] = L(w), x = sx(Math.max(-lim, Math.min(lim, re))), y = sy(Math.max(-lim, Math.min(lim, im)));
    phasor.setAttribute("x1", sx(0)); phasor.setAttribute("y1", sy(0)); phasor.setAttribute("x2", x); phasor.setAttribute("y2", y);
    dot.setAttribute("cx", x); dot.setAttribute("cy", y);
    label.textContent = `ω = ${fmt(w)} rad/s`;
    const right = x < width - 130;
    label.setAttribute("x", right ? x + 10 : x - 10); label.setAttribute("y", y - 14);
    label.setAttribute("text-anchor", right ? "start" : "end");
    mark.setAttribute("visibility", "visible");
  };
  svg.addEventListener("pointermove", (ev) => {
    const rect = svg.getBoundingClientRect(), k = width / rect.width;
    const px = (ev.clientX - rect.left) * k, py = (ev.clientY - rect.top) * k;
    let best = null, bd = 20;
    for (const [re, im, w] of pts) for (const sgn of [1, -1]) {
      const d = Math.hypot(sx(re) - px, sy(sgn * im) - py);
      if (d < bd) { bd = d; best = w; }
    }
    if (best !== null) { wrap.setMarker(best); if (onHover) onHover(best); }
  });
  return wrap;
}

/**
 * The pendulum held at a commanded angle by u = K (thetaRef - theta(t - T)), with
 * the nonlinear model J theta'' + b theta' + m g l sin(theta) = u, from rest, with
 * thetaRef stepping to its value at t = 0. Returns { t, theta, u, lost }, and stops
 * once |theta| passes 1.5 rad.
 */
export function simulatePendulumFeedback({ m = 0.2, ell = 0.5, b = 0.1, K = 1, T = 0, thetaRef = 0.2, g = 9.81, tEnd = 10, dt = 0.0005, every = 20 } = {}) {
  const J = m * ell * ell, n = Math.round(tEnd / dt), lag = Math.round(T / dt);
  const hist = new Float64Array(n + 2);
  let th = 0, w = 0, lost = null;
  const t = [], theta = [], u = [];
  for (let k = 0; k <= n; k++) {
    hist[k] = th;
    const uk = K * (thetaRef - (k - lag >= 0 ? hist[k - lag] : 0));
    if (k % every === 0) { t.push(k * dt); theta.push(th); u.push(uk); }
    if (Math.abs(th) > 1.5) { lost = k * dt; t.push(k * dt); theta.push(th); u.push(uk); break; }
    // RK4 with the delayed torque held over the step.
    const f = (a, v) => [v, (uk - b * v - m * g * ell * Math.sin(a)) / J];
    const k1 = f(th, w), k2 = f(th + 0.5 * dt * k1[0], w + 0.5 * dt * k1[1]);
    const k3 = f(th + 0.5 * dt * k2[0], w + 0.5 * dt * k2[1]), k4 = f(th + dt * k3[0], w + dt * k3[1]);
    th += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    w += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
  }
  return { t, theta, u, lost };
}
