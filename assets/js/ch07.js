// Chapter 7 (Transient Response): analytic responses, response specifications,
// annotated plots, the s-plane design view, and the drawings for the demos.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, el, mathText, sansText, arrowMarker, nextId, hatch, springPath, fmt, planeAxes, niceTicks, nearestIndex } from "./me3017.js";

const SVGNS = "http://www.w3.org/2000/svg";
const SANS_FONT = '"Roboto", "Helvetica Neue", Arial, sans-serif';

function svgBox(width, height, title) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = title;
  return svg;
}

/** Italic math text with a subscript, such as ω with subscript n. */
function mathSub(parent, x, y, base, sub, { size = 18, anchor = "middle", color = C.black } = {}) {
  const t = mathText(parent, x, y, base, { size, anchor, color });
  const ts = el("tspan", { "font-size": size * 0.68, dy: size * 0.28 }, t);
  ts.textContent = sub;
  return t;
}

// ---------------------------------------------------------------------------
// Analytic responses
// ---------------------------------------------------------------------------

/** Samples of g(t) at n points on [0, tEnd]. Returns { t, y }. */
export function sampleFn(g, tEnd, n = 1201) {
  const t = new Float64Array(n), y = new Float64Array(n);
  for (let i = 0; i < n; i++) { t[i] = (i * tEnd) / (n - 1); y[i] = g(t[i]); }
  return { t, y };
}

/** Step response a(1 - e^{-t/T}) of 1/(Ts + 1) to a step of size a. */
export const firstOrderStep = (T, a = 1) => (t) => a * (1 - Math.exp(-t / T));

/** Ramp response r(t - T + T e^{-t/T}) of 1/(Ts + 1) to the ramp r t. */
export const firstOrderRamp = (T, r = 1) => (t) => r * (t - T + T * Math.exp(-t / T));

/**
 * Step response of wn^2 / (s^2 + 2 zeta wn s + wn^2) to a step of size a,
 * for any zeta >= 0 (underdamped, critically damped, or overdamped).
 */
export function secondOrderStep(zeta, wn, a = 1) {
  if (Math.abs(zeta - 1) < 1e-4) return (t) => a * (1 - Math.exp(-wn * t) * (1 + wn * t));
  if (zeta < 1) {
    const wd = wn * Math.sqrt(1 - zeta * zeta), c = zeta / Math.sqrt(1 - zeta * zeta);
    return (t) => a * (1 - Math.exp(-zeta * wn * t) * (Math.cos(wd * t) + c * Math.sin(wd * t)));
  }
  const q = Math.sqrt(zeta * zeta - 1), r1 = -wn * (zeta - q), r2 = -wn * (zeta + q);
  return (t) => a * (1 + (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r1 - r2));
}

/** Free response of x'' + 2 zeta wn x' + wn^2 x = 0 from x(0) = x0, x'(0) = v0. */
export function secondOrderFree(zeta, wn, x0 = 1, v0 = 0) {
  if (Math.abs(zeta - 1) < 1e-4) return (t) => Math.exp(-wn * t) * (x0 + (v0 + wn * x0) * t);
  if (zeta < 1) {
    const s = zeta * wn, wd = wn * Math.sqrt(1 - zeta * zeta);
    return (t) => Math.exp(-s * t) * (x0 * Math.cos(wd * t) + ((v0 + s * x0) / wd) * Math.sin(wd * t));
  }
  const q = Math.sqrt(zeta * zeta - 1), r1 = -wn * (zeta - q), r2 = -wn * (zeta + q);
  const c1 = (v0 - r2 * x0) / (r1 - r2), c2 = x0 - c1;
  return (t) => c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
}

/** The three standard specifications from the formulas (underdamped only). */
export function specFormulas(zeta, wn) {
  if (!(zeta > 0 && zeta < 1)) return { tp: null, Mp: null, ts: zeta > 0 ? 4 / (zeta * wn) : null, wd: 0 };
  const wd = wn * Math.sqrt(1 - zeta * zeta);
  return { tp: Math.PI / wd, Mp: Math.exp((-zeta * Math.PI) / Math.sqrt(1 - zeta * zeta)), ts: 4 / (zeta * wn), wd };
}

/**
 * Specifications measured from a sampled response y(t) that settles at yf.
 * tp and Mp are null when the response never rises above yf.
 * ts is the first time after which |y - yf| stays within tol * |yf| (null if never).
 * tr is the 10 to 90 percent rise time.
 */
export function measureSpecs(t, y, yf, tol = 0.02) {
  let iMax = 0;
  for (let i = 1; i < y.length; i++) if (y[i] > y[iMax]) iMax = i;
  const over = (y[iMax] - yf) / Math.abs(yf);
  const peak = over > 1e-4 ? { tp: t[iMax], Mp: over, yMax: y[iMax] } : { tp: null, Mp: 0, yMax: y[iMax] };
  const band = tol * Math.abs(yf);
  let last = -1;
  for (let i = 0; i < y.length; i++) if (Math.abs(y[i] - yf) > band) last = i;
  const ts = last === y.length - 1 ? null : last < 0 ? 0 : t[last + 1];
  const cross = (frac) => {
    for (let i = 1; i < y.length; i++) {
      if ((y[i] - frac * yf) * Math.sign(yf) >= 0) {
        const f = (frac * yf - y[i - 1]) / (y[i] - y[i - 1]);
        return t[i - 1] + f * (t[i] - t[i - 1]);
      }
    }
    return null;
  };
  const t10 = cross(0.1), t90 = cross(0.9);
  return { ...peak, ts, tr: t10 !== null && t90 !== null ? t90 - t10 : null };
}

// ---------------------------------------------------------------------------
// A response plot with specification markers
// ---------------------------------------------------------------------------

/**
 * Data-style plot of one or more signals with annotations.
 * series: [{ t, y, name, color, dash, width }]
 * annotations: { type: "band", y0, y1 } | { type: "hline", y, color, dash, label }
 *   | { type: "vline", x, color, dash, label } | { type: "point", x, y, color, label, anchor }
 *   | { type: "arrow", x, y0, y1, color, label }
 * Returns a <div> with .setCursor(t).
 */
export function specPlot({ series, annotations = [], width = 640, height = 280, xlabel = "time t (s)", ylabel = "x",
  xDomain = null, yDomain = null, legend = true, xTip = (v) => `t = ${fmt(v)} s`, title = null } = {}) {
  const wrap = document.createElement("div");
  wrap.style.position = "relative";
  wrap.style.maxWidth = `${width}px`;
  const named = series.filter((s) => s.name);
  if (legend && named.length > 1) {
    const row = document.createElement("div");
    row.style.cssText = `display:flex;gap:16px;flex-wrap:wrap;font:13px ${SANS_FONT};color:${C.navy};margin:2px 0 4px`;
    for (const s of named) {
      const item = document.createElement("span");
      item.style.cssText = "display:inline-flex;align-items:center;gap:6px";
      const sw = document.createElementNS(SVGNS, "svg");
      sw.setAttribute("width", 22); sw.setAttribute("height", 10);
      el("line", { x1: 1, y1: 5, x2: 21, y2: 5, stroke: s.color, "stroke-width": 2.5, "stroke-dasharray": s.dash || null, "stroke-linecap": "round" }, sw);
      item.appendChild(sw);
      item.appendChild(document.createTextNode(s.name));
      row.appendChild(item);
    }
    wrap.appendChild(row);
  }
  const m = { top: 14, right: 18, bottom: 44, left: 62 };
  const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
  const xs = series.flatMap((s) => [s.t[0], s.t[s.t.length - 1]]);
  const [x0, x1] = xDomain || [Math.min(...xs), Math.max(...xs)];
  let y0, y1;
  if (yDomain) [y0, y1] = yDomain;
  else {
    const vals = [];
    for (const s of series) for (let i = 0; i < s.y.length; i++) if (isFinite(s.y[i])) vals.push(s.y[i]);
    for (const a of annotations) {
      if (a.type === "hline") vals.push(a.y);
      if (a.type === "band") vals.push(a.y0, a.y1);
    }
    let lo = Math.min(0, ...vals), hi = Math.max(...vals);
    if (hi - lo < 1e-9) hi = lo + 1;
    const pad = 0.08 * (hi - lo);
    const rows = annotations.filter((a) => a.type === "vline" && a.label).reduce((r, a) => Math.max(r, (a.row || 0) + 1), 0);
    y0 = lo < 0 ? lo - pad : lo; y1 = hi + pad + (rows ? (0.06 + 0.07 * rows) * (hi - lo) : 0);
  }
  const sx = (v) => m.left + ((v - x0) / (x1 - x0)) * iw;
  const sy = (v) => m.top + (1 - (v - y0) / (y1 - y0)) * ih;
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.overflow = "visible";
  wrap.appendChild(svg);
  el("title", {}, svg).textContent = title || `Plot of ${series.map((s) => s.name).filter(Boolean).join(", ")}`;

  for (const v of niceTicks(y0, y1, 5)) {
    el("line", { x1: m.left, x2: m.left + iw, y1: sy(v), y2: sy(v), stroke: C.gray_light, "stroke-width": v === 0 ? 1.5 : 1 }, svg);
    sansText(svg, m.left - 8, sy(v), fmt(v), { anchor: "end", color: C.gray, size: 12 });
  }
  for (const v of niceTicks(x0, x1, 6)) {
    el("line", { x1: sx(v), x2: sx(v), y1: m.top + ih, y2: m.top + ih + 5, stroke: C.navy }, svg);
    sansText(svg, sx(v), m.top + ih + 17, fmt(v), { anchor: "middle", color: C.gray, size: 12 });
  }
  el("line", { x1: m.left, x2: m.left + iw, y1: m.top + ih, y2: m.top + ih, stroke: C.navy }, svg);
  el("line", { x1: m.left, x2: m.left, y1: m.top, y2: m.top + ih, stroke: C.navy }, svg);
  sansText(svg, m.left + iw / 2, height - 6, xlabel, { anchor: "middle", size: 13 });
  const yl = sansText(svg, 14, m.top + ih / 2, ylabel, { anchor: "middle", size: 13 });
  yl.setAttribute("transform", `rotate(-90 14 ${m.top + ih / 2})`);

  const clipId = nextId("sp7clip");
  el("rect", { x: m.left, y: m.top - 2, width: iw + 2, height: ih + 4 }, el("clipPath", { id: clipId }, el("defs", {}, svg)));
  const plotG = el("g", { "clip-path": `url(#${clipId})` }, svg);
  const top = el("g", {}, svg);
  const inX = (v) => v !== null && v !== undefined && isFinite(v) && v >= x0 && v <= x1;

  for (const a of annotations) {
    if (a.type === "band") {
      el("rect", { x: m.left, width: iw, y: sy(a.y1), height: Math.max(0, sy(a.y0) - sy(a.y1)), fill: a.color || C.gray_light, "fill-opacity": a.opacity ?? 0.55 }, plotG);
      if (a.label) sansText(top, m.left + iw - 4, sy(a.y1) - 7, a.label, { anchor: "end", size: 11, color: C.gray });
    }
  }
  for (const a of annotations) {
    if (a.type === "hline") {
      el("line", { x1: m.left, x2: m.left + iw, y1: sy(a.y), y2: sy(a.y), stroke: a.color || C.gray, "stroke-width": a.width ?? 1.5, "stroke-dasharray": a.dash ?? "5,4" }, plotG);
      if (a.label) sansText(top, m.left + (a.labelLeft ? 6 : iw - 4), sy(a.y) - 8, a.label, { anchor: a.labelLeft ? "start" : "end", size: 12, color: a.color || C.gray });
    } else if (a.type === "vline" && inX(a.x)) {
      el("line", { x1: sx(a.x), x2: sx(a.x), y1: m.top, y2: m.top + ih, stroke: a.color || C.gray, "stroke-width": a.width ?? 1.5, "stroke-dasharray": a.dash ?? "5,4" }, plotG);
      if (a.label) {
        const right = sx(a.x) < m.left + iw - 90;
        sansText(top, sx(a.x) + (right ? 5 : -5), m.top + 10 + (a.row || 0) * 15, a.label, { anchor: right ? "start" : "end", size: 12, color: a.color || C.gray, weight: 700 });
      }
    }
  }
  const pathOf = (s) => {
    const n = s.t.length, step = Math.max(1, Math.floor(n / 1500));
    let d = "";
    let pen = false;
    for (let i = 0; i < n; i += step) {
      if (!isFinite(s.y[i])) { pen = false; continue; }
      d += `${pen ? "L" : "M"}${sx(s.t[i]).toFixed(1)},${sy(Math.max(y0 - 10 * (y1 - y0), Math.min(y1 + 10 * (y1 - y0), s.y[i]))).toFixed(1)}`;
      pen = true;
    }
    return d;
  };
  for (const s of series) {
    el("path", { d: pathOf(s), fill: "none", stroke: s.color, "stroke-width": s.width || LINE.curve, "stroke-dasharray": s.dash || null, "stroke-linejoin": "round", "stroke-linecap": "round" }, plotG);
  }
  for (const a of annotations) {
    if (a.type === "arrow" && inX(a.x)) {
      const col = a.color || C.orange;
      const head = arrowMarker(svg, nextId("sp7a"), col);
      el("line", { x1: sx(a.x), x2: sx(a.x), y1: sy(a.y0), y2: sy(a.y1), stroke: col, "stroke-width": 2, "marker-end": head, "marker-start": head }, top);
      if (a.label && a.labelAbove) sansText(top, sx(a.x) - 6, Math.min(sy(a.y0), sy(a.y1)) - 14, a.label, { size: 12, color: col, weight: 700, anchor: "end" });
      else if (a.label) sansText(top, sx(a.x) + 7, (sy(a.y0) + sy(a.y1)) / 2, a.label, { size: 12, color: col, weight: 700 });
    } else if (a.type === "point" && inX(a.x)) {
      el("circle", { cx: sx(a.x), cy: sy(a.y), r: 5.5, fill: a.color || C.orange, stroke: C.white, "stroke-width": 2 }, top);
      if (a.label) sansText(top, sx(a.x) + (a.anchor === "end" ? -9 : 9), sy(a.y) - 10, a.label, { anchor: a.anchor || "start", size: 12, color: a.color || C.orange, weight: 700 });
    }
  }

  // A white halo keeps the annotation labels readable where they cross a curve.
  for (const t of top.querySelectorAll("text")) {
    t.setAttribute("stroke", C.white); t.setAttribute("stroke-width", 3.5);
    t.setAttribute("stroke-linejoin", "round"); t.setAttribute("paint-order", "stroke");
  }

  const cursor = el("g", { visibility: "hidden" }, svg);
  el("line", { y1: m.top, y2: m.top + ih, stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "3,3" }, cursor);
  const cDots = series.map((s) => el("circle", { r: 5, fill: s.color, stroke: C.white, "stroke-width": 2 }, cursor));
  const hover = el("g", { visibility: "hidden" }, svg);
  el("line", { y1: m.top, y2: m.top + ih, stroke: C.navy, "stroke-width": 1 }, hover);
  const hDots = series.map((s) => el("circle", { r: 4.5, fill: s.color, stroke: C.white, "stroke-width": 2 }, hover));
  const tip = document.createElement("div");
  tip.className = "me-tooltip";
  tip.style.display = "none";
  wrap.appendChild(tip);
  const place = (g, dots, tq) => {
    const xp = sx(tq);
    g.firstChild.setAttribute("x1", xp); g.firstChild.setAttribute("x2", xp);
    series.forEach((s, i) => {
      const j = nearestIndex(s.t, tq);
      dots[i].setAttribute("cx", xp);
      dots[i].setAttribute("visibility", isFinite(s.y[j]) ? "inherit" : "hidden");
      if (isFinite(s.y[j])) dots[i].setAttribute("cy", sy(Math.max(y0, Math.min(y1, s.y[j]))));
    });
  };
  const overlay = el("rect", { x: m.left, y: m.top, width: iw, height: ih, fill: "transparent" }, svg);
  overlay.addEventListener("pointermove", (ev) => {
    const box = svg.getBoundingClientRect();
    const xv = ((ev.clientX - box.left) / box.width) * width;
    const tq = Math.max(x0, Math.min(x1, x0 + ((xv - m.left) / iw) * (x1 - x0)));
    place(hover, hDots, tq);
    hover.setAttribute("visibility", "visible");
    tip.innerHTML = [xTip(tq)].concat(series.filter((s) => s.name && isFinite(s.y[nearestIndex(s.t, tq)])).map((s) => `${s.name}: ${fmt(s.y[nearestIndex(s.t, tq)])}`)).join("<br>");
    tip.style.display = "block";
    tip.style.left = `${Math.min((sx(tq) / width) * box.width + 12, box.width - tip.offsetWidth - 4)}px`;
    tip.style.top = `${ev.clientY - box.top - 10}px`;
  });
  overlay.addEventListener("pointerleave", () => { hover.setAttribute("visibility", "hidden"); tip.style.display = "none"; });
  wrap.setCursor = (tq) => {
    if (tq === null || tq === undefined) { cursor.setAttribute("visibility", "hidden"); return; }
    place(cursor, cDots, Math.min(tq, x1));
    cursor.setAttribute("visibility", "visible");
  };
  return wrap;
}

/**
 * Annotations that mark the standard specifications on a step response that
 * settles at yf: the final value, the 2% band, the peak, and the settling time.
 */
export function specAnnotations(sp, yf, { tol = 0.02, showBand = true, showPeak = true, showTs = true } = {}) {
  const a = [];
  if (showBand) a.push({ type: "band", y0: yf * (1 - tol), y1: yf * (1 + tol), label: `±${Math.round(tol * 100)}% band` });
  a.push({ type: "hline", y: yf, color: C.gray, label: "final value", labelLeft: true });
  if (showPeak && sp.tp !== null) {
    a.push({ type: "vline", x: sp.tp, color: C.purple, label: `peak time ${fmt(sp.tp)} s` });
    a.push({ type: "vline", x: sp.tp, color: C.orange, dash: "0", width: 0, label: `overshoot ${fmt(100 * sp.Mp)}%`, row: 1 });
    a.push({ type: "arrow", x: sp.tp, y0: yf, y1: sp.yMax, color: C.orange });
    a.push({ type: "point", x: sp.tp, y: sp.yMax, color: C.orange });
  }
  if (showTs && sp.ts !== null) a.push({ type: "vline", x: sp.ts, color: C.series_gold, label: `settling time ${fmt(sp.ts)} s`, row: showPeak && sp.tp !== null ? 2 : 0 });
  return a;
}

// ---------------------------------------------------------------------------
// The s-plane, with guide lines and a design region
// ---------------------------------------------------------------------------

/**
 * s-plane axes for a complex pole pair. Returns a <div> with
 *   .update({ poles, ghost, guides, region })
 * poles, ghost: arrays of [re, im]; guides: [re, im] of the pole to draw
 * the constant-zeta, constant-wn, constant-sigma, and constant-wd lines through;
 * region: { zetaMin, sigmaMin, wdMin } to shade the poles that meet the specs.
 * Set .onpick = ([re, im]) => ... to react to clicks (im >= 0).
 */
export function sPlaneDesign({ width = 400, height = 360, xDomain = [-6, 1], yDomain = [-6, 6], title = "s-plane with a pair of complex poles", guideLabels = true } = {}) {
  const ax = planeAxes({ width, height, xDomain, yDomain, xlabel: "Re s", ylabel: "Im s", title });
  const { svg, sx, sy, wrap } = ax;
  const [x0, x1] = xDomain, [y0, y1] = yDomain;
  const defs = svg.querySelector("defs") || el("defs", {}, svg);
  const id = nextId("sd7clip");
  el("rect", { x: sx(x0), y: sy(y1), width: sx(x1) - sx(x0), height: sy(y0) - sy(y1) }, el("clipPath", { id }, defs));
  const under = el("g", { "clip-path": `url(#${id})` });
  svg.insertBefore(under, svg.querySelector("line"));
  const over = el("g", { "clip-path": `url(#${id})` }, svg);
  const labels = el("g", {}, svg);
  const marks = el("g", {}, svg);
  const cross = (g, re, im, color, w = 3, d = 7) => {
    const x = sx(re), y = sy(im);
    el("path", { d: `M${x - d},${y - d} L${x + d},${y + d} M${x - d},${y + d} L${x + d},${y - d}`, stroke: color, "stroke-width": w, "stroke-linecap": "round" }, g);
  };
  const R = 3 * Math.max(x1 - x0, y1 - y0);
  const COL = { zeta: C.orange, sigma: C.purple, wd: C.series_gold, wn: C.gray };

  wrap.update = ({ poles = [], ghost = [], guides = null, region = null, poleColor = C.blue } = {}) => {
    under.replaceChildren(); over.replaceChildren(); labels.replaceChildren(); marks.replaceChildren();
    if (region) {
      const { zetaMin = 0, sigmaMin = 0, wdMin = 0 } = region;
      const slope = zetaMin > 0 ? Math.tan(Math.acos(Math.min(zetaMin, 0.999))) : 1e6;   // |Im| <= -Re * slope
      for (const sgn of [1, -1]) {
        const topPts = [], botPts = [];
        const xr = Math.min(-sigmaMin, 0);
        const N = 120;
        for (let i = 0; i <= N; i++) {
          const x = x0 + ((xr - x0) * i) / N;
          const hi = Math.min(Math.abs(sgn > 0 ? y1 : y0), -x * slope);
          if (hi >= wdMin) { topPts.push([x, sgn * hi]); botPts.push([x, sgn * wdMin]); }
        }
        if (topPts.length > 1) {
          const pts = topPts.concat(botPts.reverse()).map(([a, b]) => `${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join(" ");
          el("polygon", { points: pts, fill: C.correct, "fill-opacity": 0.13, stroke: "none" }, under);
        }
      }
      if (zetaMin > 0) {
        const ang = Math.acos(Math.min(zetaMin, 0.999));
        for (const sgn of [1, -1]) el("line", { x1: sx(0), y1: sy(0), x2: sx(-R * Math.cos(ang)), y2: sy(sgn * R * Math.sin(ang)), stroke: COL.zeta, "stroke-width": 2 }, over);
        const lx = Math.max(x0 * 0.92, -0.92 * y1 / Math.max(Math.tan(ang), 1e-6));
        sansText(labels, sx(lx), sy(Math.min(-lx * Math.tan(ang), y1 * 0.92)) - 8, `ζ = ${fmt(zetaMin)}`, { size: 12, color: COL.zeta, weight: 700 });
      }
      if (sigmaMin > 0) {
        el("line", { x1: sx(-sigmaMin), x2: sx(-sigmaMin), y1: sy(y0), y2: sy(y1), stroke: COL.sigma, "stroke-width": 2 }, over);
        sansText(labels, sx(-sigmaMin) + 5, sy(y0) - 10, `σ = ${fmt(sigmaMin)}`, { size: 12, color: COL.sigma, weight: 700 });
      }
      if (wdMin > 0) {
        for (const sgn of [1, -1]) el("line", { x1: sx(x0), x2: sx(0), y1: sy(sgn * wdMin), y2: sy(sgn * wdMin), stroke: COL.wd, "stroke-width": 2 }, over);
        sansText(labels, sx(x0) + 6, sy(wdMin) - 8, `ωd = ${fmt(wdMin)}`, { size: 12, color: COL.wd, weight: 700 });
      }
    }
    if (guides) {
      const [re, im] = guides;
      const wn = Math.hypot(re, im);
      const dash = "7,5";
      if (wn > 1e-9) {
        for (const sgn of [1, -1]) el("line", { x1: sx(0), y1: sy(0), x2: sx((R * re) / wn), y2: sy((sgn * R * im) / wn), stroke: COL.zeta, "stroke-width": 2, "stroke-dasharray": dash }, over);
        el("path", { d: `M${sx(0)},${sy(wn)} A${sx(wn) - sx(0)},${sy(0) - sy(wn)} 0 0 0 ${sx(0)},${sy(-wn)}`, fill: "none", stroke: COL.wn, "stroke-width": 1.5, "stroke-dasharray": "3,4" }, over);
      }
      el("line", { x1: sx(re), x2: sx(re), y1: sy(y0), y2: sy(y1), stroke: COL.sigma, "stroke-width": 2, "stroke-dasharray": dash }, over);
      if (im > 1e-9) for (const sgn of [1, -1]) el("line", { x1: sx(x0), x2: sx(x1), y1: sy(sgn * im), y2: sy(sgn * im), stroke: COL.wd, "stroke-width": 2, "stroke-dasharray": dash }, over);
      if (guideLabels) {
        sansText(labels, sx(re) - 5, sy(y0) - 10, "same envelope", { anchor: "end", size: 11, color: COL.sigma, weight: 700 });
        if (im > 1e-9) sansText(labels, sx(x1) - 6, sy(im) - 8, "same frequency", { size: 11, color: COL.wd, weight: 700, anchor: "end" });
        if (wn > 1e-9) {
          const k = 0.6 * Math.min(Math.abs(x0) / Math.max(Math.abs(re), 1e-9), y1 / Math.max(im, 1e-9));
          sansText(labels, sx(k * re), sy(k * im) - 9, "same overshoot", { size: 11, color: COL.zeta, weight: 700, anchor: "middle" });
        }
      }
    }
    const inside = ([re, im]) => re >= x0 && re <= x1 && im >= y0 && im <= y1;
    for (const p of ghost) if (inside(p)) cross(marks, p[0], p[1], C.gray, 2, 6);
    for (const p of poles) {
      if (inside(p)) { cross(marks, p[0], p[1], poleColor); continue; }
      if (p[0] < x0 && p[1] >= y0 && p[1] <= y1) {
        // A pole off the left edge: point at it and print where it is.
        const y = sy(p[1]), x = sx(x0) + 4;
        el("path", { d: `M${x},${y} l12,-7 l0,14 Z`, fill: poleColor }, marks);
        sansText(marks, x + 16, y - 11, `pole at ${fmt(p[0])}`, { size: 11, color: poleColor, weight: 700 });
      }
    }
  };
  svg.style.cursor = "crosshair";
  svg.addEventListener("click", (e) => {
    if (!wrap.onpick) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(svg.getScreenCTM().inverse());
    const x = x0 + ((q.x - sx(x0)) / (sx(x1) - sx(x0))) * (x1 - x0);
    const y = y0 + ((q.y - sy(y0)) / (sy(y1) - sy(y0))) * (y1 - y0);
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) wrap.onpick([x, Math.abs(y)]);
  });
  return wrap;
}

/**
 * Static figure of a complex pole pair and its geometry: the distance wn from
 * the origin, the real part -zeta wn, the imaginary part wd, and the angle theta
 * from the imaginary axis with sin(theta) = zeta.
 */
export function poleGeometryFigure({ width = 430, height = 380, re = -1.6, im = 2.8 } = {}) {
  const ax = planeAxes({ width, height, xDomain: [-3.4, 1.2], yDomain: [-3.6, 3.6], xlabel: "Re s", ylabel: "Im s", title: "A pair of complex poles at -zeta wn plus or minus j wd, a distance wn from the origin, at an angle theta from the imaginary axis" });
  const { svg, sx, sy } = ax;
  const g = el("g", {}, svg);
  const wn = Math.hypot(re, im);
  // Radius to the upper pole.
  el("line", { x1: sx(0), y1: sy(0), x2: sx(re), y2: sy(im), stroke: C.orange, "stroke-width": 2.5 }, g);
  mathSub(g, sx(re / 2) - 12, sy(im / 2) - 6, "ω", "n", { size: 19, color: C.orange, anchor: "end" });
  // Projections.
  el("line", { x1: sx(re), x2: sx(re), y1: sy(im), y2: sy(-im), stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, g);
  for (const s of [1, -1]) el("line", { x1: sx(re), x2: sx(0), y1: sy(s * im), y2: sy(s * im), stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, g);
  const lab = mathSub(g, sx(re), sy(0) + 20, "−ζω", "n", { size: 17 });
  for (const [k, v] of [["stroke", C.white], ["stroke-width", 5], ["paint-order", "stroke"], ["stroke-linejoin", "round"]]) lab.setAttribute(k, v);
  mathSub(g, sx(0) + 8, sy(im), "+jω", "d", { size: 17, anchor: "start" });
  mathSub(g, sx(0) + 8, sy(-im), "−jω", "d", { size: 17, anchor: "start" });
  // Angle theta from the positive imaginary axis to the radius.
  const r = 46;
  const th = Math.atan2(sx(re) - sx(0), -(sy(im) - sy(0)));
  el("path", { d: `M${sx(0)},${sy(0) - r} A${r},${r} 0 0 0 ${sx(0) + r * Math.sin(th)},${sy(0) - r * Math.cos(th)}`, fill: "none", stroke: C.black, "stroke-width": 1.5 }, g);
  mathText(g, sx(0) + (r + 12) * Math.sin(th / 2), sy(0) - (r + 12) * Math.cos(th / 2), "θ", { size: 18 });
  // Poles.
  for (const s of [1, -1]) {
    const x = sx(re), y = sy(s * im), d = 8;
    el("path", { d: `M${x - d},${y - d} L${x + d},${y + d} M${x - d},${y + d} L${x + d},${y - d}`, stroke: C.blue, "stroke-width": 3, "stroke-linecap": "round" }, g);
  }
  mathSub(g, sx(re) - 14, sy(im) - 14, "p", "+", { size: 18, color: C.blue, anchor: "end" });
  mathSub(g, sx(re) - 14, sy(-im) + 16, "p", "−", { size: 18, color: C.blue, anchor: "end" });
  return ax.wrap;
}

// ---------------------------------------------------------------------------
// Drawings
// ---------------------------------------------------------------------------

/** A small sketch-style response plot inside a gallery panel. */
function miniPlot(g, x, y, w, h, f, { tEnd = 10, yMax = 1.4, input = null, color = C.blue, head }) {
  el("line", { x1: x, x2: x + w, y1: y + h, y2: y + h, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, g);
  el("line", { x1: x, x2: x, y1: y + h, y2: y - 4, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, g);
  const px = (t) => x + (t / tEnd) * (w - 10), py = (v) => y + h - (v / yMax) * h;
  if (input) {
    let d = "";
    for (let i = 0; i <= 200; i++) { const t = (i * tEnd) / 200; d += `${i ? "L" : "M"}${px(t).toFixed(1)},${py(input(t)).toFixed(1)}`; }
    el("path", { d, fill: "none", stroke: C.gray, "stroke-width": 1.5, "stroke-dasharray": "4,3" }, g);
  }
  let d = "";
  for (let i = 0; i <= 200; i++) { const t = (i * tEnd) / 200; d += `${i ? "L" : "M"}${px(t).toFixed(1)},${py(f(t)).toFixed(1)}`; }
  el("path", { d, fill: "none", stroke: color, "stroke-width": 2.25, "stroke-linejoin": "round" }, g);
  mathText(g, x + w + 4, y + h, "t", { size: 14, anchor: "start" });
  return { px, py };
}

/**
 * Three transient questions: how far a car's suspension compresses in a
 * pothole, how fast a jet engine's thrust follows the throttle, and how far a
 * bungee jumper falls. Each panel pairs a drawing with a sketch of the response.
 */
export function transientGallery({ width = 660, height = 330 } = {}) {
  const svg = svgBox(width, height, "Three transient questions: a car wheel dropping into a pothole with its suspension, a jet engine whose thrust lags a throttle step, and a bungee jumper bouncing below a bridge. Below each drawing is a sketch of the response over time.");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("g7"));
  const headB = arrowMarker(svg, nextId("g7B"), C.blue);
  const headO = arrowMarker(svg, nextId("g7O"), C.orange);
  const panel = (i) => el("g", { transform: `translate(${i * 220},0)` }, svg);

  // Panel 1: quarter car over a pothole.
  const a = panel(0);
  const roadY = 150;
  el("path", { d: `M10,${roadY} H70 L78,${roadY + 22} H142 L150,${roadY} H210`, fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, a);
  hatch(a, 10, roadY + 40, 210, roadY + 40, "below");
  el("path", { d: `M10,${roadY} H70 L78,${roadY + 22} H142 L150,${roadY} H210 V${roadY + 40} H10 Z`, fill: C.gray_light, stroke: "none", "fill-opacity": 0.6 }, a);
  const wx = 104, wr = 20, wy = roadY + 22 - wr;
  el("circle", { cx: wx, cy: wy, r: wr, fill: C.gray, stroke: C.black, "stroke-width": LINE.schematic }, a);
  el("circle", { cx: wx, cy: wy, r: 7, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, a);
  const bodyTop = 52, bodyBot = 86;
  el("rect", { x: wx - 56, y: bodyTop, width: 112, height: bodyBot - bodyTop, rx: 4, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, a);
  mathText(a, wx, (bodyTop + bodyBot) / 2, "m", { size: 18 });
  el("path", { d: springPath(wx - 22, wy - 7, wx - 22, bodyBot, { coils: 4, amp: 8, lead: 8 }), fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, a);
  el("line", { x1: wx - 22, x2: wx + 22, y1: wy - 7, y2: wy - 7, stroke: C.black, "stroke-width": LINE.schematic }, a);
  el("line", { x1: wx + 22, x2: wx + 22, y1: wy - 7, y2: wy - 24, stroke: C.black, "stroke-width": LINE.schematic }, a);
  el("path", { d: `M${wx + 14},${wy - 44} V${wy - 22} H${wx + 30} V${wy - 44}`, fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, a);
  el("line", { x1: wx + 22, x2: wx + 22, y1: wy - 34, y2: bodyBot, stroke: C.black, "stroke-width": LINE.schematic }, a);
  el("line", { x1: wx + 16, x2: wx + 28, y1: wy - 34, y2: wy - 34, stroke: C.black, "stroke-width": LINE.schematic }, a);
  el("line", { x1: 184, x2: 184, y1: 60, y2: 100, stroke: C.orange, "stroke-width": 2, "marker-end": headO, "marker-start": headO }, a);
  sansText(a, 178, 116, "body", { size: 11, color: C.gray, anchor: "middle" });
  sansText(a, 178, 128, "motion", { size: 11, color: C.gray, anchor: "middle" });
  const fA = (t) => (t < 1 ? 0 : -0.9 * Math.exp(-0.45 * (t - 1)) * Math.sin(2.2 * (t - 1)));
  const gA = el("g", {}, a);
  miniPlot(gA, 30, 216, 160, 48, (t) => 0.7 + fA(t) * 0.55, { tEnd: 10, yMax: 1.4, head });
  sansText(a, 110, 292, "How far does the", { anchor: "middle", size: 12 });
  sansText(a, 110, 308, "suspension compress?", { anchor: "middle", size: 12 });

  // Panel 2: jet engine following a throttle step.
  const b = panel(1);
  const ey = 100;
  el("path", { d: `M34,${ey - 30} Q30,${ey} 34,${ey + 30} L150,${ey + 22} Q158,${ey} 150,${ey - 22} Z`, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, b);
  el("ellipse", { cx: 36, cy: ey, rx: 9, ry: 29, fill: C.gold_pale, stroke: C.black, "stroke-width": 1.5 }, b);
  for (const dy of [-18, -9, 0, 9, 18]) el("line", { x1: 30, x2: 42, y1: ey + dy, y2: ey + dy * 0.8, stroke: C.black, "stroke-width": 1.25 }, b);
  el("path", { d: `M150,${ey - 14} L166,${ey - 10} L166,${ey + 10} L150,${ey + 14}`, fill: C.gray_light, stroke: C.black, "stroke-width": 1.5 }, b);
  el("line", { x1: 120, x2: 52, y1: ey + 52, y2: ey + 52, stroke: C.blue, "stroke-width": 3, "marker-end": headB }, b);
  sansText(b, 88, ey + 66, "thrust", { anchor: "middle", size: 11, color: C.blue });
  // Throttle lever.
  el("line", { x1: 186, x2: 200, y1: ey + 30, y2: ey - 18, stroke: C.black, "stroke-width": 3, "stroke-linecap": "round" }, b);
  el("circle", { cx: 200, cy: ey - 20, r: 6, fill: C.orange_fill, stroke: C.black, "stroke-width": 1.5 }, b);
  el("rect", { x: 178, y: ey + 28, width: 24, height: 10, fill: C.gold_pale, stroke: C.black, "stroke-width": 1.5 }, b);
  sansText(b, 192, ey + 52, "throttle", { anchor: "middle", size: 11, color: C.gray });
  const gB = el("g", {}, b);
  miniPlot(gB, 30, 216, 160, 48, (t) => (t < 1.5 ? 0 : 1.05 * (1 - Math.exp(-(t - 1.5) / 1.6))), { tEnd: 10, yMax: 1.4, input: (t) => (t < 1.5 ? 0 : 1.05), head });
  sansText(b, 110, 292, "How long until the", { anchor: "middle", size: 12 });
  sansText(b, 110, 308, "thrust catches up?", { anchor: "middle", size: 12 });

  // Panel 3: bungee jumper below a bridge.
  const c = panel(2);
  el("rect", { x: 40, y: 22, width: 140, height: 14, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, c);
  for (const x of [56, 164]) el("line", { x1: x, x2: x, y1: 36, y2: 70, stroke: C.black, "stroke-width": LINE.schematic }, c);
  const anchorX = 110, cordEnd = 108;
  el("path", { d: springPath(anchorX, 36, anchorX, cordEnd, { coils: 7, amp: 6, lead: 6 }), fill: "none", stroke: C.purple, "stroke-width": 2 }, c);
  // Jumper upside down: feet at the cord, head at the bottom.
  const fy = cordEnd;
  el("line", { x1: anchorX - 5, x2: anchorX + 5, y1: fy, y2: fy, stroke: C.black, "stroke-width": 3, "stroke-linecap": "round" }, c);
  const limb = (x1, y1, x2, y2, w = 7) => {
    el("line", { x1, y1, x2, y2, stroke: C.black, "stroke-width": w + 3, "stroke-linecap": "round" }, c);
    el("line", { x1, y1, x2, y2, stroke: C.gold_light, "stroke-width": w, "stroke-linecap": "round" }, c);
  };
  limb(anchorX - 4, fy + 2, anchorX - 4, fy + 30); limb(anchorX + 4, fy + 2, anchorX + 4, fy + 30);
  limb(anchorX, fy + 32, anchorX, fy + 56, 13);
  limb(anchorX - 7, fy + 56, anchorX - 20, fy + 80, 6); limb(anchorX + 7, fy + 56, anchorX + 20, fy + 80, 6);
  el("circle", { cx: anchorX, cy: fy + 68, r: 9, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, c);
  el("line", { x1: 30, x2: 196, y1: 200, y2: 200, stroke: C.blue, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, c);
  sansText(c, 32, 191, "lowest point?", { anchor: "start", size: 11, color: C.blue });
  const gC = el("g", {}, c);
  miniPlot(gC, 30, 216, 160, 48, (t) => 0.65 - 0.6 * Math.exp(-0.3 * t) * Math.cos(1.7 * t), { tEnd: 10, yMax: 1.4, head });
  sansText(c, 110, 292, "How far will", { anchor: "middle", size: 12 });
  sansText(c, 110, 308, "the jumper fall?", { anchor: "middle", size: 12 });
  return svg;
}

/**
 * Road profile of a pothole: depth d (m, positive down) starting at x0 with
 * length len and sloped edges of width edge. Returns { r(x), dr(x) }.
 */
export function potholeProfile({ depth, x0 = 3, len = 1.2, edge = 0.15 }) {
  const r = (x) => {
    if (x <= x0 || x >= x0 + len) return 0;
    if (x < x0 + edge) return (-depth * (x - x0)) / edge;
    if (x > x0 + len - edge) return (-depth * (x0 + len - x)) / edge;
    return -depth;
  };
  const dr = (x) => {
    if (x <= x0 || x >= x0 + len) return 0;
    if (x < x0 + edge) return -depth / edge;
    if (x > x0 + len - edge) return depth / edge;
    return 0;
  };
  return { r, dr };
}

/**
 * Quarter-car body over a pothole: m z'' = -k (z - y) - b (z' - y'), with the
 * wheel following the road, y(t) = r(v t). Returns { t, y, z, comp } in meters,
 * where comp = y - z is the suspension compression (negative is extension).
 */
export function simulatePothole({ depth = 0.08, zeta = 0.3, wn = 8, v = 8, x0 = 3, len = 1.2, tEnd = 3, dt = 0.001 } = {}) {
  const { r, dr } = potholeProfile({ depth, x0, len });
  const n = Math.round(tEnd / dt) + 1;
  const t = new Float64Array(n), y = new Float64Array(n), z = new Float64Array(n), comp = new Float64Array(n);
  let zz = 0, vz = 0;
  const acc = (tt, zq, vq) => {
    const yq = r(v * tt), vy = v * dr(v * tt);
    return -wn * wn * (zq - yq) - 2 * zeta * wn * (vq - vy);
  };
  for (let i = 0; i < n; i++) {
    const ti = i * dt;
    t[i] = ti; y[i] = r(v * ti); z[i] = zz; comp[i] = y[i] - zz;
    // Semi-implicit RK4 on (z, vz); the input has corners, so use a small step.
    const k1v = acc(ti, zz, vz), k1z = vz;
    const k2v = acc(ti + dt / 2, zz + (dt / 2) * k1z, vz + (dt / 2) * k1v), k2z = vz + (dt / 2) * k1v;
    const k3v = acc(ti + dt / 2, zz + (dt / 2) * k2z, vz + (dt / 2) * k2v), k3z = vz + (dt / 2) * k2v;
    const k4v = acc(ti + dt, zz + dt * k3z, vz + dt * k3v), k4z = vz + dt * k3v;
    zz += (dt / 6) * (k1z + 2 * k2z + 2 * k3z + k4z);
    vz += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
  }
  return { t, y, z, comp, v, x0, len, depth };
}

/**
 * Animated quarter car driving over a pothole. The road scrolls under a fixed
 * wheel. Returns an <svg> with .update({ carX, y, z, hit }), lengths in meters.
 */
export function quarterCarScene({ width = 640, height = 230, depth = 0.08, x0 = 3, len = 1.2, pxPerM = 70, vScale = 320, travel = 0.06 } = {}) {
  const svg = svgBox(width, height, "A quarter-car model: a body mass on a spring and damper above a wheel that rolls along a road with a pothole");
  svg.classList.add("me-panel");
  const cx = width / 2, roadY0 = 182, wr = 24, axleRest = roadY0 - wr;
  const roadFill = el("path", { fill: C.gray_light, "fill-opacity": 0.6, stroke: "none" }, svg);
  const road = el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, svg);
  const { r } = potholeProfile({ depth, x0, len });
  const g = el("g", {}, svg);
  const wheel = el("circle", { cx, r: wr, fill: C.gray, stroke: C.black, "stroke-width": LINE.schematic }, g);
  const hub = el("circle", { cx, r: 8, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, g);
  const spring = el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, g);
  const axle = el("line", { x1: cx - 34, x2: cx + 34, stroke: C.black, "stroke-width": LINE.schematic }, g);
  const dpRod = el("line", { x1: cx + 34, x2: cx + 34, stroke: C.black, "stroke-width": LINE.schematic }, g);
  const dpCup = el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, g);
  const dpPiston = el("line", { stroke: C.black, "stroke-width": LINE.schematic }, g);
  const dpTop = el("line", { x1: cx + 34, x2: cx + 34, stroke: C.black, "stroke-width": LINE.schematic }, g);
  const stop = el("rect", { x: cx - 8, width: 16, height: 10, rx: 2, stroke: C.black, "stroke-width": 1.25 }, g);
  const body = el("rect", { x: cx - 90, width: 180, height: 46, rx: 6, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, g);
  const mLabel = mathText(g, cx, 0, "m", { size: 20 });
  const hitLabel = sansText(svg, cx + 104, 0, "bottomed out!", { size: 13, color: C.orange, weight: 700 });
  const restLine = el("line", { x1: cx + 96, x2: cx + 150, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
  sansText(svg, cx + 154, 0, "rest", { size: 11, color: C.gray }).setAttribute("id", nextId("rest7"));
  const restText = svg.lastChild;
  const bodyRestBottom = axleRest - 70;
  restLine.setAttribute("y1", bodyRestBottom - 23); restLine.setAttribute("y2", bodyRestBottom - 23);
  restText.setAttribute("y", bodyRestBottom - 23);

  svg.update = ({ carX = 0, y = 0, z = 0, hit = false } = {}) => {
    let d = "";
    for (let px = 0; px <= width; px += 3) {
      const X = carX + (px - cx) / pxPerM;
      d += `${px ? "L" : "M"}${px},${(roadY0 - r(X) * vScale).toFixed(1)}`;
    }
    road.setAttribute("d", d);
    roadFill.setAttribute("d", `${d}L${width},${height}L0,${height}Z`);
    const ay = axleRest - y * vScale;
    wheel.setAttribute("cy", ay); hub.setAttribute("cy", ay);
    const bb = bodyRestBottom - z * vScale;   // body bottom
    body.setAttribute("y", bb - 46);
    mLabel.setAttribute("y", bb - 23);
    const springBase = ay - 16;
    axle.setAttribute("y1", springBase); axle.setAttribute("y2", springBase);
    spring.setAttribute("d", springPath(cx - 34, springBase, cx - 34, bb, { coils: 5, amp: 9, lead: 8 }));
    // Damper: cup on the axle side, rod from the body.
    const mid = (springBase + bb) / 2;
    dpRod.setAttribute("y1", springBase); dpRod.setAttribute("y2", mid + 14);
    dpCup.setAttribute("d", `M${cx + 24},${mid - 10} V${mid + 14} H${cx + 44} V${mid - 10}`);
    dpPiston.setAttribute("x1", cx + 27); dpPiston.setAttribute("x2", cx + 41);
    dpPiston.setAttribute("y1", mid); dpPiston.setAttribute("y2", mid);
    dpTop.setAttribute("y1", mid); dpTop.setAttribute("y2", bb);
    // Bump stop on the axle: hit when the compression reaches the travel.
    stop.setAttribute("y", springBase - 10);
    stop.setAttribute("fill", hit ? C.orange : C.gray);
    hitLabel.setAttribute("y", bb - 60);
    hitLabel.setAttribute("visibility", hit ? "visible" : "hidden");
    void travel;
  };
  svg.update({});
  return svg;
}

/**
 * A radar dish turning to track an airplane that circles at a constant rate.
 * Angles in degrees, measured counterclockwise from the right.
 * Returns an <svg> with .update({ u, theta }).
 */
export function trackingScene({ width = 640, height = 250 } = {}) {
  const svg = svgBox(width, height, "A radar dish at the bottom of a half-circle turns to follow an airplane that moves along the half-circle at a constant rate; the dish lags behind the airplane");
  svg.classList.add("me-panel");
  const cx = width / 2, cy = 224, R = 190;
  hatch(svg, cx - 230, cy + 4, cx + 230, cy + 4, "below");
  el("path", { d: `M${cx + R},${cy} A${R},${R} 0 0 0 ${cx - R},${cy}`, fill: "none", stroke: C.gray_light, "stroke-width": 2, "stroke-dasharray": "6,5" }, svg);
  for (const deg of [0, 45, 90, 135, 180]) {
    const a = (deg * Math.PI) / 180;
    sansText(svg, cx + (R + 16) * Math.cos(a), cy - (R + 12) * Math.sin(a), `${deg}°`, { anchor: "middle", size: 11, color: C.gray });
  }
  const lag = el("path", { fill: C.orange, "fill-opacity": 0.18, stroke: C.orange, "stroke-width": 1.5 }, svg);
  const lagText = sansText(svg, 0, 0, "lag", { size: 12, color: C.orange, weight: 700, anchor: "middle" });
  const beam = el("line", { x1: cx, y1: cy - 18, stroke: C.blue, "stroke-width": 2, "stroke-dasharray": "2,4" }, svg);
  const dish = el("g", {}, svg);
  el("path", { d: "M4,-30 Q-22,0 4,30 Z", fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, dish);
  el("line", { x1: -9, x2: 30, y1: 0, y2: 0, stroke: C.black, "stroke-width": 2 }, dish);
  el("circle", { cx: 30, cy: 0, r: 3.5, fill: C.black }, dish);
  el("path", { d: `M${cx - 16},${cy} L${cx},${cy - 18} L${cx + 16},${cy} Z`, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  svg.appendChild(dish);
  const plane = el("g", {}, svg);
  el("path", { d: "M-14,0 L12,0 M2,0 L-6,-10 M2,0 L-6,10 M-12,0 L-16,-5 M-12,0 L-16,5", stroke: C.navy, "stroke-width": 3, "stroke-linecap": "round", fill: "none" }, plane);

  svg.update = ({ u = 0, theta = 0 } = {}) => {
    const au = (u * Math.PI) / 180, at = (theta * Math.PI) / 180;
    const px = cx + R * Math.cos(au), py = cy - R * Math.sin(au);
    // The airplane flies counterclockwise, so its nose points along the tangent.
    plane.setAttribute("transform", `translate(${px},${py}) rotate(${-u - 90})`);
    plane.setAttribute("visibility", u <= 182 ? "visible" : "hidden");
    dish.setAttribute("transform", `translate(${cx},${cy - 18}) rotate(${-theta})`);
    beam.setAttribute("x2", cx + R * Math.cos(at)); beam.setAttribute("y2", cy - 18 - (R - 18) * Math.sin(at));
    const rr = 120;
    if (u - theta > 0.5) {
      const large = u - theta > 180 ? 1 : 0;
      lag.setAttribute("d", `M${cx},${cy - 18} L${cx + rr * Math.cos(at)},${cy - 18 - rr * Math.sin(at)} A${rr},${rr} 0 ${large} 0 ${cx + rr * Math.cos(au)},${cy - 18 - rr * Math.sin(au)} Z`);
      const am = (au + at) / 2;
      lagText.setAttribute("x", cx + (rr + 14) * Math.cos(am)); lagText.setAttribute("y", cy - 18 - (rr + 14) * Math.sin(am));
      lagText.setAttribute("visibility", "visible");
    } else { lag.setAttribute("d", ""); lagText.setAttribute("visibility", "hidden"); }
  };
  svg.update({});
  return svg;
}
