// ME 3017 interactive-demo library: simulation, plots, and schematics.
// Every color comes from palette.js, which style/build_style.py generates
// from style/palette.json. Do not write hex colors in this file.

import { C, SERIES, LINE } from "./palette.js";
export { C, SERIES, LINE };

const SVGNS = "http://www.w3.org/2000/svg";
const MATH_FONT = '"Latin Modern Math", "STIX Two Math", "Cambria Math", "Times New Roman", serif';
const SANS_FONT = '"Roboto", "Helvetica Neue", Arial, sans-serif';

// ---------------------------------------------------------------------------
// Small DOM helpers
// ---------------------------------------------------------------------------

function el(name, attrs = {}, parent = null) {
  const node = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) node.setAttribute(k, v);
  }
  if (parent) {
    parent.appendChild(node);
    if (attrs["marker-end"] || attrs["marker-start"]) { capArrowheads(node, parent); trimArrow(node); }
  }
  return node;
}

// An arrowhead scales with its line's stroke width, so thick lines get huge heads.
// Heads are capped at HEAD_MAX drawing units (the size on a 1.5-wide line), except that
// a very thick line keeps a head of at least 4 stroke widths so the head stays visible.
const HEAD_MAX = 10.5;
function capArrowheads(node, parent) {
  const sw = parseFloat(node.getAttribute("stroke-width"));
  const svg = parent.ownerSVGElement || (parent.tagName === "svg" ? parent : null);
  if (!(sw > 0) || !svg) return;
  for (const attr of ["marker-end", "marker-start"]) {
    const m = (node.getAttribute(attr) || "").match(/^url\(#(.+)\)$/);
    if (!m) continue;
    const mk = svg.querySelector(`marker[id="${m[1]}"]`);
    if (!mk || (mk.getAttribute("markerUnits") || "strokeWidth") !== "strokeWidth") continue;
    const cap = Math.max(HEAD_MAX, 4 * sw);
    if (parseFloat(mk.getAttribute("markerWidth")) * sw <= cap + 1e-9) continue;
    const size = Math.round((cap / sw) * 1000) / 1000, id = `${m[1]}-s${String(size).replace(".", "_")}`;
    if (!svg.querySelector(`marker[id="${id}"]`)) {
      const c = mk.cloneNode(true);
      c.setAttribute("id", id); c.setAttribute("markerWidth", size); c.setAttribute("markerHeight", size);
      mk.parentNode.appendChild(c);
    }
    node.setAttribute(attr, `url(#${id})`);
  }
}

// A line that runs to the tip of its arrowhead is wider than the tip and makes it look
// blunt. The line is dashed so that it stops inside the head instead. Updates that move
// the arrow go through node.setAttribute, which is wrapped to recompute the dash.
const GEOMETRY = new Set(["x1", "y1", "x2", "y2", "d", "stroke-width", "marker-end", "marker-start"]);
function trimArrow(node) {
  const set = (k, v) => SVGElement.prototype.setAttribute.call(node, k, v);
  const num = (k) => parseFloat(node.getAttribute(k)) || 0;
  const own = (node.getAttribute("stroke-dasharray") || "").split(/[ ,]+/).map(Number).filter((v) => v > 0);
  const widths = {};
  const headSize = (attr) => {
    const m = (node.getAttribute(attr) || "").match(/^url\(#(.+)\)$/);
    if (!m) return 0;
    if (!widths[m[1]]) {
      const mk = node.ownerSVGElement?.querySelector(`marker[id="${m[1]}"]`);
      if (!mk) return 0;
      widths[m[1]] = parseFloat(mk.getAttribute("markerWidth"));
    }
    return widths[m[1]];
  };
  const trim = () => {
    let L;
    if (node.tagName === "line") L = Math.hypot(num("x2") - num("x1"), num("y2") - num("y1"));
    else { if (!node.getAttribute("d")) return; L = node.getTotalLength(); }
    const sw = num("stroke-width") || 1;
    const a = 0.5 * sw * headSize("marker-start"), b = L - 0.5 * sw * headSize("marker-end");
    // Dash list: a gap up to a, the visible part from a to b (with the arrow's own dashes, if any), then a gap.
    const list = [0, a];
    if (b > a) {
      if (own.length === 2) {
        let x = a;
        while (x < b) { list.push(Math.min(own[0], b - x)); x += own[0]; if (x < b) { list.push(own[1]); x += own[1]; } }
        if (list.length % 2 === 0) list.push(0);
      } else list.push(b - a);
      list.push(2 * L + 10);
    } else list.push(0, 2 * L + 10);
    set("stroke-dasharray", list.map((v) => +v.toFixed(2)).join(" "));
  };
  // The head takes the color of the line, including after the line changes color.
  const recolor = () => {
    const color = node.getAttribute("stroke"), svg = node.ownerSVGElement;
    if (!color || !svg) return;
    for (const attr of ["marker-end", "marker-start"]) {
      const m = (node.getAttribute(attr) || "").match(/^url\(#(.+?)(-c[0-9a-zA-Z_]+)?\)$/);
      if (!m) continue;
      const mk = svg.querySelector(`marker[id="${m[1]}${m[2] || ""}"]`);
      if (!mk || mk.firstElementChild?.getAttribute("fill") === color) continue;
      const id = `${m[1]}-c${color.replace(/[^0-9a-zA-Z]/g, "_")}`;
      if (!svg.querySelector(`marker[id="${id}"]`)) {
        const c = mk.cloneNode(true);
        c.setAttribute("id", id); c.firstElementChild.setAttribute("fill", color);
        mk.parentNode.appendChild(c);
      }
      set(attr, `url(#${id})`);
    }
  };
  node.setAttribute = (k, v) => {
    set(k, v);
    if (k === "stroke" || k.startsWith("marker-")) recolor();
    if (GEOMETRY.has(k)) trim();
  };
  recolor();
  trim();
}

// Unicode subscript letters (aₜ, vₒ, ωₙ) are missing from most math and sans
// fonts and show as boxes, so a run of subscripts that contains one is drawn as
// a lowered, smaller tspan instead. Runs of subscript digits alone (x₁) are kept
// as they are, since every font has those.
const SUB = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9", "₊": "+", "₋": "−", "₌": "=", "₍": "(", "₎": ")",
  "ₐ": "a", "ₑ": "e", "ₒ": "o", "ₓ": "x", "ₕ": "h", "ₖ": "k", "ₗ": "l", "ₘ": "m", "ₙ": "n", "ₚ": "p", "ₛ": "s", "ₜ": "t", "ᵢ": "i", "ⱼ": "j", "ᵣ": "r", "ᵤ": "u", "ᵥ": "v" };
const SUB_RUN = new RegExp(`[${Object.keys(SUB).join("")}]+`, "g");
const SUB_LETTER = /[ₐₑₒₓₕₖₗₘₙₚₛₜᵢⱼᵣᵤᵥ]/;

function setText(t, text) {
  let last = 0;
  for (const m of text.matchAll(SUB_RUN)) {
    if (!SUB_LETTER.test(m[0])) continue;
    if (m.index > last) t.appendChild(document.createTextNode(text.slice(last, m.index)));
    el("tspan", { "baseline-shift": "sub", "font-size": "72%" }, t).textContent = [...m[0]].map((c) => SUB[c]).join("");
    last = m.index + m[0].length;
  }
  if (last < text.length) t.appendChild(document.createTextNode(text.slice(last)));
}

function mathText(parent, x, y, text, { size = 18, anchor = "middle", color = C.black, baseline = "middle" } = {}) {
  const t = el("text", {
    x, y, "text-anchor": anchor, "dominant-baseline": baseline,
    "font-family": MATH_FONT, "font-style": "italic", "font-size": size, fill: color,
  }, parent);
  setText(t, text);
  fitText(t, size, parent);
  return t;
}

// On a narrow screen, or in a figure beside another one, a drawing is shown smaller than it
// is drawn. Its text is then enlarged, by at most BOOST_MAX, to stay at least MIN_PX tall.
const MIN_PX = 12, BOOST_MAX = 1.35;
const fitted = new WeakMap(); // root <svg> -> { scale, texts }
const resizeWatch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) {
    const f = fitted.get(target), w = target.viewBox.baseVal.width;
    if (!f || !w || !contentRect.width) continue;
    f.scale = contentRect.width / w;
    f.texts = f.texts.filter(([t]) => t.isConnected);
    for (const [t, size] of f.texts) t.setAttribute("font-size", fitSize(size, f.scale));
  }
});
const fitSize = (size, scale) => +Math.min(size * BOOST_MAX, Math.max(size, MIN_PX / scale)).toFixed(2);

export function fitText(t, size, parent) {
  const svg = parent.ownerSVGElement || (parent.tagName === "svg" ? parent : null);
  if (!svg || !resizeWatch) return;
  if (!fitted.has(svg)) { fitted.set(svg, { scale: 0, texts: [] }); resizeWatch.observe(svg); }
  const f = fitted.get(svg);
  f.texts.push([t, size]);
  if (f.texts.length > 2000) f.texts = f.texts.filter(([x]) => x.isConnected);
  if (f.scale) t.setAttribute("font-size", fitSize(size, f.scale));
}

// Figures are drawn up to about 640 units wide and shown at about 580 px, so smaller text is hard to read.
const MIN_TEXT = 15;

function sansText(parent, x, y, text, { size = 15, anchor = "start", color = C.navy, baseline = "middle", weight = 400 } = {}) {
  size = Math.max(size, MIN_TEXT);
  const t = el("text", {
    x, y, "text-anchor": anchor, "dominant-baseline": baseline,
    "font-family": SANS_FONT, "font-size": size, fill: color, "font-weight": weight,
  }, parent);
  setText(t, text);
  fitText(t, size, parent);
  return t;
}

function arrowMarker(svg, id, color = C.black) {
  let defs = svg.querySelector("defs");
  if (!defs) defs = el("defs", {}, svg);
  const m = el("marker", {
    id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7,
    orient: "auto-start-reverse", markerUnits: "strokeWidth",
  }, defs);
  el("path", { d: "M0,1 L10,5 L0,9 z", fill: color }, m);
  return `url(#${id})`;
}

let uid = 0;
const nextId = (prefix) => `${prefix}-${++uid}`;

export function fmt(v, digits = 3) {
  if (!isFinite(v)) return "∞";
  if (v === 0) return "0";
  const a = Math.abs(v);
  if (a >= 1e4 || a < 1e-3) return v.toExponential(2);
  return Number(v.toPrecision(digits)).toString();
}

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------

/**
 * Simulate m x'' + b x' + k x = u(t) with fourth-order Runge-Kutta.
 * Returns time, position, velocity, and the energy bookkeeping terms:
 * kinetic T, spring potential V, dissipated D, and input work W.
 */
export function simulateSMD({ m, b, k, x0 = 0, v0 = 0, u = () => 0, tEnd = 10, dt = 0.002 }) {
  const n = Math.max(2, Math.ceil(tEnd / dt) + 1);
  const t = new Float64Array(n), x = new Float64Array(n), v = new Float64Array(n);
  const T = new Float64Array(n), V = new Float64Array(n), D = new Float64Array(n), W = new Float64Array(n);
  const f = (ti, xi, vi) => (u(ti) - b * vi - k * xi) / m;
  x[0] = x0; v[0] = v0;
  for (let i = 0; i < n - 1; i++) {
    const ti = i * dt, xi = x[i], vi = v[i];
    const k1x = vi, k1v = f(ti, xi, vi);
    const k2x = vi + 0.5 * dt * k1v, k2v = f(ti + 0.5 * dt, xi + 0.5 * dt * k1x, vi + 0.5 * dt * k1v);
    const k3x = vi + 0.5 * dt * k2v, k3v = f(ti + 0.5 * dt, xi + 0.5 * dt * k2x, vi + 0.5 * dt * k2v);
    const k4x = vi + dt * k3v, k4v = f(ti + dt, xi + dt * k3x, vi + dt * k3v);
    x[i + 1] = xi + (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    v[i + 1] = vi + (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    t[i + 1] = (i + 1) * dt;
  }
  for (let i = 0; i < n; i++) {
    T[i] = 0.5 * m * v[i] * v[i];
    V[i] = 0.5 * k * x[i] * x[i];
    if (i > 0) {
      D[i] = D[i - 1] + 0.5 * dt * b * (v[i] * v[i] + v[i - 1] * v[i - 1]);
      W[i] = W[i - 1] + 0.5 * dt * (u(t[i]) * v[i] + u(t[i - 1]) * v[i - 1]);
    }
  }
  return { t, x, v, T, V, D, W };
}

/** Natural frequency, damping ratio, damped frequency, and regime of m, b, k. */
export function secondOrder({ m, b, k }) {
  const wn = Math.sqrt(k / m);
  const zeta = b / (2 * Math.sqrt(m * k));
  const wd = zeta < 1 ? wn * Math.sqrt(1 - zeta * zeta) : NaN;
  let regime = "underdamped";
  if (zeta === 0) regime = "undamped";
  else if (Math.abs(zeta - 1) < 1e-9) regime = "critically damped";
  else if (zeta > 1) regime = "overdamped";
  return { wn, zeta, wd, regime };
}

/** Index of the sample nearest to time tq in a uniformly sampled array t. */
function nearestIndex(t, tq) {
  const dt = t[1] - t[0];
  return Math.max(0, Math.min(t.length - 1, Math.round((tq - t[0]) / dt)));
}

/** Keep about maxPoints samples for drawing. */
function thin(t, y, maxPoints = 800) {
  const step = Math.max(1, Math.floor(t.length / maxPoints));
  const tt = [], yy = [];
  for (let i = 0; i < t.length; i += step) { tt.push(t[i]); yy.push(y[i]); }
  if (tt[tt.length - 1] !== t[t.length - 1]) { tt.push(t[t.length - 1]); yy.push(y[y.length - 1]); }
  return [tt, yy];
}

// ---------------------------------------------------------------------------
// Plots
// ---------------------------------------------------------------------------

function niceTicks(lo, hi, count = 5) {
  if (lo === hi) { lo -= 1; hi += 1; }
  const span = hi - lo;
  const step0 = Math.pow(10, Math.floor(Math.log10(span / count)));
  const err = (count / span) * step0;
  const step = step0 * (err <= 0.15 ? 10 : err <= 0.35 ? 5 : err <= 0.75 ? 2 : 1);
  const ticks = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9 * step; v += step) ticks.push(Math.abs(v) < 1e-12 ? 0 : v);
  return ticks;
}

function extent(arrays, pad = 0.08) {
  let lo = Infinity, hi = -Infinity;
  for (const a of arrays) for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (!isFinite(lo)) { lo = -1; hi = 1; }
  if (lo === hi) { lo -= 1; hi += 1; }
  const p = (hi - lo) * pad;
  return [lo - p, hi + p];
}

/**
 * Line plot of one or more time series.
 *
 * series: [{ t, y, name, label, color, dash, width }]; label is the short
 *         direct label at the curve's end (defaults to name).
 * register: "data" (ticks, grid, units) or "sketch" (slide look: arrowed axes
 *           through the origin, no ticks).
 * Returns a <div> whose .setCursor(t) moves a time cursor.
 */
export function timePlot({
  series, width = 640, height = 260, register = "data",
  xlabel = "time t (s)", ylabel = "x (m)", sketchX = "t", sketchY = "x(t)",
  yDomain = null, xDomain = null, envelope = null, legend = true, directLabels = true,
  valueDigits = 3, xTip = (v) => `t = ${fmt(v)} s`,
} = {}) {
  const wrap = document.createElement("div");
  wrap.style.position = "relative";
  wrap.style.maxWidth = `${width}px`;

  const multi = series.length > 1;
  if (legend && multi) {
    const row = document.createElement("div");
    row.style.cssText = `display:flex;gap:16px;flex-wrap:wrap;font:13px ${SANS_FONT};color:${C.navy};margin:2px 0 4px`;
    for (const s of series) {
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

  const sketch = register === "sketch";
  const labelRoom = directLabels && multi ? 40 : 16;
  const margin = sketch
    ? { top: 26, right: 40 + (directLabels && multi ? 50 : 0), bottom: 20, left: 24 }
    : { top: 12, right: labelRoom, bottom: 44, left: 62 };
  const iw = width - margin.left - margin.right;
  const ih = height - margin.top - margin.bottom;

  const tAll = series.map((s) => s.t);
  const [t0, t1] = xDomain || [Math.min(...tAll.map((a) => a[0])), Math.max(...tAll.map((a) => a[a.length - 1]))];
  let [y0, y1] = yDomain || extent(series.map((s) => s.y).concat(envelope ? [envelope.upper, envelope.lower] : []));
  if (sketch) { const a = Math.max(Math.abs(y0), Math.abs(y1)); y0 = -a; y1 = a; }
  const sx = (v) => margin.left + ((v - t0) / (t1 - t0)) * iw;
  const sy = (v) => margin.top + (1 - (v - y0) / (y1 - y0)) * ih;

  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.overflow = "visible";
  wrap.appendChild(svg);
  const title = el("title", {}, svg);
  title.textContent = `Plot of ${series.map((s) => s.name).join(", ")} versus time`;

  if (sketch) {
    const head = arrowMarker(svg, nextId("ax"));
    const yZero = sy(0);
    el("line", { x1: margin.left - 8, y1: yZero, x2: width - margin.right + 18, y2: yZero, stroke: C.black, "stroke-width": 1.75, "marker-end": head }, svg);
    el("line", { x1: margin.left, y1: height - margin.bottom + 6, x2: margin.left, y2: margin.top - 14, stroke: C.black, "stroke-width": 1.75, "marker-end": head }, svg);
    mathText(svg, width - margin.right + 30, yZero, sketchX, { size: 22, anchor: "start" });
    mathText(svg, margin.left + 14, margin.top - 8, sketchY, { size: 22, anchor: "start" });
  } else {
    const xt = niceTicks(t0, t1, 6), yt = niceTicks(y0, y1, 5);
    for (const v of yt) {
      el("line", { x1: margin.left, x2: margin.left + iw, y1: sy(v), y2: sy(v), stroke: C.gray_light, "stroke-width": v === 0 ? 1.5 : 1 }, svg);
      sansText(svg, margin.left - 8, sy(v), fmt(v), { anchor: "end", color: C.gray, size: 12 });
    }
    for (const v of xt) {
      el("line", { x1: sx(v), x2: sx(v), y1: margin.top + ih, y2: margin.top + ih + 5, stroke: C.navy }, svg);
      sansText(svg, sx(v), margin.top + ih + 17, fmt(v), { anchor: "middle", color: C.gray, size: 12 });
    }
    el("line", { x1: margin.left, x2: margin.left + iw, y1: margin.top + ih, y2: margin.top + ih, stroke: C.navy }, svg);
    el("line", { x1: margin.left, x2: margin.left, y1: margin.top, y2: margin.top + ih, stroke: C.navy }, svg);
    sansText(svg, margin.left + iw / 2, height - 6, xlabel, { anchor: "middle", size: 13 });
    const yl = sansText(svg, 14, margin.top + ih / 2, ylabel, { anchor: "middle", size: 13 });
    yl.setAttribute("transform", `rotate(-90 14 ${margin.top + ih / 2})`);
  }

  const clipId = nextId("clip");
  const clip = el("clipPath", { id: clipId }, el("defs", {}, svg));
  el("rect", { x: margin.left, y: margin.top - 4, width: iw + 4, height: ih + 8 }, clip);
  const plotG = el("g", { "clip-path": `url(#${clipId})` }, svg);

  if (envelope) {
    for (const key of ["upper", "lower"]) {
      const [tt, yy] = thin(envelope.t, envelope[key]);
      el("path", {
        d: tt.map((tv, i) => `${i ? "L" : "M"}${sx(tv).toFixed(1)},${sy(yy[i]).toFixed(1)}`).join(""),
        fill: "none", stroke: C.gray, "stroke-width": 1.5, "stroke-dasharray": LINE.envelopeDash, "stroke-linecap": "round",
      }, plotG);
    }
  }

  const ends = [];
  for (const s of series) {
    const [tt, yy] = thin(s.t, s.y);
    if (s.fill) {
      const y0px = sy(Math.max(y0, Math.min(y1, 0)));
      el("path", {
        d: `M${sx(tt[0]).toFixed(1)},${y0px.toFixed(1)}` + tt.map((tv, i) => `L${sx(tv).toFixed(1)},${sy(yy[i]).toFixed(1)}`).join("") + `L${sx(tt[tt.length - 1]).toFixed(1)},${y0px.toFixed(1)}Z`,
        fill: s.color, "fill-opacity": 0.15, stroke: "none",
      }, plotG);
    }
    el("path", {
      d: tt.map((tv, i) => `${i ? "L" : "M"}${sx(tv).toFixed(1)},${sy(yy[i]).toFixed(1)}`).join(""),
      fill: "none", stroke: s.color, "stroke-width": s.width || LINE.curve, "stroke-dasharray": s.dash || null,
      "stroke-linejoin": "round", "stroke-linecap": "round",
    }, plotG);
    ends.push({ y: sy(yy[yy.length - 1]), name: s.label || s.name, color: s.color });
  }

  if (directLabels && multi) {
    ends.sort((a, b) => a.y - b.y);
    // Spread labels at least 14 px apart, keeping the stack inside the plot.
    const gap = 14, bottom = margin.top + ih, top = margin.top;
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < gap) ends[i].y = ends[i - 1].y + gap;
    const over = ends.length ? ends[ends.length - 1].y - bottom : 0;
    if (over > 0) for (const e of ends) e.y -= over;
    for (let i = ends.length - 2; i >= 0; i--) if (ends[i + 1].y - ends[i].y < gap) ends[i].y = ends[i + 1].y - gap;
    if (ends.length && ends[0].y < top) { const d = top - ends[0].y; for (const e of ends) e.y += d; }
    for (const e of ends) sansText(svg, margin.left + iw + 10, e.y, e.name, { size: 12, color: C.navy });
  }

  // Time cursor (driven by animations) and hover crosshair with tooltip.
  const cursor = el("g", { visibility: "hidden" }, svg);
  el("line", { x1: 0, x2: 0, y1: margin.top, y2: margin.top + ih, stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "3,3" }, cursor);
  const cursorDots = series.map((s) => el("circle", { r: 5, fill: s.color, stroke: C.white, "stroke-width": 2 }, cursor));

  const hover = el("g", { visibility: "hidden" }, svg);
  el("line", { x1: 0, x2: 0, y1: margin.top, y2: margin.top + ih, stroke: C.navy, "stroke-width": 1 }, hover);
  const hoverDots = series.map((s) => el("circle", { r: 4.5, fill: s.color, stroke: C.white, "stroke-width": 2 }, hover));
  const tip = document.createElement("div");
  tip.className = "me-tooltip";
  tip.style.display = "none";
  wrap.appendChild(tip);

  function placeAt(group, dots, tq) {
    const xpx = sx(tq);
    group.firstChild.setAttribute("x1", xpx);
    group.firstChild.setAttribute("x2", xpx);
    series.forEach((s, i) => {
      const j = nearestIndex(s.t, tq);
      dots[i].setAttribute("cx", xpx);
      dots[i].setAttribute("cy", sy(s.y[j]));
    });
  }

  const overlay = el("rect", { x: margin.left, y: margin.top, width: iw, height: ih, fill: "transparent" }, svg);
  overlay.addEventListener("pointermove", (ev) => {
    const box = svg.getBoundingClientRect();
    const xv = ((ev.clientX - box.left) / box.width) * width;
    const tq = Math.max(t0, Math.min(t1, t0 + ((xv - margin.left) / iw) * (t1 - t0)));
    placeAt(hover, hoverDots, tq);
    hover.setAttribute("visibility", "visible");
    const lines = [xTip(tq)].concat(series.map((s) => `${s.name}: ${fmt(s.y[nearestIndex(s.t, tq)], valueDigits)}`));
    tip.innerHTML = lines.join("<br>");
    tip.style.display = "block";
    const left = ((sx(tq) / width) * box.width) + 12;
    tip.style.left = `${Math.min(left, box.width - tip.offsetWidth - 4)}px`;
    tip.style.top = `${(ev.clientY - box.top) - 10}px`;
  });
  overlay.addEventListener("pointerleave", () => {
    hover.setAttribute("visibility", "hidden");
    tip.style.display = "none";
  });

  wrap.setCursor = (tq) => {
    if (tq === null || tq === undefined) { cursor.setAttribute("visibility", "hidden"); return; }
    placeAt(cursor, cursorDots, Math.min(tq, t1));
    cursor.setAttribute("visibility", "visible");
  };
  return wrap;
}

// ---------------------------------------------------------------------------
// Schematic pieces, drawn in the lecture-slide style
// ---------------------------------------------------------------------------

function hatch(parent, x1, y1, x2, y2, side = "below", spacing = 9, len = 9) {
  const g = el("g", { stroke: C.black, "stroke-width": 1.5 }, parent);
  el("line", { x1, y1, x2, y2, "stroke-width": LINE.schematic }, g);
  if (y1 === y2) {
    const dy = side === "below" ? len : -len;
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2) - spacing / 2; x += spacing) {
      el("line", { x1: x + spacing, y1, x2: x + spacing - len, y2: y1 + dy }, g);
    }
  } else {
    const dx = side === "left" ? -len : len;
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2) - spacing / 2; y += spacing) {
      el("line", { x1, y1: y, x2: x1 + dx, y2: y + spacing }, g);
    }
  }
  return g;
}

/** The zigzag edge of a cut pipe from (x, y0) to (x, y1), as path points to append after an M or L. */
function breakEdge(x, y0, y1, { amp = 4, n = 3 } = {}) {
  return Array.from({ length: n + 1 }, (_, i) => `${x + (i % 2 ? -amp : amp)},${y0 + ((y1 - y0) * i) / n}`).join(" L");
}

/**
 * A horizontal pipe from xa to xb, centered on y, with bore height h. Each end is "flat",
 * "rim" (a wider collar around the opening), or "break" (a zigzag where the drawing cuts
 * the pipe off although it continues).
 */
function pipe(parent, xa, xb, y, h, { left = "flat", right = "flat", fill = C.gold_light, opacity = 1, stroke = C.black, width = LINE.schematic, rim = 9, lip = 5 } = {}) {
  const g = el("g", { fill, "fill-opacity": opacity, stroke, "stroke-width": width, "stroke-linejoin": "round" }, parent);
  const t = y - h / 2, b = y + h / 2;
  const a = left === "rim" ? xa + rim : xa, c = right === "rim" ? xb - rim : xb;
  const L = left === "break" ? breakEdge(a, t, b) : `${a},${t} L${a},${b}`;
  const R = right === "break" ? breakEdge(c, b, t) : `${c},${b} L${c},${t}`;
  el("path", { d: `M${L} L${R} Z` }, g);
  if (left === "rim") el("rect", { x: xa, y: t - lip, width: rim, height: h + 2 * lip }, g);
  if (right === "rim") el("rect", { x: c, y: t - lip, width: rim, height: h + 2 * lip }, g);
  return g;
}

/**
 * A cartoon raised hand (like the emoji), with the tip of its middle finger at (0, 0).
 * Each shape is drawn twice: a thick dark outline underneath, then the fill on top, so the
 * outlines merge. The thumb is drawn into thumbParent, so that a held object can lie
 * between the thumb and the fingers.
 */
function cartoonHand(parent, { thumbParent = null, outline = 1.5 } = {}) {
  const thumb = { x: -24, y: 14, width: 8, height: 24, rx: 4, transform: "rotate(-32 -16 36)" };
  const rest = [
    { x: -13.5, y: 4, width: 8, height: 26, rx: 4 },  // index finger
    { x: -4, y: 0, width: 8, height: 28, rx: 4 },     // middle finger
    { x: 5.5, y: 3, width: 8, height: 26, rx: 4 },    // ring finger
    { x: 15, y: 10, width: 7, height: 20, rx: 3.5 },  // little finger
    { x: -15, y: 22, width: 37, height: 26, rx: 10 }, // palm
  ];
  const draw = (shapes, into) => {
    for (const [stroke, sw] of [[C.black, 2 * outline], ["none", 0]]) {
      for (const a of shapes) el("rect", { ...a, fill: C.buzz_gold, stroke, "stroke-width": sw }, into);
    }
  };
  if (thumbParent) draw([thumb], thumbParent);
  draw(thumbParent ? rest : [...rest.slice(0, 4), thumb, rest[4]], parent);
  el("rect", { x: -11, y: 46, width: 29, height: 9, rx: 3, fill: C.cream, stroke: C.black, "stroke-width": outline }, parent); // cuff
  el("path", { d: "M-9,30 Q-3,34 -4,43", fill: "none", stroke: C.black, "stroke-width": 1, "stroke-linecap": "round", opacity: 0.5 }, parent); // palm crease
}

/** Zigzag spring path between two points (horizontal or vertical). */
function springPath(xa, ya, xb, yb, { coils = 6, amp = 11, lead = 14 } = {}) {
  const L = Math.hypot(xb - xa, yb - ya);
  const ux = (xb - xa) / L, uy = (yb - ya) / L;
  const nx = -uy, ny = ux;
  const body = Math.max(4, L - 2 * lead);
  const pts = [[xa, ya], [xa + ux * lead, ya + uy * lead]];
  const nSeg = coils * 2;
  for (let i = 1; i < nSeg; i++) {
    const s = lead + (body * i) / nSeg;
    const side = i % 2 ? 1 : -1;
    pts.push([xa + ux * s + nx * amp * side, ya + uy * s + ny * amp * side]);
  }
  pts.push([xa + ux * (lead + body), ya + uy * (lead + body)], [xb, yb]);
  return pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
}

/**
 * Animated spring-mass-damper cart, as on the Unit 3 slides.
 * Returns an <svg> with .update({ x, u }) where x is the displacement (m)
 * and u the input force (N). pxPerMeter sets the drawing scale.
 */
export function smdSchematic({ width = 640, height = 196, pxPerMeter = 60, uMax = 1, showForce = true } = {}) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img", class: "me-panel" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = "Spring-mass-damper cart: a spring and a damper connect a wall to a cart of mass m on wheels";
  const head = arrowMarker(svg, nextId("arr"));
  const ground = height - 36, wallX = 60, cartW = 110, cartH = 72, wheelR = 12;
  const restLeft = 300, cartTop = ground - 2 * wheelR - cartH;
  const ySpring = cartTop + 20, yDamp = cartTop + cartH - 16;
  const cylBack = 150, cylOpen = 300, cylHalf = 13, rodLen = 70;

  hatch(svg, wallX, cartTop - 30, wallX, ground, "left");
  hatch(svg, wallX - 10, ground, width - 40, ground, "below");

  // Dashed outline of the cart at x = 0 (the reference position).
  el("rect", { x: restLeft, y: cartTop, width: cartW, height: cartH, fill: "none", stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);

  const spring = el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, svg);
  // Damper: cylinder fixed to the wall, piston and rod fixed to the cart.
  el("line", { x1: wallX, y1: yDamp, x2: cylBack, y2: yDamp, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("path", { d: `M${cylOpen},${yDamp - cylHalf} H${cylBack} V${yDamp + cylHalf} H${cylOpen}`, fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  const piston = el("line", { stroke: C.black, "stroke-width": 3 }, svg);
  const rod = el("line", { stroke: C.black, "stroke-width": LINE.schematic }, svg);

  const cart = el("g", {}, svg);
  el("rect", { x: 0, y: cartTop, width: cartW, height: cartH, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, cart);
  el("circle", { cx: 26, cy: ground - wheelR, r: wheelR, fill: C.gold, stroke: C.black, "stroke-width": LINE.schematic }, cart);
  el("circle", { cx: cartW - 26, cy: ground - wheelR, r: wheelR, fill: C.gold, stroke: C.black, "stroke-width": LINE.schematic }, cart);
  mathText(cart, cartW / 2, cartTop + cartH / 2 + 2, "m", { size: 28 });
  // Position marker carried by the cart: vertical line, then arrow labeled x.
  el("line", { x1: 0, y1: cartTop, x2: 0, y2: cartTop - 38, stroke: C.black, "stroke-width": 1.75 }, cart);
  el("line", { x1: 0, y1: cartTop - 30, x2: 44, y2: cartTop - 30, stroke: C.black, "stroke-width": 1.75, "marker-end": head }, cart);
  mathText(cart, 54, cartTop - 30, "x", { size: 22, anchor: "start" });
  const force = el("line", { y1: cartTop + cartH / 2, y2: cartTop + cartH / 2, stroke: C.black, "stroke-width": 2, "marker-end": head }, cart);
  const forceLabel = mathText(cart, 0, cartTop + cartH / 2 - 16, "u", { size: 22 });

  mathText(svg, (wallX + restLeft) / 2 - 20, ySpring - 26, "k", { size: 22 });
  mathText(svg, (wallX + cylBack) / 2, yDamp + 28, "b", { size: 22 });
  sansText(svg, restLeft + cartW / 2, ground + 22, "dashed: cart at x = 0", { anchor: "middle", size: 11, color: C.gray });

  svg.update = ({ x = 0, u = 0 } = {}) => {
    const left = restLeft + x * pxPerMeter;
    cart.setAttribute("transform", `translate(${left},0)`);
    spring.setAttribute("d", springPath(wallX, ySpring, left, ySpring, { coils: 7, amp: 11, lead: 16 }));
    const px = Math.max(cylBack + 6, Math.min(cylOpen + 30, left - rodLen));
    piston.setAttribute("x1", px); piston.setAttribute("x2", px);
    piston.setAttribute("y1", yDamp - cylHalf + 4); piston.setAttribute("y2", yDamp + cylHalf - 4);
    rod.setAttribute("x1", px); rod.setAttribute("x2", left);
    rod.setAttribute("y1", yDamp); rod.setAttribute("y2", yDamp);
    const len = showForce && uMax > 0 ? (Math.abs(u) / uMax) * 60 : 0;
    const visible = len > 2;
    force.setAttribute("visibility", visible ? "visible" : "hidden");
    forceLabel.setAttribute("visibility", visible ? "visible" : "hidden");
    if (u >= 0) {
      force.setAttribute("x1", cartW); force.setAttribute("x2", cartW + 14 + len);
      forceLabel.setAttribute("x", cartW + 14 + len / 2);
    } else {
      force.setAttribute("x1", cartW + 14 + len); force.setAttribute("x2", cartW);
      forceLabel.setAttribute("x", cartW + 14 + len / 2);
    }
  };
  svg.update({ x: 0, u: 0 });
  return svg;
}

/** Free body diagram of the cart: spring and damper forces left, input right. */
export function smdFBD({ width = 420, height = 170 } = {}) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img", class: "me-panel" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = "Free body diagram of the cart: spring force kx and damper force b x-dot point left, input u points right";
  const head = arrowMarker(svg, nextId("fbd"));
  const bx = 160, by = 40, bw = 100, bh = 90;
  el("rect", { x: bx, y: by, width: bw, height: bh, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  mathText(svg, bx + bw / 2, by + bh / 2, "m", { size: 28 });
  el("line", { x1: bx, y1: by + 25, x2: bx - 70, y2: by + 25, stroke: C.black, "stroke-width": 2, "marker-end": head }, svg);
  mathText(svg, bx - 80, by + 25, "kx", { size: 22, anchor: "end" });
  el("line", { x1: bx, y1: by + bh - 25, x2: bx - 70, y2: by + bh - 25, stroke: C.black, "stroke-width": 2, "marker-end": head }, svg);
  mathText(svg, bx - 80, by + bh - 25, "bẋ", { size: 22, anchor: "end" });
  el("line", { x1: bx + bw, y1: by + bh / 2, x2: bx + bw + 70, y2: by + bh / 2, stroke: C.black, "stroke-width": 2, "marker-end": head }, svg);
  mathText(svg, bx + bw + 80, by + bh / 2, "u", { size: 22, anchor: "start" });
  el("line", { x1: bx + bw / 2, y1: by - 6, x2: bx + bw / 2 + 50, y2: by - 6, stroke: C.navy, "stroke-width": 1.5, "marker-end": head }, svg);
  sansText(svg, bx + bw / 2 + 56, by - 6, "+x", { size: 12, color: C.navy });
  sansText(svg, bx + bw / 2, height - 12, "weight and normal force cancel and are omitted", { anchor: "middle", size: 11, color: C.gray });
  return svg;
}

/**
 * Hanging mass on a spring, drawn twice: the unloaded spring at its neutral
 * length, and the loaded spring with the mass. Shows the static stretch
 * delta = m g / k and both coordinates (y from neutral length, x from
 * equilibrium). Returns an <svg> with .update({ y }) for animation.
 */
export function hangingSchematic({ m, k, g = 9.81, pxPerMeter = 400, width = 640, height = 330 } = {}) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img", class: "me-panel" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = "Hanging spring-mass system with the neutral-length line, the static equilibrium line, and coordinates y and x";
  const head = arrowMarker(svg, nextId("hang"));
  const ceil = 30, ell = 90, box = 46, delta = (m * g) / k;
  const yNeutral = ceil + ell, yEq = yNeutral + delta * pxPerMeter;
  const cxA = 120, cxB = 290;

  hatch(svg, cxA - 50, ceil, cxA + 50, ceil, "above");
  hatch(svg, cxB - 50, ceil, cxB + 50, ceil, "above");
  // Unloaded spring at its neutral length, with a dashed box where the mass would hang.
  el("path", { d: springPath(cxA, ceil, cxA, yNeutral, { coils: 5, amp: 10, lead: 12 }), fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("rect", { x: cxA - box / 2 - 4, y: yNeutral, width: box + 8, height: box * 0.7, fill: "none", stroke: C.gray, "stroke-dasharray": "5,4", "stroke-width": 1.25 }, svg);
  sansText(svg, cxA, ceil - 19, "unloaded", { anchor: "middle", size: 15, color: C.gray });
  sansText(svg, cxB, ceil - 19, "with mass", { anchor: "middle", size: 12, color: C.gray });

  // Reference lines.
  el("line", { x1: cxA - 40, x2: width - 196, y1: yNeutral, y2: yNeutral, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "6,4" }, svg);
  el("line", { x1: cxB - 54, x2: width - 196, y1: yEq, y2: yEq, stroke: C.gold_dark, "stroke-width": 1.5 }, svg);
  sansText(svg, width - 188, yNeutral, "neutral length (y = 0)", { size: 12, color: C.gray });
  sansText(svg, width - 188, yEq, "static equilibrium (x = 0)", { size: 12, color: C.gold_dark });

  // Static stretch delta.
  if (delta * pxPerMeter > 14) {
    el("line", { x1: cxB + 75, x2: cxB + 75, y1: yNeutral + 1, y2: yEq - 1, stroke: C.black, "stroke-width": 1.25, "marker-end": head, "marker-start": head }, svg);
  }
  mathText(svg, cxB + 86, (yNeutral + yEq) / 2, "δ", { size: 20, anchor: "start" });

  const spring = el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  const mass = el("g", {}, svg);
  el("rect", { x: cxB - box / 2, y: 0, width: box, height: box * 0.7, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, mass);
  mathText(mass, cxB, box * 0.35, "m", { size: 24 });

  // Coordinate arrows: y from the neutral line, x from the equilibrium line.
  const yArrow = el("line", { x1: cxB - 88, x2: cxB - 88, y1: yNeutral, stroke: C.blue, "stroke-width": 2, "marker-end": arrowMarker(svg, nextId("hangY"), C.blue) }, svg);
  const yLab = mathText(svg, cxB - 97, 0, "y", { size: 20, anchor: "end", color: C.blue });
  const xArrow = el("line", { x1: cxB - 46, x2: cxB - 46, y1: yEq, stroke: C.orange, "stroke-width": 2, "marker-end": arrowMarker(svg, nextId("hangX"), C.orange) }, svg);
  const xLab = mathText(svg, cxB - 57, 0, "x", { size: 20, anchor: "end", color: C.orange });

  svg.update = ({ y = delta } = {}) => {
    const yy = yNeutral + y * pxPerMeter;
    spring.setAttribute("d", springPath(cxB, ceil, cxB, yy, { coils: 5, amp: 10, lead: 12 }));
    mass.setAttribute("transform", `translate(0,${yy})`);
    const showY = Math.abs(yy - yNeutral) > 10, showX = Math.abs(yy - yEq) > 10;
    yArrow.setAttribute("y2", yy - 2); yArrow.setAttribute("visibility", showY ? "visible" : "hidden");
    yLab.setAttribute("y", (yNeutral + yy) / 2); yLab.setAttribute("visibility", showY ? "visible" : "hidden");
    xArrow.setAttribute("y2", yy - 2); xArrow.setAttribute("visibility", showX ? "visible" : "hidden");
    xLab.setAttribute("y", (yEq + yy) / 2); xLab.setAttribute("visibility", showX ? "visible" : "hidden");
  };
  svg.update({ y: delta });
  svg.delta = delta;
  return svg;
}

/**
 * Lever on a pin, as on the Unit 3 slides: a spring from the ground to the
 * lever a distance a left of the pin, and a mass hanging from a rod a distance
 * b right of the pin. theta (rad) is positive when the mass end moves down.
 * Returns an <svg> with .update({ theta }).
 */
export function leverSchematic({ a, b, pxPerMeter = 480, width = 640, height = 310 } = {}) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img", class: "me-panel" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = "Lever on a pin with a spring on the left end and a hanging mass on the right end";
  const head = arrowMarker(svg, nextId("lev"));
  const px = 300, py = 120, ground = height - 30, barH = 12;
  const aPx = a * pxPerMeter, bPx = b * pxPerMeter;

  hatch(svg, px - aPx - 50, ground, px + 34, ground, "below");
  el("path", { d: `M${px},${py} L${px - 24},${ground} L${px + 24},${ground} Z`, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, svg);

  // Reference line at theta = 0 and static dimension lines for a and b.
  el("line", { x1: px - aPx - 20, x2: px + bPx + 60, y1: py, y2: py, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
  sansText(svg, px + bPx + 64, py, "θ = 0", { size: 11, color: C.gray });
  const dimY = 34;
  el("line", { x1: px - aPx, x2: px - 2, y1: dimY, y2: dimY, stroke: C.black, "stroke-width": 1.25, "marker-start": head, "marker-end": head }, svg);
  el("line", { x1: px + 2, x2: px + bPx, y1: dimY, y2: dimY, stroke: C.black, "stroke-width": 1.25, "marker-start": head, "marker-end": head }, svg);
  mathText(svg, px - aPx / 2, dimY - 14, "a", { size: 20 });
  mathText(svg, px + bPx / 2, dimY - 14, "b", { size: 20 });

  const spring = el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, svg);
  mathText(svg, px - aPx - 34, (py + ground) / 2, "k", { size: 22 });
  const rod = el("line", { stroke: C.black, "stroke-width": LINE.schematic }, svg);
  const mass = el("g", {}, svg);
  el("rect", { x: -30, y: 0, width: 60, height: 42, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, mass);
  mathText(mass, 0, 22, "m", { size: 24 });

  const bar = el("g", {}, svg);
  el("rect", { x: px - aPx - 10, y: py - barH / 2, width: aPx + bPx + 20, height: barH, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, bar);
  el("circle", { cx: px, cy: py, r: 4.5, fill: C.white, stroke: C.black, "stroke-width": 1.75 }, svg);
  const thetaLabel = mathText(svg, 0, 0, "θ", { size: 20, anchor: "start", color: C.blue });

  svg.update = ({ theta = 0 } = {}) => {
    const c = Math.cos(theta), s = Math.sin(theta);
    bar.setAttribute("transform", `rotate(${(theta * 180) / Math.PI} ${px} ${py})`);
    const lx = px - aPx * c, ly = py - aPx * s + barH / 2;
    spring.setAttribute("d", springPath(px - aPx, ground, lx, ly, { coils: 6, amp: 10, lead: 12 }));
    const rx = px + bPx * c, ry = py + bPx * s;
    rod.setAttribute("x1", rx); rod.setAttribute("y1", ry);
    rod.setAttribute("x2", rx); rod.setAttribute("y2", ry + 34);
    mass.setAttribute("transform", `translate(${rx},${ry + 34})`);
    thetaLabel.setAttribute("x", px + bPx + 14);
    thetaLabel.setAttribute("y", py + (bPx * s) / 2 + (theta >= 0 ? 4 : -4));
  };
  svg.update({ theta: 0 });
  return svg;
}

/**
 * Two pendulums side by side, for comparing a nonlinear model (left, blue)
 * with its linearization (right, orange). Angles in rad from the downward
 * vertical, positive counterclockwise. Returns an <svg> with
 * .update({ left, right }).
 */
export function pendulumPair({ width = 640, height = 300, rodPx = 110,
  labels = ["nonlinear model", "linear model"], colors = [C.blue, C.orange] } = {}) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img", class: "me-panel" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = "Two pendulums released from the same angle, one following the nonlinear model and one the linear model";
  const py = 140, centers = [width * 0.27, width * 0.73];
  const parts = centers.map((cx, i) => {
    hatch(svg, cx - 34, py - 8, cx + 34, py - 8, "above");
    el("line", { x1: cx, x2: cx, y1: py - 8, y2: py, stroke: C.black, "stroke-width": LINE.schematic }, svg);
    el("line", { x1: cx, x2: cx, y1: py, y2: py + rodPx + 24, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
    const arc = el("path", { fill: "none", stroke: C.navy, "stroke-width": 1.25 }, svg);
    const thLabel = mathText(svg, 0, 0, "θ", { size: 18, color: C.navy });
    const rod = el("line", { x1: cx, y1: py, stroke: C.black, "stroke-width": LINE.schematic }, svg);
    const bob = el("circle", { r: 15, fill: C.gold_light, stroke: colors[i], "stroke-width": 3.5 }, svg);
    el("circle", { cx, cy: py, r: 4, fill: C.white, stroke: C.black, "stroke-width": 1.75 }, svg);
    el("line", { x1: cx - 94, x2: cx - 72, y1: height - 16, y2: height - 16, stroke: colors[i], "stroke-width": LINE.curve }, svg);
    sansText(svg, cx - 66, height - 16, labels[i], { size: 13, color: C.navy });
    return { cx, rod, bob, arc, thLabel };
  });

  svg.update = ({ left = 0, right = 0 } = {}) => {
    [left, right].forEach((th, i) => {
      const { cx, rod, bob, arc, thLabel } = parts[i];
      const x = cx + rodPx * Math.sin(th), y = py + rodPx * Math.cos(th);
      rod.setAttribute("x2", x); rod.setAttribute("y2", y);
      bob.setAttribute("cx", x); bob.setAttribute("cy", y);
      // Angle arc from the downward vertical to the rod.
      const r = 40, show = Math.abs(th) > 0.45;
      const ax = cx + r * Math.sin(th), ay = py + r * Math.cos(th);
      arc.setAttribute("d", `M${cx},${py + r} A${r},${r} 0 ${Math.abs(th) > Math.PI ? 1 : 0} ${th > 0 ? 0 : 1} ${ax},${ay}`);
      thLabel.setAttribute("x", cx + (r + 13) * Math.sin(th / 2));
      thLabel.setAttribute("y", py + (r + 13) * Math.cos(th / 2));
      arc.setAttribute("visibility", show ? "visible" : "hidden");
      thLabel.setAttribute("visibility", show ? "visible" : "hidden");
    });
  };
  svg.update({});
  return svg;
}

/**
 * Horizontal stacked bar showing how energy is split at one instant:
 * kinetic T, potential V, and dissipated D. Their sum equals E0 + W.
 * eMax (J) sets the bar's full length. Returns a <div> with .update({ T, V, D }).
 */
export function energyBar({ width = 640, height = 64, eMax = 1 } = {}) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = "Stacked bar of kinetic, potential, and dissipated energy at the current time";
  const x0 = 92, barW = width - x0 - 120, y = 26, h = 22, gap = 2;
  sansText(svg, x0 - 10, y + h / 2, "energy now", { size: 12, anchor: "end", color: C.navy });
  el("rect", { x: x0, y, width: barW, height: h, fill: C.gold_pale }, svg);
  const segs = [["T", C.blue], ["V", C.orange], ["D", C.purple]].map(([name, color]) => ({
    name,
    rect: el("rect", { y, height: h, fill: color }, svg),
    label: sansText(svg, 0, y - 9, name, { size: 12, anchor: "middle", color: C.navy }),
  }));
  const total = sansText(svg, 0, y + h / 2, "", { size: 12, color: C.navy });
  const scale = barW / Math.max(eMax, 1e-12);

  svg.update = ({ T = 0, V = 0, D = 0 } = {}) => {
    let x = x0;
    [T, V, D].forEach((e, i) => {
      const w = Math.max(0, e) * scale;
      const { rect, label } = segs[i];
      rect.setAttribute("x", x);
      rect.setAttribute("width", Math.max(0, w - gap));
      label.setAttribute("x", x + w / 2);
      label.setAttribute("visibility", w > 16 ? "visible" : "hidden");
      x += w;
    });
    total.setAttribute("x", Math.min(x, x0 + barW) + 8);
    total.textContent = `E₀ + W = ${fmt(T + V + D)} J`;
  };
  svg.update({});
  return svg;
}

/**
 * Pendulum released from rest at theta0 (rad): the nonlinear model
 * theta'' + (g/L) sin(theta) = 0 by RK4, and its linearization
 * theta'' + (g/L) theta = 0 in closed form.
 */
export function simulatePendulum({ theta0, L = 1, g = 9.81, tEnd = 10, dt = 0.002 }) {
  const n = Math.round(tEnd / dt) + 1, wn2 = g / L, wn = Math.sqrt(wn2);
  const t = new Float64Array(n), nonlinear = new Float64Array(n), linear = new Float64Array(n);
  let th = theta0, om = 0;
  const acc = (x) => -wn2 * Math.sin(x);
  for (let i = 0; i < n; i++) {
    t[i] = i * dt;
    nonlinear[i] = th;
    linear[i] = theta0 * Math.cos(wn * t[i]);
    const k1t = om, k1o = acc(th);
    const k2t = om + 0.5 * dt * k1o, k2o = acc(th + 0.5 * dt * k1t);
    const k3t = om + 0.5 * dt * k2o, k3o = acc(th + 0.5 * dt * k2t);
    const k4t = om + dt * k3o, k4o = acc(th + dt * k3t);
    th += (dt / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
    om += (dt / 6) * (k1o + 2 * k2o + 2 * k3o + k4o);
  }
  return { t, nonlinear, linear, wn };
}

/** Period of the nonlinear pendulum released from rest at theta0 (rad). */
export function pendulumPeriod({ theta0, L = 1, g = 9.81 }) {
  // T = 4 sqrt(L/g) K(k) with k = sin(theta0/2); K from the arithmetic-geometric mean.
  let x = 1, y = Math.sqrt(1 - Math.sin(theta0 / 2) ** 2);
  for (let i = 0; i < 30 && Math.abs(x - y) > 1e-15; i++) [x, y] = [(x + y) / 2, Math.sqrt(x * y)];
  return (2 * Math.PI * Math.sqrt(L / g)) / x;
}

// ---------------------------------------------------------------------------
// General tools used by the chapter modules (assets/js/chNN.js)
// ---------------------------------------------------------------------------

export { el, mathText, sansText, arrowMarker, nextId, hatch, pipe, breakEdge, cartoonHand, springPath, niceTicks, nearestIndex };

/**
 * Integrate x' = f(t, x) with fourth-order Runge-Kutta, where x is an array.
 * Returns { t, X } with X[i] the samples of state i.
 */
export function simulateODE(f, x0, { tEnd = 10, dt = 0.005 } = {}) {
  const n = Math.max(2, Math.ceil(tEnd / dt) + 1), m = x0.length;
  const t = new Float64Array(n), X = Array.from({ length: m }, () => new Float64Array(n));
  let x = x0.slice();
  const add = (a, b, h) => a.map((v, i) => v + h * b[i]);
  for (let i = 0; i < n; i++) {
    t[i] = i * dt;
    for (let j = 0; j < m; j++) X[j][i] = x[j];
    if (i === n - 1) break;
    const k1 = f(t[i], x), k2 = f(t[i] + dt / 2, add(x, k1, dt / 2));
    const k3 = f(t[i] + dt / 2, add(x, k2, dt / 2)), k4 = f(t[i] + dt, add(x, k3, dt));
    x = x.map((v, j) => v + (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
  }
  return { t, X };
}

/**
 * Square axes for the complex plane or the s-plane: a light grid with ticks,
 * and arrowed axes through the origin labeled at their ends.
 * Returns { wrap, svg, layer, sx, sy } so a demo can draw into layer.
 */
export function planeAxes({ width = 380, height = 380, xDomain = [-5, 5], yDomain = [-5, 5],
  xlabel = "Re", ylabel = "Im", title = "Complex plane" } = {}) {
  const wrap = document.createElement("div");
  wrap.style.maxWidth = `${width}px`;
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  wrap.appendChild(svg);
  el("title", {}, svg).textContent = title;
  const m = { top: 24, right: 58, bottom: 32, left: 46 };
  const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
  const [x0, x1] = xDomain, [y0, y1] = yDomain;
  const sx = (v) => m.left + ((v - x0) / (x1 - x0)) * iw;
  const sy = (v) => m.top + (1 - (v - y0) / (y1 - y0)) * ih;
  // Short tick text (-1.2e4 rather than -1.20e+4), and on a crowded axis label only every
  // k-th tick, counted from zero, so that neighboring labels do not overlap.
  const tickText = (v) => {
    const a = Math.abs(v);
    return a >= 1e4 || a < 1e-3 ? v.toExponential(1).replace("e+", "e").replace(".0e", "e") : fmt(v);
  };
  const every = (ticks, gapPx, sizePx) => {
    if (ticks.length < 2) return 1;
    const need = Math.max(...ticks.map((v) => tickText(v).length)) * sizePx;
    return Math.max(1, Math.ceil(need / gapPx));
  };
  const xt = niceTicks(x0, x1, 6), yt = niceTicks(y0, y1, 6);
  const xStep = xt.length > 1 ? every(xt, Math.abs(sx(xt[1]) - sx(xt[0])), 6.6) : 1;
  const xSpace = xt.length > 1 ? xt[1] - xt[0] : 1;
  for (const v of xt) {
    el("line", { x1: sx(v), x2: sx(v), y1: m.top, y2: m.top + ih, stroke: C.gray_light, "stroke-width": 1 }, svg);
    if (v !== 0 && Math.round(v / xSpace) % xStep === 0) sansText(svg, sx(v), m.top + ih + 16, tickText(v), { anchor: "middle", size: 11, color: C.gray });
  }
  for (const v of yt) {
    el("line", { x1: m.left, x2: m.left + iw, y1: sy(v), y2: sy(v), stroke: C.gray_light, "stroke-width": 1 }, svg);
    if (v !== 0) sansText(svg, m.left - 6, sy(v), tickText(v), { anchor: "end", size: 11, color: C.gray });
  }
  const head = arrowMarker(svg, nextId("pl"));
  const ox = sx(Math.max(x0, Math.min(x1, 0))), oy = sy(Math.max(y0, Math.min(y1, 0)));
  el("line", { x1: m.left, x2: m.left + iw + 14, y1: oy, y2: oy, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, svg);
  el("line", { x1: ox, x2: ox, y1: m.top + ih, y2: m.top - 12, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, svg);
  sansText(svg, m.left + iw + 18, oy, xlabel, { size: 13 });
  sansText(svg, ox + 6, m.top - 12, ylabel, { size: 13 });
  const layer = el("g", {}, svg);
  return { wrap, svg, layer, sx, sy, head };
}

/**
 * Scrolling plot of a signal over the last `window` seconds, for demos that
 * run live. Returns a <div> with .push(t, y) and .reset().
 */
export function stripChart({ width = 640, height = 170, window: win = 10, yDomain = [-1, 1],
  ylabel = "", color = C.blue, name = "signal" } = {}) {
  const wrap = document.createElement("div");
  wrap.style.maxWidth = `${width}px`;
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  wrap.appendChild(svg);
  el("title", {}, svg).textContent = `Live plot of ${name} over the last ${win} seconds`;
  const m = { top: 10, right: 16, bottom: 38, left: 62 };
  const iw = width - m.left - m.right, ih = height - m.top - m.bottom;
  const [y0, y1] = yDomain;
  const sy = (v) => m.top + (1 - (Math.max(y0, Math.min(y1, v)) - y0) / (y1 - y0)) * ih;
  for (const v of niceTicks(y0, y1, 4)) {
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
  const path = el("path", { fill: "none", stroke: color, "stroke-width": LINE.curve, "stroke-linejoin": "round" }, plotG);
  const dot = el("circle", { r: 4.5, fill: color, stroke: C.white, "stroke-width": 2 }, svg);
  let ts = [], ys = [];
  const draw = () => {
    if (!ts.length) { path.setAttribute("d", ""); return; }
    const tEnd = Math.max(win, ts[ts.length - 1]), tStart = tEnd - win;
    const sx = (v) => m.left + ((v - tStart) / win) * iw;
    path.setAttribute("d", ts.map((tv, i) => `${i ? "L" : "M"}${sx(tv).toFixed(1)},${sy(ys[i]).toFixed(1)}`).join(""));
    dot.setAttribute("cx", sx(ts[ts.length - 1])); dot.setAttribute("cy", sy(ys[ys.length - 1]));
    ticks.replaceChildren();
    for (let v = Math.ceil(tStart); v <= tEnd; v += win > 12 ? 5 : 2) {
      el("line", { x1: sx(v), x2: sx(v), y1: m.top + ih, y2: m.top + ih + 5, stroke: C.navy }, ticks);
      sansText(ticks, sx(v), m.top + ih + 17, fmt(v), { anchor: "middle", color: C.gray, size: 12 });
    }
  };
  wrap.push = (t, y) => {
    ts.push(t); ys.push(y);
    while (ts.length > 2 && ts[0] < t - win - 0.5) { ts.shift(); ys.shift(); }
    draw();
  };
  wrap.reset = () => { ts = []; ys = []; draw(); };
  return wrap;
}

/**
 * Time that advances in real time from 0 to tEnd and then holds, for driving
 * animations from an Observable generator cell:
 *   tnow = me.clock(tEnd, speed)
 */
export async function* clock(tEnd, speed = 1) {
  const start = performance.now();
  while (true) {
    const t = ((performance.now() - start) / 1000) * speed;
    if (t >= tEnd) { yield tEnd; return; }
    yield t;
    await new Promise((r) => requestAnimationFrame(r));
  }
}

/** Value of a sampled signal at time tq (nearest sample). */
export function at(t, y, tq) {
  return y[nearestIndex(t, tq)];
}
