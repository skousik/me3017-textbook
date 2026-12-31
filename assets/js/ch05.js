// Chapter 5 (State-Space Representation): drawings, linear algebra, and
// simulations for the demos.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, el, mathText, sansText, arrowMarker, nextId, hatch, springPath, fmt, planeAxes, simulateODE } from "./me3017.js";
import { drawDiagram } from "./ch04.js";

function svgBox(width, height, title) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = title;
  return svg;
}

// ---------------------------------------------------------------------------
// Small dense linear algebra (matrices are arrays of rows)
// ---------------------------------------------------------------------------

export const eye = (n) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
export const matMul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
export const matVec = (A, x) => A.map((r) => r.reduce((s, v, k) => s + v * x[k], 0));
export const matAdd = (A, B) => A.map((r, i) => r.map((v, j) => v + B[i][j]));
export const matScale = (A, c) => A.map((r) => r.map((v) => v * c));

/** Partial sum I + At + (At)^2/2! + ... + (At)^N/N! of the matrix exponential. */
export function expmSeries(A, t, N) {
  const n = A.length;
  let term = eye(n), sum = eye(n);
  for (let k = 1; k <= N; k++) {
    term = matScale(matMul(term, A), t / k);
    sum = matAdd(sum, term);
  }
  return sum;
}

/** e^{At} by scaling and squaring, accurate for the small matrices in this chapter. */
export function expm(A, t = 1) {
  const norm = Math.max(...A.map((r) => r.reduce((s, v) => s + Math.abs(v), 0))) * Math.abs(t);
  const s = norm > 0.5 ? Math.ceil(Math.log2(norm / 0.5)) : 0;
  let E = expmSeries(A, t / 2 ** s, 18);
  for (let i = 0; i < s; i++) E = matMul(E, E);
  return E;
}

/** Eigenvalues of a 2x2 matrix, as [re, im] pairs, larger real part first. */
export function eig2(A) {
  const tr = A[0][0] + A[1][1], det = A[0][0] * A[1][1] - A[0][1] * A[1][0];
  const disc = (tr * tr) / 4 - det;
  if (disc >= 0) {
    const r = Math.sqrt(disc);
    return [[tr / 2 + r, 0], [tr / 2 - r, 0]];
  }
  const w = Math.sqrt(-disc);
  return [[tr / 2, w], [tr / 2, -w]];
}

/** Simulate x' = A x + B u(t) from x0. Returns { t, X } with X[i] the samples of state i. */
export function simulateLTI(A, B, u, x0, { tEnd = 10, dt = 0.005 } = {}) {
  const f = (t, x) => {
    const ut = u(t);
    return A.map((r, i) => r.reduce((s, v, k) => s + v * x[k], 0) + B[i] * ut);
  };
  return simulateODE(f, x0, { tEnd, dt });
}

/** HTML for a matrix (or a column vector given as an array of numbers), with brackets. */
export function matrixHTML(M, { digits = 3 } = {}) {
  const rows = Array.isArray(M[0]) ? M : M.map((v) => [v]);
  const num = (v) => (typeof v === "string" ? v : fmt(Math.abs(v) < 1e-12 ? 0 : v, digits)).replace(/^-/, "−");
  const body = rows.map((r) => `<tr>${r.map((v) => `<td style="padding:1px 7px;text-align:right">${num(v)}</td>`).join("")}</tr>`).join("");
  const br = (side) => `<span style="width:5px;border:1.5px solid ${C.navy};border-${side === "l" ? "right" : "left"}:none"></span>`;
  return `<span style="display:inline-flex;align-items:stretch;vertical-align:middle;margin:2px 3px">${br("l")}<table style="border-collapse:collapse;margin:0;font-variant-numeric:tabular-nums;line-height:1.35">${body}</table>${br("r")}</span>`;
}

// ---------------------------------------------------------------------------
// Motivation figure
// ---------------------------------------------------------------------------

/**
 * Three systems modeled in state space: a quadrotor drone, a car described
 * by a bicycle model, and a person standing up from a chair. Each panel
 * shows the state z and input u under a state-equation block.
 */
export function ssGallery({ width = 660, height = 300 } = {}) {
  const svg = svgBox(width, height, "A quadrotor drone, a car seen from above as a bicycle model, and a person standing up from a chair, each with a state equation block from input u to state z");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("ssg"));
  const headB = arrowMarker(svg, nextId("ssgB"), C.blue);
  const headO = arrowMarker(svg, nextId("ssgO"), C.orange);
  const panel = (i) => el("g", { transform: `translate(${i * 220},0)` }, svg);
  const block = (g, text, states, inputs) => {
    const y = 222;
    el("line", { x1: 14, x2: 50, y1: y, y2: y, stroke: C.blue, "stroke-width": 2, "marker-end": headB }, g);
    el("rect", { x: 52, y: y - 17, width: 116, height: 34, fill: C.gold_light, stroke: C.black, "stroke-width": 1.75 }, g);
    mathText(g, 110, y + 1, text, { size: 16 });
    el("line", { x1: 168, x2: 204, y1: y, y2: y, stroke: C.orange, "stroke-width": 2, "marker-end": headO }, g);
    mathText(g, 24, y - 16, "u", { size: 17 });
    mathText(g, 194, y - 16, "z", { size: 17 });
    sansText(g, 110, y + 34, `${states} states, ${inputs} inputs`, { anchor: "middle", size: 12, color: C.gray });
  };

  // Quadrotor drone, side view, tilted by its pitch angle.
  const a = panel(0);
  const drone = el("g", { transform: "translate(112,96) rotate(-12)" }, a);
  el("line", { x1: -62, x2: 62, y1: 0, y2: 0, stroke: C.black, "stroke-width": 5, "stroke-linecap": "round" }, drone);
  el("line", { x1: -62, x2: 62, y1: 0, y2: 0, stroke: C.gold_light, "stroke-width": 2, "stroke-linecap": "round" }, drone);
  el("rect", { x: -20, y: -11, width: 40, height: 20, rx: 6, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, drone);
  for (const x of [-56, 56]) {
    el("line", { x1: x, x2: x, y1: 0, y2: -12, stroke: C.black, "stroke-width": 2 }, drone);
    el("ellipse", { cx: x, cy: -14, rx: 24, ry: 4, fill: C.gold_pale, stroke: C.black, "stroke-width": 1.5 }, drone);
  }
  el("line", { x1: 0, x2: 0, y1: -14, y2: -58, stroke: C.blue, "stroke-width": 2.5, "marker-end": headB }, drone);
  mathText(drone, 12, -54, "τ", { size: 17, color: C.blue, anchor: "start" });
  el("line", { x1: 40, x2: 196, y1: 96, y2: 96, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, a);
  el("path", { d: "M186,96 A74,74 0 0 0 184,80", fill: "none", stroke: C.black, "stroke-width": 1.5, "marker-end": head }, a);
  mathText(a, 198, 82, "θ", { size: 17 });
  // World axes.
  el("line", { x1: 18, x2: 62, y1: 178, y2: 178, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, a);
  el("line", { x1: 18, x2: 18, y1: 178, y2: 136, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, a);
  mathText(a, 72, 178, "x", { size: 16, anchor: "start" });
  mathText(a, 18, 126, "z", { size: 16 });
  block(a, "ż = Az + Bu", 6, 3);
  sansText(a, 110, 290, "quadrotor drone", { anchor: "middle", size: 13 });

  // Car as a bicycle model, seen from above.
  const b = panel(1);
  const car = el("g", { transform: "translate(104,112) rotate(-28)" }, b);
  el("line", { x1: -58, x2: 52, y1: 0, y2: 0, stroke: C.black, "stroke-width": 2 }, car);
  el("rect", { x: -70, y: -6, width: 26, height: 12, rx: 3, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, car);
  el("rect", { x: 40, y: -6, width: 26, height: 12, rx: 3, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5, transform: "rotate(-24 53 0)" }, car);
  el("line", { x1: 53, x2: 84, y1: 0, y2: 0, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "4,3" }, car);
  el("path", { d: "M80,0 A27,27 0 0 0 78,-12", fill: "none", stroke: C.black, "stroke-width": 1.25 }, car);
  mathText(car, 90, -10, "δ", { size: 15 });
  el("circle", { cx: 0, cy: 0, r: 6, fill: C.black }, car);
  el("line", { x1: 0, x2: 40, y1: 0, y2: -30, stroke: C.black, "stroke-width": 2, "marker-end": head }, car);
  mathText(car, 44, -40, "v", { size: 16 });
  el("path", { d: "M26,0 A26,26 0 0 0 21,-16", fill: "none", stroke: C.black, "stroke-width": 1.25 }, car);
  mathText(car, 34, -10, "α", { size: 14 });
  el("line", { x1: 18, x2: 62, y1: 178, y2: 178, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, b);
  el("line", { x1: 18, x2: 18, y1: 178, y2: 136, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, b);
  mathText(b, 72, 178, "x", { size: 16, anchor: "start" });
  mathText(b, 18, 126, "y", { size: 16 });
  block(b, "ż = f(z, u)", 6, 2);
  sansText(b, 110, 290, "car (bicycle model)", { anchor: "middle", size: 13 });

  // Person rising from a chair.
  const p = panel(2);
  hatch(p, 20, 186, 200, 186, "below");
  el("path", { d: "M30,186 V136 H74 V186 M30,136 V96", fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, p);
  // Mid-rise: knees ahead of the ankles, hips just off the seat, trunk leaning forward.
  const J = { ankle: [112, 180], knee: [136, 140], hip: [86, 122], neck: [126, 72] };
  const limb = (a1, a2, w = 9) => {
    el("line", { x1: a1[0], y1: a1[1], x2: a2[0], y2: a2[1], stroke: C.black, "stroke-width": w + 3, "stroke-linecap": "round" }, p);
    el("line", { x1: a1[0], y1: a1[1], x2: a2[0], y2: a2[1], stroke: C.gold_light, "stroke-width": w, "stroke-linecap": "round" }, p);
  };
  limb(J.ankle, J.knee); limb(J.knee, J.hip); limb(J.hip, J.neck, 13);
  el("line", { x1: 104, x2: 130, y1: 184, y2: 184, stroke: C.black, "stroke-width": 5, "stroke-linecap": "round" }, p);
  el("circle", { cx: 136, cy: 56, r: 13, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, p);
  const com = [104, 100];
  el("line", { x1: J.ankle[0], y1: J.ankle[1], x2: com[0], y2: com[1], stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "4,3" }, p);
  el("circle", { cx: com[0], cy: com[1], r: 6, fill: C.orange_fill, stroke: C.black, "stroke-width": 1.25 }, p);
  el("line", { x1: com[0] + 6, y1: com[1], x2: com[0] + 52, y2: com[1], stroke: C.blue, "stroke-width": 2, "marker-end": headB }, p);
  el("line", { x1: com[0], y1: com[1] - 6, x2: com[0], y2: com[1] - 50, stroke: C.blue, "stroke-width": 2, "marker-end": headB }, p);
  mathText(p, com[0] + 58, com[1] + 2, "u", { size: 15, color: C.blue, anchor: "start" });
  mathText(p, com[0] - 8, com[1] - 46, "u", { size: 15, color: C.blue, anchor: "end" });
  sansText(p, 176, 128, "center", { anchor: "middle", size: 11, color: C.gray });
  sansText(p, 176, 142, "of mass", { anchor: "middle", size: 11, color: C.gray });
  block(p, "ż = Az + Bu", 4, 2);
  sansText(p, 110, 290, "person standing up", { anchor: "middle", size: 13 });
  return svg;
}

// ---------------------------------------------------------------------------
// The state plane
// ---------------------------------------------------------------------------

/**
 * Axes for the state plane of a second-order system, with the vector field
 * of x' = field(x1, x2) drawn as short gray arrows. Returns a <div> with
 *   .update({ path: { x, y }, point: [x1, x2], lines: [{ dir, color, label }] })
 * and an onpick property: set wrap.onpick = ([x1, x2]) => ... to receive clicks.
 */
export function statePlane({ width = 400, height = 340, xDomain = [-2.5, 2.5], yDomain = [-5, 5], field = null,
  xlabel = "x", ylabel = "ẋ", title = "State plane", nx = 15, ny = 12 } = {}) {
  const ax = planeAxes({ width, height, xDomain, yDomain, xlabel, ylabel, title });
  const { svg, layer, sx, sy, wrap } = ax;
  const id = nextId("clip");
  const defs = svg.querySelector("defs") || el("defs", {}, svg);
  const [x0, x1] = xDomain, [y0, y1] = yDomain;
  el("rect", { x: sx(x0), y: sy(y1), width: sx(x1) - sx(x0), height: sy(y0) - sy(y1) }, el("clipPath", { id }, defs));
  const clip = el("g", { "clip-path": `url(#${id})` }, layer);
  if (field) {
    const headF = arrowMarker(svg, nextId("fld"), C.gray);
    const g = el("g", { opacity: 0.55 }, clip);
    const kx = sx(1) - sx(0), ky = sy(1) - sy(0);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const x = x0 + ((i + 0.5) * (x1 - x0)) / nx, y = y0 + ((j + 0.5) * (y1 - y0)) / ny;
        const [dx, dy] = field(x, y);
        const px = dx * kx, py = dy * ky, L = Math.hypot(px, py);
        if (L < 1e-9) continue;
        const len = 11;
        const cx = sx(x), cy = sy(y), ux = (px / L) * len, uy = (py / L) * len;
        el("line", { x1: cx - ux / 2, y1: cy - uy / 2, x2: cx + ux / 2, y2: cy + uy / 2, stroke: C.gray, "stroke-width": 1.1, "marker-end": headF }, g);
      }
    }
  }
  const lineLayer = el("g", {}, clip);
  const labelLayer = el("g", {}, layer);
  const path = el("path", { fill: "none", stroke: C.blue, "stroke-width": LINE.curve, "stroke-linejoin": "round" }, clip);
  const start = el("circle", { r: 5, fill: C.white, stroke: C.blue, "stroke-width": 2 }, clip);
  const dot = el("circle", { r: 6, fill: C.blue, stroke: C.white, "stroke-width": 2 }, clip);
  wrap.update = ({ path: p = null, point = null, lines = [] } = {}) => {
    lineLayer.replaceChildren();
    labelLayer.replaceChildren();
    const R = 4 * Math.max(x1 - x0, y1 - y0);
    for (const l of lines) {
      const [a, b] = l.dir;
      el("line", { x1: sx(-R * a), y1: sy(-R * b), x2: sx(R * a), y2: sy(R * b), stroke: l.color, "stroke-width": 2, "stroke-dasharray": "7,5" }, lineLayer);
      if (l.label) {
        // Put the label where the line leaves the plot on the right or top.
        const tx = a !== 0 ? (b !== 0 ? Math.min((x1 * 0.92) / Math.abs(a), (y1 * 0.88) / Math.abs(b)) : (x1 * 0.92) / Math.abs(a)) : (y1 * 0.88) / Math.abs(b);
        const s = a >= 0 ? 1 : -1;
        sansText(labelLayer, sx(s * tx * a) - 4, sy(s * tx * b) - 12, l.label, { anchor: "end", size: 12, color: l.color, weight: 700 });
      }
    }
    if (p) {
      path.setAttribute("d", Array.from(p.x, (xv, i) => `${i ? "L" : "M"}${sx(xv).toFixed(1)},${sy(p.y[i]).toFixed(1)}`).join(""));
      start.setAttribute("cx", sx(p.x[0])); start.setAttribute("cy", sy(p.y[0]));
    }
    if (point) { dot.setAttribute("cx", sx(point[0])); dot.setAttribute("cy", sy(point[1])); }
  };
  svg.style.cursor = "crosshair";
  svg.addEventListener("click", (e) => {
    if (!wrap.onpick) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(svg.getScreenCTM().inverse());
    const x = x0 + ((q.x - sx(x0)) / (sx(x1) - sx(x0))) * (x1 - x0);
    const y = y0 + ((q.y - sy(y0)) / (sy(y1) - sy(y0))) * (y1 - y0);
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) wrap.onpick([x, y]);
  });
  return wrap;
}

// ---------------------------------------------------------------------------
// Schematics
// ---------------------------------------------------------------------------

function cart(g, x, top, w, h, label, ground) {
  const wheelR = 10;
  el("rect", { x, y: top, width: w, height: h, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, g);
  for (const cx of [x + 22, x + w - 22]) el("circle", { cx, cy: ground - wheelR, r: wheelR, fill: C.gold, stroke: C.black, "stroke-width": LINE.schematic }, g);
  mathText(g, x + w / 2, top + h / 2 + 2, label, { size: 24 });
}

function marker(g, x, top, label, head, { color = C.black } = {}) {
  el("line", { x1: x, y1: top, x2: x, y2: top - 34, stroke: color, "stroke-width": 1.75 }, g);
  el("line", { x1: x, y1: top - 26, x2: x + 36, y2: top - 26, stroke: color, "stroke-width": 1.75, "marker-end": head }, g);
  mathText(g, x + 44, top - 26, label, { size: 19, anchor: "start", color });
}

/** A damper between two x positions at height y: cylinder on the left end, rod on the right. */
function damper(g, xa, xb, y, { half = 11 } = {}) {
  const L = xb - xa, cylA = xa + 0.15 * L, cylB = xa + 0.6 * L, piston = xa + 0.5 * L;
  el("line", { x1: xa, y1: y, x2: cylA, y2: y, stroke: C.black, "stroke-width": LINE.schematic }, g);
  el("path", { d: `M${cylB},${y - half} H${cylA} V${y + half} H${cylB}`, fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, g);
  el("line", { x1: piston, y1: y - half + 4, x2: piston, y2: y + half - 4, stroke: C.black, "stroke-width": 3 }, g);
  el("line", { x1: piston, y1: y, x2: xb, y2: y, stroke: C.black, "stroke-width": LINE.schematic }, g);
}

/**
 * Two carts on a floor: a spring k1 from the wall to cart 1, and a spring k2
 * and a damper b between the carts. A force u pushes cart 1.
 * Returns an <svg> with .update({ x1, x2, u }) (meters and newtons).
 */
export function twoCartSchematic({ width = 640, height = 200, pxPerMeter = 80, uMax = 1 } = {}) {
  const svg = svgBox(width, height, "Two carts: a spring k1 connects a wall to cart 1, and a spring k2 and a damper b connect cart 1 to cart 2. A force u pushes cart 1.");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("tc"));
  const headB = arrowMarker(svg, nextId("tcB"), C.blue);
  const ground = height - 26, wallX = 40, w = 96, h = 62, top = ground - 20 - h;
  const rest1 = 200, rest2 = 420, yS = top + 18, yD = top + h - 16;
  const y1 = top + h / 2, yU = top + 9; // the spring k1 at the middle of cart 1, and the force u above it
  hatch(svg, wallX, top - 24, wallX, ground, "left");
  hatch(svg, wallX - 10, ground, width - 20, ground, "below");
  const s1 = el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  const s2 = el("path", { fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  const dmp = el("g", {}, svg);
  const c1 = el("g", {}, svg), c2 = el("g", {}, svg);
  cart(c1, 0, top, w, h, "m₁", ground); cart(c2, 0, top, w, h, "m₂", ground);
  marker(c1, 0, top, "x₁", head); marker(c2, 0, top, "x₂", head);
  const force = el("line", { y1: yU, y2: yU, stroke: C.blue, "stroke-width": 2.5, "marker-end": headB }, svg);
  const fLabel = mathText(svg, 0, yU - 15, "u", { size: 19, color: C.blue });
  const k1L = mathText(svg, 120, y1 + 27, "k₁", { size: 19 });
  const k2L = mathText(svg, 0, yS - 22, "k₂", { size: 19 });
  const bL = mathText(svg, 0, yD + 26, "b", { size: 19 });
  svg.update = ({ x1 = 0, x2 = 0, u = 0 } = {}) => {
    const l1 = rest1 + x1 * pxPerMeter, l2 = rest2 + x2 * pxPerMeter;
    c1.setAttribute("transform", `translate(${l1},0)`);
    c2.setAttribute("transform", `translate(${l2},0)`);
    s1.setAttribute("d", springPath(wallX, y1, l1, y1, { coils: 6, amp: 10, lead: 14 }));
    k1L.setAttribute("x", (wallX + l1) / 2);
    s2.setAttribute("d", springPath(l1 + w, yS, l2, yS, { coils: 5, amp: 10, lead: 14 }));
    dmp.replaceChildren();
    damper(dmp, l1 + w, l2, yD);
    k2L.setAttribute("x", (l1 + w + l2) / 2); bL.setAttribute("x", (l1 + w + l2) / 2);
    const len = uMax > 0 ? Math.min(1, Math.abs(u) / uMax) * 56 : 0;
    force.setAttribute("visibility", len > 2 ? "visible" : "hidden");
    fLabel.setAttribute("visibility", len > 2 ? "visible" : "hidden");
    const sgn = u >= 0 ? 1 : -1;
    force.setAttribute("x1", sgn > 0 ? l1 - 2 - len : l1 - 2); force.setAttribute("x2", sgn > 0 ? l1 - 2 : l1 - 2 - len);
    fLabel.setAttribute("x", l1 - 6 - len / 2);
  };
  svg.update({});
  return svg;
}

/**
 * Example 2 of the chapter: cart m3, pushed by u, drives a massless point x2
 * through a spring k2; a spring k1 and a damper b connect that point to cart m1.
 */
export function masslessChain({ width = 640, height = 190 } = {}) {
  const svg = svgBox(width, height, "Cart m3, pushed by a force u, is connected through a spring k2 to a massless point x2, which connects through a spring k1 and a damper b in parallel to cart m1");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("mc"));
  const headB = arrowMarker(svg, nextId("mcB"), C.blue);
  const ground = height - 22, w = 92, h = 60, top = ground - 20 - h, yS = top + 18, yD = top + h - 16;
  hatch(svg, 20, ground, width - 20, ground, "below");
  const xm3 = 110, xn = 330, xm1 = 470, yN = top + h / 2;
  cart(svg, xm3, top, w, h, "m₃", ground);
  cart(svg, xm1, top, w, h, "m₁", ground);
  el("path", { d: springPath(xm3 + w, yN, xn - 7, yN, { coils: 5, amp: 10, lead: 12 }), fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  mathText(svg, (xm3 + w + xn) / 2, yN - 24, "k₂", { size: 19 });
  el("line", { x1: xn + 7, y1: yN, x2: xn + 22, y2: yN, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("line", { x1: xn + 22, y1: yS, x2: xn + 22, y2: yD, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("path", { d: springPath(xn + 22, yS, xm1, yS, { coils: 4, amp: 8, lead: 10 }), fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  damper(svg, xn + 22, xm1, yD, { half: 9 });
  mathText(svg, (xn + 22 + xm1) / 2, yS - 20, "k₁", { size: 19 });
  mathText(svg, (xn + 22 + xm1) / 2, yD + 24, "b", { size: 19 });
  el("circle", { cx: xn, cy: yN, r: 7, fill: C.white, stroke: C.black, "stroke-width": 1.75 }, svg);
  marker(svg, xm3, top, "x₃", head);
  el("line", { x1: xn, y1: yN - 8, x2: xn, y2: top - 34, stroke: C.black, "stroke-width": 1.75 }, svg);
  el("line", { x1: xn, y1: top - 26, x2: xn + 36, y2: top - 26, stroke: C.black, "stroke-width": 1.75, "marker-end": head }, svg);
  mathText(svg, xn + 44, top - 26, "x₂", { size: 19, anchor: "start" });
  marker(svg, xm1, top, "x₁", head);
  el("line", { x1: xm3 - 62, x2: xm3 - 2, y1: yN, y2: yN, stroke: C.blue, "stroke-width": 2.5, "marker-end": headB }, svg);
  mathText(svg, xm3 - 36, yN - 16, "u", { size: 19, color: C.blue });
  sansText(svg, xn, yN + 26, "massless", { anchor: "middle", size: 11, color: C.gray });
  sansText(svg, xn, yN + 39, "point", { anchor: "middle", size: 11, color: C.gray });
  return svg;
}

/**
 * Example 3 of the chapter: a wall, two parallel springs k to cart m2, two
 * parallel springs k to cart m1, a spring k to a massless point x3, and a
 * damper b from that point to a second wall. A force u pushes m1.
 */
export function fiveStateSchematic({ width = 640, height = 200 } = {}) {
  const svg = svgBox(width, height, "A wall connects through two springs k to cart m2, which connects through two springs k to cart m1. Cart m1, pushed by u, connects through a spring k to a massless point x3, which connects through a damper b to a second wall.");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("fs"));
  const headB = arrowMarker(svg, nextId("fsB"), C.blue);
  const ground = height - 22, w = 84, h = 66, top = ground - 20 - h;
  const wallL = 30, wallR = width - 30, xm2 = 150, xm1 = 330, xn = 500;
  const yA = top + 16, yB = top + h - 16, yN = top + h / 2;
  hatch(svg, wallL, top - 20, wallL, ground, "left");
  hatch(svg, wallR, top - 20, wallR, ground, "right");
  hatch(svg, wallL - 10, ground, wallR + 10, ground, "below");
  const spring = (xa, xb, y, coils = 4) => el("path", { d: springPath(xa, y, xb, y, { coils, amp: 8, lead: 10 }), fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  spring(wallL, xm2, yA); spring(wallL, xm2, yB);
  spring(xm2 + w, xm1, yA); spring(xm2 + w, xm1, yB);
  for (const [xa, xb] of [[wallL, xm2], [xm2 + w, xm1]]) {
    mathText(svg, (xa + xb) / 2, yA - 18, "k", { size: 18 });
    mathText(svg, (xa + xb) / 2, yB + 22, "k", { size: 18 });
  }
  cart(svg, xm2, top, w, h, "m₂", ground);
  cart(svg, xm1, top, w, h, "m₁", ground);
  spring(xm1 + w, xn - 7, yN, 4);
  mathText(svg, (xm1 + w + xn) / 2, yN - 22, "k", { size: 18 });
  damper(svg, xn + 7, wallR, yN, { half: 10 });
  mathText(svg, (xn + wallR) / 2, yN + 26, "b", { size: 18 });
  el("circle", { cx: xn, cy: yN, r: 7, fill: C.white, stroke: C.black, "stroke-width": 1.75 }, svg);
  marker(svg, xm2, top, "x₂", head);
  marker(svg, xm1, top, "x₁", head);
  el("line", { x1: xn, y1: yN - 8, x2: xn, y2: top - 34, stroke: C.black, "stroke-width": 1.75 }, svg);
  el("line", { x1: xn, y1: top - 26, x2: xn + 36, y2: top - 26, stroke: C.black, "stroke-width": 1.75, "marker-end": head }, svg);
  mathText(svg, xn + 44, top - 26, "x₃", { size: 19, anchor: "start" });
  // The force u acts on m1; draw it inside the cart, below the label.
  el("line", { x1: xm1 + 12, x2: xm1 + 56, y1: top + h - 12, y2: top + h - 12, stroke: C.blue, "stroke-width": 2.5, "marker-end": headB }, svg);
  mathText(svg, xm1 + 68, top + h - 13, "u", { size: 17, color: C.blue });
  return svg;
}

/** Block diagram of x' = Ax + Bu, y = Cx + Du. */
export function ssBlockDiagram() {
  const y = 110;
  const xc = C.purple, uc = C.blue, yc = C.orange;
  return drawDiagram({
    width: 640, height: 210, title: "Block diagram of a state-space model: u passes through B into a summer, then an integrator whose output is the state x; x feeds back through A to the summer and passes through C to an output summer, which also receives D times u",
    sums: [{ x: 200, y, signs: { left: "+", bottom: "+" } }, { x: 520, y, signs: { left: "+", top: "+" } }],
    blocks: [
      { x: 130, y, w: 50, h: 40, text: "B" },
      { x: 290, y, w: 56, h: 44, html: '<span style="font-style:normal;font-size:28px">∫</span>' },
      { x: 440, y, w: 50, h: 40, text: "C" },
      { x: 290, y: 178, w: 50, h: 36, text: "A" },
      { x: 330, y: 36, w: 50, h: 36, text: "D" },
    ],
    dots: [[70, y], [380, y]],
    wires: [
      { pts: [[34, y], [105, y]], color: uc },
      { pts: [[155, y], [188, y]] },
      { pts: [[212, y], [262, y]], color: C.black },
      { pts: [[318, y], [415, y]], color: xc },
      { pts: [[465, y], [508, y]] },
      { pts: [[532, y], [604, y]], color: yc },
      { pts: [[380, y], [380, 178], [315, 178]], color: xc },
      { pts: [[265, 178], [200, 178], [200, y + 12]] },
      { pts: [[70, y], [70, 36], [305, 36]], color: uc },
      { pts: [[355, 36], [520, 36], [520, y - 12]] },
    ],
    labels: [
      { x: 26, y, text: "u", anchor: "end", color: uc },
      { x: 236, y: y - 16, text: "ẋ" },
      { x: 350, y: y - 16, text: "x", color: xc },
      { x: 612, y, text: "y", anchor: "start", color: yc },
    ],
  });
}

// ---------------------------------------------------------------------------
// A platoon of cars with adaptive cruise control
// ---------------------------------------------------------------------------

/** Acceleration of the lead car: cruise, brake from 20 to 8 m/s, cruise, speed back up to 20 m/s. */
export const leadAccel = (t) => (t >= 2 && t < 6 ? -3 : t >= 12 && t < 18 ? 2 : 0);

/**
 * Simulate three cars. Car 1 follows leadAccel; cars 2 and 3 use
 *   a_i = kp (gap_i - d) + kd (v_(i-1) - v_i),
 * where gap_i is the bumper-to-bumper distance to the car ahead. The state is
 * (x1, v1, x2, v2, x3, v3). Stops at the first collision.
 * Returns { t, X, crash: { t, car } | null, L, d }.
 */
export function simulatePlatoon({ kp, kd, d = 10, L = 4.5, v0 = 20, tEnd = 25, dt = 0.01 }) {
  const f = (t, z) => {
    const [x1, v1, x2, v2, x3, v3] = z;
    const a2 = kp * (x1 - x2 - L - d) + kd * (v1 - v2);
    const a3 = kp * (x2 - x3 - L - d) + kd * (v2 - v3);
    return [v1, leadAccel(t), v2, a2, v3, a3];
  };
  const z0 = [0, v0, -(L + d), v0, -2 * (L + d), v0];
  const r = simulateODE(f, z0, { tEnd, dt });
  let crash = null;
  const n = r.t.length;
  for (let i = 0; i < n && !crash; i++) {
    if (r.X[0][i] - r.X[2][i] - L < 0) crash = { t: r.t[i], car: 2, i };
    else if (r.X[2][i] - r.X[4][i] - L < 0) crash = { t: r.t[i], car: 3, i };
  }
  if (crash) {
    // Freeze every car at the moment of the collision.
    for (const X of r.X) for (let i = crash.i; i < n; i++) X[i] = X[crash.i];
    for (const j of [1, 3, 5]) for (let i = crash.i; i < n; i++) r.X[j][i] = 0;
  }
  return { ...r, crash, L, d };
}

/**
 * Three cars on a road, drawn in a frame that moves with the lead car.
 * Returns an <svg> with .update({ xs: [x1, x2, x3], crash }).
 */
export function platoonScene({ width = 640, height = 150, pxPerMeter = 7, L = 4.5 } = {}) {
  const svg = svgBox(width, height, "Three cars driving in a line on a road; each follower controls its acceleration to keep a gap to the car ahead");
  svg.classList.add("me-panel");
  const yRoad = 110, front = width - 70;
  hatch(svg, 10, yRoad, width - 10, yRoad, "below");
  const dashes = el("line", { x1: 0, x2: width, y1: yRoad - 48, y2: yRoad - 48, stroke: C.gray_light, "stroke-width": 3, "stroke-dasharray": "22,18" }, svg);
  const colors = [C.blue, C.orange, C.purple];
  const head = arrowMarker(svg, nextId("pl"));
  const cars = colors.map((col, i) => {
    const g = el("g", {}, svg);
    const s = (L * pxPerMeter) / 60;
    const body = el("g", { transform: `scale(${s})` }, g);
    el("path", { d: "M-60,-10 L-60,-28 L-34,-28 L-22,-46 L14,-46 L26,-28 L58,-24 L60,-10 Z", fill: col, "fill-opacity": 0.35, stroke: C.black, "stroke-width": 2 / s, "stroke-linejoin": "round" }, body);
    el("path", { d: "M-18,-42 L-28,-30 L-4,-30 L-4,-42 Z M2,-42 L2,-30 L20,-30 L12,-42 Z", fill: C.glass, stroke: C.black, "stroke-width": 1.2 / s }, body);
    for (const x of [-36, 36]) el("circle", { cx: x, cy: -9, r: 10, fill: C.black }, body);
    el("line", { x1: 0, x2: 0, y1: -46 * s, y2: -46 * s - 16, stroke: C.black, "stroke-width": 1.5 }, g);
    el("line", { x1: 0, x2: 22, y1: -46 * s - 12, y2: -46 * s - 12, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, g);
    mathText(g, 28, -46 * s - 12, `x${"₁₂₃"[i]}`, { size: 16, anchor: "start", color: col });
    return g;
  });
  const msg = sansText(svg, width / 2, 16, "", { anchor: "middle", size: 13, color: C.emphasis, weight: 700 });
  svg.update = ({ xs = [0, -14.5, -29], crash = null } = {}) => {
    const px = (x) => front - (xs[0] - x) * pxPerMeter;
    cars.forEach((g, i) => g.setAttribute("transform", `translate(${px(xs[i]) - (L * pxPerMeter) / 2},${yRoad})`));
    dashes.setAttribute("stroke-dashoffset", ((xs[0] * pxPerMeter) % 40).toFixed(1));
    msg.textContent = crash ? `✕ collision: car ${crash.car} hits the car ahead at t = ${fmt(crash.t)} s` : "";
  };
  svg.update({});
  return svg;
}
