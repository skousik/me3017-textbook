// Chapter 9 (Linearization): plots, drawings, and simulations for the demos.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, el, mathText, sansText, arrowMarker, nextId, niceTicks, fmt, simulateODE } from "./me3017.js";

const SANS_FONT = '"Roboto", "Helvetica Neue", Arial, sans-serif';

// ---------------------------------------------------------------------------
// Generic pieces
// ---------------------------------------------------------------------------

/** A row of legend swatches above a plot: items = [{ name, color, dash, dot }]. */
export function legendRow(items) {
  const row = document.createElement("div");
  row.style.cssText = `display:flex;gap:16px;flex-wrap:wrap;font:13px ${SANS_FONT};color:${C.navy};margin:2px 0 4px`;
  for (const s of items) {
    const item = document.createElement("span");
    item.style.cssText = "display:inline-flex;align-items:center;gap:6px";
    const sw = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    sw.setAttribute("width", 22); sw.setAttribute("height", 12);
    if (s.fill) el("rect", { x: 1, y: 1, width: 20, height: 10, fill: s.color, "fill-opacity": 0.25, stroke: "none" }, sw);
    else if (s.dot) el("circle", { cx: 11, cy: 6, r: 4, fill: s.color }, sw);
    else el("line", { x1: 1, y1: 6, x2: 21, y2: 6, stroke: s.color, "stroke-width": 2.5, "stroke-dasharray": s.dash || null, "stroke-linecap": "round" }, sw);
    item.appendChild(sw);
    item.appendChild(document.createTextNode(s.name));
    row.appendChild(item);
  }
  return row;
}

/**
 * Data-register x-y axes (ticks, light grid, units), matching timePlot.
 * Returns a <div> wrap with .svg, .sx, .sy, .plot (a layer clipped to the
 * axes), .top (an unclipped layer), and .toData(px, py). Set wrap.onpick to
 * receive [x, y] when the reader clicks inside the axes.
 */
export function xyAxes({ width = 420, height = 300, xDomain = [0, 1], yDomain = [0, 1], xlabel = "x", ylabel = "y",
  title = "Plot", legend = null, margin = { top: 12, right: 16, bottom: 44, left: 74 } } = {}) {
  const wrap = document.createElement("div");
  wrap.style.maxWidth = `${width}px`;
  wrap.style.position = "relative";
  if (legend) wrap.appendChild(legendRow(legend));
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.overflow = "visible";
  wrap.appendChild(svg);
  el("title", {}, svg).textContent = title;
  const m = margin, iw = width - m.left - m.right, ih = height - m.top - m.bottom;
  const [x0, x1] = xDomain, [y0, y1] = yDomain;
  const sx = (v) => m.left + ((v - x0) / (x1 - x0)) * iw;
  const sy = (v) => m.top + (1 - (v - y0) / (y1 - y0)) * ih;
  for (const v of niceTicks(y0, y1, 5)) {
    el("line", { x1: m.left, x2: m.left + iw, y1: sy(v), y2: sy(v), stroke: C.gray_light, "stroke-width": v === 0 ? 1.5 : 1 }, svg);
    sansText(svg, m.left - 8, sy(v), fmt(v), { anchor: "end", color: C.gray, size: 12 });
  }
  for (const v of niceTicks(x0, x1, 6)) {
    el("line", { x1: sx(v), x2: sx(v), y1: m.top, y2: m.top + ih, stroke: C.gray_light, "stroke-width": v === 0 ? 1.5 : 1 }, svg);
    el("line", { x1: sx(v), x2: sx(v), y1: m.top + ih, y2: m.top + ih + 5, stroke: C.navy }, svg);
    sansText(svg, sx(v), m.top + ih + 17, fmt(v), { anchor: "middle", color: C.gray, size: 12 });
  }
  el("line", { x1: m.left, x2: m.left + iw, y1: m.top + ih, y2: m.top + ih, stroke: C.navy }, svg);
  el("line", { x1: m.left, x2: m.left, y1: m.top, y2: m.top + ih, stroke: C.navy }, svg);
  sansText(svg, m.left + iw / 2, height - 6, xlabel, { anchor: "middle", size: 13 });
  const yl = sansText(svg, 11, m.top + ih / 2, ylabel, { anchor: "middle", size: 13 });
  yl.setAttribute("transform", `rotate(-90 11 ${m.top + ih / 2})`);
  const clipId = nextId("clip9");
  const defs = svg.querySelector("defs") || el("defs", {}, svg);
  el("rect", { x: m.left, y: m.top, width: iw, height: ih }, el("clipPath", { id: clipId }, defs));
  const plot = el("g", { "clip-path": `url(#${clipId})` }, svg);
  const top = el("g", {}, svg);
  const toData = (px, py) => [x0 + ((px - m.left) / iw) * (x1 - x0), y0 + (1 - (py - m.top) / ih) * (y1 - y0)];
  svg.addEventListener("click", (e) => {
    if (!wrap.onpick) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(svg.getScreenCTM().inverse());
    const [x, y] = toData(q.x, q.y);
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) wrap.onpick([x, y]);
  });
  Object.assign(wrap, { svg, sx, sy, plot, top, toData, iw, ih, m, xDomain, yDomain });
  return wrap;
}

/** SVG path data through the points (xs[i], ys[i]) in data units. */
export function pathData(ax, xs, ys) {
  let d = "";
  for (let i = 0; i < xs.length; i++) {
    const px = ax.sx(xs[i]), py = ax.sy(ys[i]);
    if (!isFinite(px) || !isFinite(py)) continue;
    d += `${d ? "L" : "M"}${px.toFixed(1)},${Math.max(-2000, Math.min(2000, py)).toFixed(1)}`;
  }
  return d;
}

export const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

// ---------------------------------------------------------------------------
// Demo 9.1: the car with nonlinear drag and its linearization
// ---------------------------------------------------------------------------

/**
 * Simulate the slide's car: m x'' = f - c x'|x'| with the tracking force
 * f = -k1 (x' - vRef) - k2 (x - vRef t), next to the model whose drag is
 * linearized about the speed vLin. Returns times, speeds, and the position
 * relative to the target point vRef t.
 */
export function simulateCarPair({ m = 1, c = 1, k1 = 0.1, k2 = 10, vRef = 10, v0 = 11, vLin = 10, tEnd = 8, dt = 0.002 } = {}) {
  const force = (t, z) => -k1 * (z[1] - vRef) - k2 * (z[0] - vRef * t);
  const nl = simulateODE((t, z) => [z[1], (force(t, z) - c * z[1] * Math.abs(z[1])) / m], [0, v0], { tEnd, dt });
  const lin = simulateODE((t, z) => [z[1], (force(t, z) - (c * vLin * vLin + 2 * c * vLin * (z[1] - vLin))) / m], [0, v0], { tEnd, dt });
  const rel = (r) => Float64Array.from(r.t, (t, i) => r.X[0][i] - vRef * t);
  return { t: nl.t, vN: nl.X[1], vL: lin.X[1], eN: rel(nl), eL: rel(lin) };
}

function carShape(parent, stripe) {
  const car = el("g", {}, parent);
  el("path", { d: "M30,-8 L30,-22 L14,-22 L6,-36 L-16,-36 L-22,-22 L-30,-20 L-30,-8 Z", fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, car);
  el("line", { x1: -26, x2: 26, y1: -15, y2: -15, stroke: stripe, "stroke-width": 4, "stroke-linecap": "round" }, car);
  for (const x of [-17, 17]) el("circle", { cx: x, cy: -7, r: 7, fill: C.black }, car);
  return car;
}

/**
 * Two lanes seen from the side, drawn in a frame that moves with the target
 * point x = vRef t. The top car follows the nonlinear model and the bottom car
 * the linearized one. Returns an <svg> with .update({ t, eN, eL }) where eN
 * and eL are the positions relative to the target (m).
 */
export function carLanes({ width = 640, height = 210, eMin = -24, eMax = 6, vRef = 10 } = {}) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img", class: "me-panel" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = "Two cars chasing a target point that moves at 10 m/s. The top car follows the nonlinear drag model and the bottom car the linearized model.";
  const left = 150, right = width - 20;
  const ppm = (right - left) / (eMax - eMin);
  const X = (e) => left + (e - eMin) * ppm;
  const lanes = [{ y: 88, name: "nonlinear model", color: C.blue }, { y: 178, name: "linearized model", color: C.orange }];
  const dashes = [];
  for (const L of lanes) {
    el("rect", { x: left - 10, y: L.y, width: right - left + 10, height: 16, fill: C.gray_light }, svg);
    el("line", { x1: left - 10, x2: right, y1: L.y, y2: L.y, stroke: C.black, "stroke-width": LINE.schematic }, svg);
    const g = el("g", {}, svg);
    dashes.push(g);
    sansText(svg, 10, L.y - 22, L.name, { size: 13, color: L.color, weight: 700 });
  }
  const xt = X(0);
  el("line", { x1: xt, x2: xt, y1: 22, y2: height - 8, stroke: C.gold_dark, "stroke-width": 1.75, "stroke-dasharray": "6,5" }, svg);
  el("path", { d: `M${xt},22 L${xt + 22},29 L${xt},36 Z`, fill: C.gold_dark }, svg);
  sansText(svg, xt - 6, 14, "target x = 10t", { anchor: "end", size: 12, color: C.gold_dark });
  for (const e of [-20, -10, 0]) {
    el("line", { x1: X(e), x2: X(e), y1: height - 8, y2: height - 2, stroke: C.navy }, svg);
  }
  sansText(svg, X(-10), 14, "10 m behind", { anchor: "middle", size: 11, color: C.gray });
  el("line", { x1: X(-10), x2: X(-10), y1: 20, y2: height - 8, stroke: C.gray_light, "stroke-width": 1, "stroke-dasharray": "3,4" }, svg);
  const cars = lanes.map((L) => carShape(svg, L.color));
  const readouts = lanes.map((L) => sansText(svg, 10, L.y - 4, "", { size: 12, color: C.gray }));
  svg.update = ({ t = 0, eN = 0, eL = 0 } = {}) => {
    [eN, eL].forEach((e, i) => {
      const ec = Math.max(eMin + 1.5, Math.min(eMax - 1.5, e));
      cars[i].setAttribute("transform", `translate(${X(ec).toFixed(1)},${lanes[i].y})`);
      readouts[i].textContent = `x − 10t = ${fmt(e, 3).replace(/^-/, "−")} m`;
      // Road marks move backward at the target speed, since the frame moves with the target.
      const g = dashes[i];
      g.replaceChildren();
      const spacing = 5, shift = (vRef * t) % spacing;
      for (let e0 = eMin - spacing; e0 <= eMax + spacing; e0 += spacing) {
        const px = X(e0 - shift);
        if (px < left - 10 || px > right - 16) continue;
        el("line", { x1: px, x2: px + 16, y1: lanes[i].y + 8, y2: lanes[i].y + 8, stroke: C.road_line, "stroke-width": 3 }, g);
      }
    });
  };
  svg.update({});
  return svg;
}

// ---------------------------------------------------------------------------
// Demo 9.2: a function, its tangent line, and the error between them
// ---------------------------------------------------------------------------

export const univariateFunctions = {
  "sin θ (pendulum)": { f: Math.sin, df: Math.cos, domain: [-Math.PI, Math.PI], y: [-1.6, 1.6], v: "θ", start: 0, step: 0.01, unit: "rad" },
  "v² (drag)": { f: (v) => v * v, df: (v) => 2 * v, domain: [0, 20], y: [-150, 400], v: "v", start: 10, step: 0.1, unit: "m/s" },
  "√h (tank outflow)": { f: (h) => Math.sqrt(Math.max(h, 0)), df: (h) => 0.5 / Math.sqrt(Math.max(h, 1e-6)), domain: [0, 4], y: [-0.5, 2.5], v: "h", start: 1, step: 0.01, unit: "m" },
  "eᵗ (exponential)": { f: Math.exp, df: Math.exp, domain: [-2, 2], y: [-2, 7.5], v: "t", start: 0, step: 0.01, unit: "" },
};

/**
 * The interval around t0 on which the tangent line stays within a relative
 * error tol of f: |f(t) - L(t)| <= tol |f(t)|. Returns [a, b].
 */
export function toleranceInterval(F, t0, tol) {
  const [lo, hi] = F.domain;
  const L = (t) => F.f(t0) + F.df(t0) * (t - t0);
  const ok = (t) => Math.abs(F.f(t) - L(t)) <= tol * Math.abs(F.f(t)) + 1e-12;
  const h = (hi - lo) / 4000;
  let a = t0, b = t0;
  while (a - h >= lo && ok(a - h)) a -= h;
  while (b + h <= hi && ok(b + h)) b += h;
  return [a, b];
}

/**
 * Plot of f, its tangent line at t0, the gap between them, and the interval
 * where the relative error stays below tol. Returns the axes wrap with
 * .update({ F, t0, tol }).
 */
export function tangentPlot({ width = 640, height = 320, showTol = true, ylabel = null } = {}) {
  let ax = null;
  const holder = document.createElement("div");
  holder.update = ({ F, t0, tol }) => {
    const key = F.domain.join() + F.y.join() + F.v;
    if (!ax || ax.key !== key) {
      holder.replaceChildren();
      ax = xyAxes({ width, height, xDomain: F.domain, yDomain: F.y, xlabel: F.unit ? `${F.v} (${F.unit})` : F.v, ylabel: ylabel || `f(${F.v})`,
        title: "A function, its tangent line at the operating point, and the error between them",
        legend: [{ name: "function f", color: C.blue }, { name: "tangent line (linearization)", color: C.orange, dash: "8,5" }, { name: "error f − tangent", color: C.orange, fill: true }]
          .concat(showTol ? [{ name: "relative error below tolerance", color: C.gold, fill: true }] : []) });
      ax.key = key;
      ax.layer = el("g", {}, ax.plot);
      ax.svg.style.cursor = "crosshair";
      ax.onpick = ([x]) => holder.onpick && holder.onpick(x);
      holder.appendChild(ax);
    }
    const g = ax.layer;
    g.replaceChildren();
    const ts = linspace(F.domain[0], F.domain[1], 400);
    const fs = ts.map(F.f);
    const L = (t) => F.f(t0) + F.df(t0) * (t - t0);
    const Ls = ts.map(L);
    // Shade the gap between f and its tangent line.
    const d = pathData(ax, ts, fs) + pathData(ax, ts.slice().reverse(), Ls.slice().reverse()).replace(/^M/, "L") + "Z";
    el("path", { d, fill: C.orange, "fill-opacity": 0.16, stroke: "none" }, g);
    const yb = ax.sy(F.y[0]);
    let [a, b] = [t0, t0];
    if (showTol) {
      [a, b] = toleranceInterval(F, t0, tol);
      el("rect", { x: ax.sx(a), y: ax.m.top, width: Math.max(1, ax.sx(b) - ax.sx(a)), height: yb - ax.m.top, fill: C.gold, "fill-opacity": 0.22 }, g);
      el("line", { x1: ax.sx(a), x2: ax.sx(b), y1: yb - 3, y2: yb - 3, stroke: C.gold_dark, "stroke-width": 5 }, g);
    }
    el("path", { d: pathData(ax, ts, Ls), fill: "none", stroke: C.orange, "stroke-width": LINE.curve, "stroke-dasharray": "8,5" }, g);
    el("path", { d: pathData(ax, ts, fs), fill: "none", stroke: C.blue, "stroke-width": LINE.curve }, g);
    el("line", { x1: ax.sx(t0), x2: ax.sx(t0), y1: ax.sy(F.f(t0)), y2: yb, stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "3,3" }, g);
    el("circle", { cx: ax.sx(t0), cy: ax.sy(F.f(t0)), r: 6, fill: C.orange, stroke: C.white, "stroke-width": 2 }, g);
    return [a, b];
  };
  return holder;
}

// ---------------------------------------------------------------------------
// Demo 9.3: a surface and its tangent plane, in a rotatable 3D view
// ---------------------------------------------------------------------------

export const bivariateFunctions = {
  "x² + y² + 3": {
    f: (x, y) => x * x + y * y + 3, fx: (x) => 2 * x, fy: (x, y) => 2 * y, domain: [-4, 4],
    tex: "x² + y² + 3",
  },
  "2 sin x cos y": {
    f: (x, y) => 2 * Math.sin(x) * Math.cos(y), fx: (x, y) => 2 * Math.cos(x) * Math.cos(y), fy: (x, y) => -2 * Math.sin(x) * Math.sin(y), domain: [-3, 3],
    tex: "2 sin x cos y",
  },
};

/**
 * Wireframe view of z = f(x, y) with its tangent plane at (x0, y0), drawn by
 * the painter's algorithm. Returns an <svg> with
 * .update({ F, x0, y0, az, elev, half }) where az and elev are in degrees and
 * half is the half-width of the drawn plane patch. Dragging the orange dot
 * calls svg.onpick([x0, y0]) with the new operating point, in steps of 0.1.
 */
export function surfacePlane({ width = 460, height = 380 } = {}) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  svg.style.overflow = "visible"; // a steep tangent plane can reach past the surface
  el("title", {}, svg).textContent = "A surface z = f(x, y) and its tangent plane at the operating point";
  const g = el("g", {}, svg);
  const head = arrowMarker(svg, nextId("ax3"), C.navy);
  let view = null; // the latest view, for dragging: { F, proj, x0, y0 }
  svg.update = ({ F, x0, y0, az = 35, elev = 28, half = 1.5 }) => {
    g.replaceChildren();
    const [lo, hi] = F.domain, N = 22;
    const grid = linspace(lo, hi, N + 1);
    let zmin = Infinity, zmax = -Infinity;
    for (const x of grid) for (const y of grid) { const z = F.f(x, y); zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); }
    const zc = (zmin + zmax) / 2, zh = Math.max(1e-9, (zmax - zmin) / 2);
    const xc = (lo + hi) / 2, xh = (hi - lo) / 2;
    const A = (az * Math.PI) / 180, E = (elev * Math.PI) / 180;
    // Project at unit scale, then choose the scale and offset that fit the surface, base, and axes.
    const flat = (x, y, z) => {
      const X = (x - xc) / xh, Y = (y - xc) / xh, Z = (0.75 * (z - zc)) / zh;
      const xr = X * Math.cos(A) - Y * Math.sin(A), yr = X * Math.sin(A) + Y * Math.cos(A);
      return { u: xr, v: -(Z * Math.cos(E) + yr * Math.sin(E)), d: yr * Math.cos(E) - Z * Math.sin(E) };
    };
    const over = 0.15 * (hi - lo) / 2;
    const tips = { x: [hi + over, lo, zmin], y: [lo, hi + over, zmin], z: [lo, lo, zmax + 0.25 * zh] };
    const pts = [[lo, lo, zmin], [hi, lo, zmin], [hi, hi, zmin], [lo, hi, zmin], ...Object.values(tips)].map((p) => flat(...p));
    for (const x of grid) for (const y of grid) pts.push(flat(x, y, F.f(x, y)));
    const [u0, u1] = [Math.min(...pts.map((p) => p.u)), Math.max(...pts.map((p) => p.u))];
    const [v0, v1] = [Math.min(...pts.map((p) => p.v)), Math.max(...pts.map((p) => p.v))];
    const pad = 30; // room for the axis labels
    const S = Math.min((width - 2 * pad) / 3.05, (height - 3 * pad) / (v1 - v0));
    const proj = (x, y, z) => {
      const p = flat(x, y, z);
      return { u: width / 2 + S * (p.u - (u0 + u1) / 2), v: height / 2 + S * (p.v - (v0 + v1) / 2), d: p.d };
    };
    const quads = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const c = [[grid[i], grid[j]], [grid[i + 1], grid[j]], [grid[i + 1], grid[j + 1]], [grid[i], grid[j + 1]]].map(([x, y]) => proj(x, y, F.f(x, y)));
      quads.push({ c, d: c.reduce((s, p) => s + p.d, 0) / 4, kind: "surf" });
    }
    const f0 = F.f(x0, y0), gx = F.fx(x0, y0), gy = F.fy(x0, y0);
    const P = (x, y) => f0 + gx * (x - x0) + gy * (y - y0);
    const M = 8;
    const pa = linspace(Math.max(lo, x0 - half), Math.min(hi, x0 + half), M + 1);
    const pb = linspace(Math.max(lo, y0 - half), Math.min(hi, y0 + half), M + 1);
    for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
      const c = [[pa[i], pb[j]], [pa[i + 1], pb[j]], [pa[i + 1], pb[j + 1]], [pa[i], pb[j + 1]]].map(([x, y]) => proj(x, y, P(x, y)));
      quads.push({ c, d: c.reduce((s, p) => s + p.d, 0) / 4 - 1e-3, kind: "plane" });
    }
    // Base square and axes.
    const base = [[lo, lo], [hi, lo], [hi, hi], [lo, hi]].map(([x, y]) => proj(x, y, zmin));
    el("path", { d: base.map((p, i) => `${i ? "L" : "M"}${p.u.toFixed(1)},${p.v.toFixed(1)}`).join("") + "Z", fill: C.gold_pale, stroke: C.gray_light }, g);
    // Axes along the edges of the base. Those on the near side are drawn after the surface.
    const o = proj(lo, lo, zmin);
    const nearSide = { x: Math.cos(A) > 0, y: Math.sin(A) > 0, z: Math.cos(A) + Math.sin(A) > 0 };
    const drawAxes = (near) => {
      for (const lab of ["x", "y", "z"]) {
        if (nearSide[lab] !== near) continue;
        const p = proj(...tips[lab]), len = Math.hypot(p.u - o.u, p.v - o.v) || 1;
        el("line", { x1: o.u, y1: o.v, x2: p.u, y2: p.v, stroke: C.navy, "stroke-width": 1.5, "marker-end": head }, g);
        mathText(g, p.u + (15 * (p.u - o.u)) / len, p.v + (15 * (p.v - o.v)) / len, lab, { size: 18, color: C.navy });
      }
    };
    drawAxes(false);
    const dropFoot = proj(x0, y0, zmin), dropTop = proj(x0, y0, f0);
    el("line", { x1: dropFoot.u, y1: dropFoot.v, x2: dropTop.u, y2: dropTop.v, stroke: C.gray, "stroke-width": 1.2, "stroke-dasharray": "3,3" }, g);
    el("circle", { cx: dropFoot.u, cy: dropFoot.v, r: 3.5, fill: C.gray }, g);
    // Surface first, then the plane on top: the plane touches the surface at the
    // operating point, and drawing it last keeps it visible for a convex surface.
    quads.sort((a, b) => (a.kind === b.kind ? b.d - a.d : a.kind === "surf" ? -1 : 1));
    for (const q of quads) {
      const d = q.c.map((p, i) => `${i ? "L" : "M"}${p.u.toFixed(1)},${p.v.toFixed(1)}`).join("") + "Z";
      if (q.kind === "surf") el("path", { d, fill: C.gold_light, "fill-opacity": 0.85, stroke: C.gold_dark, "stroke-width": 0.6 }, g);
      else el("path", { d, fill: C.blue, "fill-opacity": 0.3, stroke: C.blue, "stroke-width": 0.8 }, g);
    }
    drawAxes(true);
    el("circle", { cx: dropTop.u, cy: dropTop.v, r: 7, fill: C.orange, stroke: C.white, "stroke-width": 2 }, g);
    // A larger, invisible target makes the dot easy to grab.
    el("circle", { cx: dropTop.u, cy: dropTop.v, r: 20, fill: "transparent", style: "cursor:grab;touch-action:none" }, g);
    view = { F, proj, x0, y0, dot: dropTop };
  };

  // Drag the dot along the surface.
  let grab = null; // offset from the pointer to the dot, while dragging
  const at = (ev) => {
    const box = svg.getBoundingClientRect(), k = width / box.width;
    return [(ev.clientX - box.left) * k, (ev.clientY - box.top) * k];
  };
  svg.addEventListener("pointerdown", (ev) => {
    if (!view || !svg.onpick) return;
    const [u, v] = at(ev);
    if (Math.hypot(u - view.dot.u, v - view.dot.v) > 20) return;
    ev.preventDefault();
    svg.setPointerCapture(ev.pointerId);
    svg.style.cursor = "grabbing";
    grab = [view.dot.u - u, view.dot.v - v];
  });
  svg.addEventListener("pointermove", (ev) => {
    if (!grab) return;
    const [u, v] = at(ev), { F, proj, x0, y0 } = view, [lo, hi] = F.domain;
    // Find the surface point drawn closest to the pointer. Two points can be drawn at the
    // same place, so a small penalty on the distance moved keeps the dot from jumping.
    let best = null, cost = Infinity;
    const n = Math.round((hi - lo) / 0.1);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const x = lo + i * 0.1, y = lo + j * 0.1, p = proj(x, y, F.f(x, y));
      const c = (p.u - u - grab[0]) ** 2 + (p.v - v - grab[1]) ** 2 + 20 * ((x - x0) ** 2 + (y - y0) ** 2);
      if (c < cost) { cost = c; best = [Math.round(x * 10) / 10, Math.round(y * 10) / 10]; }
    }
    if (best[0] !== x0 || best[1] !== y0) svg.onpick(best);
  });
  const drop = () => { grab = null; svg.style.cursor = ""; };
  svg.addEventListener("pointerup", drop);
  svg.addEventListener("pointercancel", drop);
  return svg;
}

// ---------------------------------------------------------------------------
// Demo 9.4: the damped pendulum in the state plane, and its linearizations
// ---------------------------------------------------------------------------

/**
 * State plane (theta, omega) with a direction field, equilibrium markers,
 * straight eigenvector lines through a chosen equilibrium, and any number of
 * trajectories. Returns the axes wrap with
 * .update({ paths: [{ x, y, color, dash }], eq: [{ x, y, stable }], lines: [{ p, dir, color, label }], start })
 */
export function pendulumPlane({ width = 640, height = 330, xDomain = [-3.5, 7], yDomain = [-8, 8], field }) {
  const ax = xyAxes({ width, height, xDomain, yDomain, xlabel: "angle θ (rad)", ylabel: "angular velocity θ̇ (rad/s)",
    title: "State plane of a damped pendulum, with its equilibria",
    legend: [{ name: "nonlinear model", color: C.blue }, { name: "linearized model", color: C.orange, dash: "7,5" }, { name: "eigenvector line", color: C.purple, dash: "3,4" }] });
  const [x0, x1] = xDomain, [y0, y1] = yDomain;
  const headF = arrowMarker(ax.svg, nextId("pf"), C.gray);
  const fg = el("g", { opacity: 0.5 }, ax.plot);
  const nx = 30, ny = 14;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / nx, y = y0 + ((j + 0.5) * (y1 - y0)) / ny;
    const [dx, dy] = field(x, y);
    const px = dx * (ax.sx(1) - ax.sx(0)), py = dy * (ax.sy(1) - ax.sy(0)), L = Math.hypot(px, py);
    if (L < 1e-9) continue;
    const len = 10, cx = ax.sx(x), cy = ax.sy(y), ux = (px / L) * len, uy = (py / L) * len;
    el("line", { x1: cx - ux / 2, y1: cy - uy / 2, x2: cx + ux / 2, y2: cy + uy / 2, stroke: C.gray, "stroke-width": 1, "marker-end": headF }, fg);
  }
  const layer = el("g", {}, ax.plot);
  ax.svg.style.cursor = "crosshair";
  ax.update = ({ paths = [], eq = [], lines = [], start = null }) => {
    layer.replaceChildren();
    const R = 20;
    for (const l of lines) {
      const [a, b] = l.dir, [px, py] = l.p;
      el("line", { x1: ax.sx(px - R * a), y1: ax.sy(py - R * b), x2: ax.sx(px + R * a), y2: ax.sy(py + R * b), stroke: l.color, "stroke-width": 2, "stroke-dasharray": "3,4" }, layer);
    }
    for (const p of paths) {
      el("path", { d: pathData(ax, p.x, p.y), fill: "none", stroke: p.color, "stroke-width": LINE.curve, "stroke-dasharray": p.dash || null, "stroke-linejoin": "round" }, layer);
    }
    for (const e of eq) {
      el("circle", { cx: ax.sx(e.x), cy: ax.sy(e.y), r: 6, fill: e.stable ? C.navy : C.white, stroke: C.navy, "stroke-width": 2 }, layer);
    }
    if (start) el("circle", { cx: ax.sx(start[0]), cy: ax.sy(start[1]), r: 5, fill: C.white, stroke: C.blue, "stroke-width": 2 }, layer);
  };
  return ax;
}

/** Eigenvalues of a real 2 x 2 matrix as [re, im] pairs, larger real part first. */
export function eig2x2(A) {
  const tr = A[0][0] + A[1][1], det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
  const disc = tr * tr / 4 - det;
  if (disc >= 0) return [[tr / 2 + Math.sqrt(disc), 0], [tr / 2 - Math.sqrt(disc), 0]];
  return [[tr / 2, Math.sqrt(-disc)], [tr / 2, -Math.sqrt(-disc)]];
}

// ---------------------------------------------------------------------------
// Demo 9.5: Euler integration
// ---------------------------------------------------------------------------

/** Euler steps of x' = f(t, x) for a scalar x from (0, x0) until t >= tEnd. */
export function eulerSteps(f, x0, dt, tEnd) {
  const t = [0], x = [x0];
  while (t[t.length - 1] < tEnd - 1e-9) {
    const n = t.length - 1;
    x.push(x[n] + dt * f(t[n], x[n]));
    t.push(t[n] + dt);
  }
  return { t, x };
}

/**
 * Euler plot: a slope field of the scalar ODE x' = f(t, x), the accurate
 * solution, and Euler's polyline with a dot at each step.
 */
export function eulerPlot({ width = 640, height = 320, xDomain = [0, 5], yDomain = [0, 12], f, xlabel = "time t (s)", ylabel = "speed v (m/s)" }) {
  const ax = xyAxes({ width, height, xDomain, yDomain, xlabel, ylabel, title: "Euler integration of a nonlinear ODE, with its slope field",
    legend: [{ name: "accurate solution", color: C.blue }, { name: "Euler steps", color: C.orange }, { name: "slope field f(t, v)", color: C.gray }] });
  const fg = el("g", { opacity: 0.55 }, ax.plot);
  const nx = 26, ny = 12;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const t = xDomain[0] + ((i + 0.5) * (xDomain[1] - xDomain[0])) / nx, v = yDomain[0] + ((j + 0.5) * (yDomain[1] - yDomain[0])) / ny;
    const px = ax.sx(1) - ax.sx(0), py = (ax.sy(1) - ax.sy(0)) * f(t, v), L = Math.hypot(px, py);
    const len = 11, cx = ax.sx(t), cy = ax.sy(v);
    el("line", { x1: cx - (px / L) * len / 2, y1: cy - (py / L) * len / 2, x2: cx + (px / L) * len / 2, y2: cy + (py / L) * len / 2, stroke: C.gray, "stroke-width": 1.2 }, fg);
  }
  const layer = el("g", {}, ax.plot);
  ax.update = ({ exact, euler }) => {
    layer.replaceChildren();
    el("path", { d: pathData(ax, exact.t, exact.x), fill: "none", stroke: C.blue, "stroke-width": LINE.curve }, layer);
    el("path", { d: pathData(ax, euler.t, euler.x), fill: "none", stroke: C.orange, "stroke-width": 2, "stroke-linejoin": "round" }, layer);
    if (euler.t.length < 120) for (let i = 0; i < euler.t.length; i++) {
      el("circle", { cx: ax.sx(euler.t[i]), cy: ax.sy(euler.x[i]), r: 3.8, fill: C.orange, stroke: C.white, "stroke-width": 1.5 }, layer);
    }
  };
  return ax;
}

// ---------------------------------------------------------------------------
// Demo 9.6: linear regression
// ---------------------------------------------------------------------------

/** Seeded pseudo-random numbers (mulberry32) and standard normal samples. */
export function rng(seed) {
  let a = seed >>> 0;
  const uni = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => {
    const u = Math.max(uni(), 1e-12), v = uni();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return { uni, normal };
}

/** Least-squares line y = a x + b through the points, from the normal equations. */
export function fitLine(xs, ys) {
  const n = xs.length;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; }
  const det = n * sxx - sx * sx;
  const a = (n * sxy - sx * sy) / det, b = (sxx * sy - sx * sxy) / det;
  return { a, b };
}

export const sse = (xs, ys, a, b) => xs.reduce((s, x, i) => s + (a * x + b - ys[i]) ** 2, 0);

/** Scatter plot with the least-squares line, the reader's line, and its residuals. */
export function regressionPlot({ width = 640, height = 330, xDomain = [0, 5], yDomain = [-4, 24] } = {}) {
  const ax = xyAxes({ width, height, xDomain, yDomain, xlabel: "x", ylabel: "y", title: "Data, the least-squares line, and a line set by the reader",
    legend: [{ name: "data", color: C.navy, dot: true }, { name: "least-squares line", color: C.blue }, { name: "your line", color: C.orange, dash: "8,5" }, { name: "your residuals", color: C.orange }] });
  const layer = el("g", {}, ax.plot);
  ax.update = ({ xs, ys, fit, mine }) => {
    layer.replaceChildren();
    const ends = [ax.xDomain[0], ax.xDomain[1]];
    for (let i = 0; i < xs.length; i++) {
      el("line", { x1: ax.sx(xs[i]), x2: ax.sx(xs[i]), y1: ax.sy(ys[i]), y2: ax.sy(mine.a * xs[i] + mine.b), stroke: C.orange, "stroke-width": 1.4, opacity: 0.8 }, layer);
    }
    el("path", { d: pathData(ax, ends, ends.map((x) => fit.a * x + fit.b)), stroke: C.blue, "stroke-width": LINE.curve, fill: "none" }, layer);
    el("path", { d: pathData(ax, ends, ends.map((x) => mine.a * x + mine.b)), stroke: C.orange, "stroke-width": 2.2, "stroke-dasharray": "8,5", fill: "none" }, layer);
    for (let i = 0; i < xs.length; i++) el("circle", { cx: ax.sx(xs[i]), cy: ax.sy(ys[i]), r: 4, fill: C.navy, stroke: C.white, "stroke-width": 1.2 }, layer);
  };
  return ax;
}

// ---------------------------------------------------------------------------
// Demo 9.7: identifying a linearized model from data
// ---------------------------------------------------------------------------

/**
 * Measured accelerations against speed, with the true nonlinear curve, its
 * tangent line at the operating speed, and the least-squares line through
 * the data. Returns the axes wrap with .update({ vs, as, fit, curve, tangent }).
 */
export function sysIdPlot({ width = 640, height = 330, xDomain = [0, 20], yDomain = [-300, 150] } = {}) {
  const ax = xyAxes({ width, height, xDomain, yDomain, xlabel: "speed v (m/s)", ylabel: "acceleration v̇ (m/s²)",
    title: "Measured accelerations of a car, the true model, its tangent line, and the least-squares line",
    legend: [{ name: "measurements", color: C.navy, dot: true }, { name: "true model", color: C.gray }, { name: "tangent line at 10 m/s", color: C.orange, dash: "8,5" }, { name: "least-squares line", color: C.blue }] });
  const layer = el("g", {}, ax.plot);
  ax.update = ({ vs, as, fit, curve, tangent }) => {
    layer.replaceChildren();
    const vv = linspace(xDomain[0], xDomain[1], 200);
    el("path", { d: pathData(ax, vv, vv.map(curve)), fill: "none", stroke: C.gray, "stroke-width": 2 }, layer);
    el("path", { d: pathData(ax, vv, vv.map(tangent)), fill: "none", stroke: C.orange, "stroke-width": 2.2, "stroke-dasharray": "8,5" }, layer);
    el("path", { d: pathData(ax, vv, vv.map((v) => fit.a * v + fit.b)), fill: "none", stroke: C.blue, "stroke-width": LINE.curve }, layer);
    for (let i = 0; i < vs.length; i++) el("circle", { cx: ax.sx(vs[i]), cy: ax.sy(as[i]), r: 3.5, fill: C.navy, stroke: C.white, "stroke-width": 1 }, layer);
  };
  return ax;
}
