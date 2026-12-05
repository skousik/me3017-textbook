// Chapter 3 (Mechanical systems): a meshing gear pair and a block and tackle.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, el, mathText, sansText, arrowMarker, nextId, hatch } from "./me3017.js";

const linspace = (a, b, n) => Float64Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

// ---------------------------------------------------------------------------
// Gear train
// ---------------------------------------------------------------------------

/**
 * Response of a gear pair to a step input torque tau at t = 0.
 * The gears are massless; the output shaft carries the load inertia J and bearing damping b,
 * so J w2' = (n2/n1) tau - b w2 and w1 = (n2/n1) w2.
 * Speeds are magnitudes: the input gear turns counterclockwise and the output gear clockwise.
 */
export function gearTrainResponse({ n1, n2, J, b, tau = 1, t0 = -1, tEnd = 10, n = 1101 }) {
  const ratio = n2 / n1, tc = J / b, w2ss = (ratio * tau) / b;
  const t = linspace(t0, tEnd, n);
  const on = (ti) => (ti >= 0 ? 1 : 0);
  const w2 = t.map((ti) => on(ti) * w2ss * (1 - Math.exp(-ti / tc)));
  const th2 = t.map((ti) => on(ti) * w2ss * (ti - tc * (1 - Math.exp(-ti / tc))));
  return {
    t, ratio, tc, w2ss, w1ss: ratio * w2ss, Jin: J / (ratio * ratio),
    tau1: t.map((ti) => on(ti) * tau), tau2: t.map((ti) => on(ti) * ratio * tau),
    w1: w2.map((v) => ratio * v), w2, th1: th2.map((v) => ratio * v), th2,
    // Exact state at any time, for smooth animation between samples.
    state(ti) {
      if (ti <= 0) return { th1: 0, w1: 0, w2: 0 };
      const e = Math.exp(-ti / tc), w2 = w2ss * (1 - e);
      return { th1: ratio * w2ss * (ti - tc * (1 - e)), w1: ratio * w2, w2 };
    },
  };
}

/** Outline of a spur gear with n teeth and module m (px), centered at the origin with a tooth at angle 0. */
function gearPath(n, m) {
  const r = (m * n) / 2, ra = r + m, rb = r - 1.25 * m;
  // Tooth half-widths (rad) at the root and tip for a 20 degree flank, kept clear of the next tooth.
  const hr = Math.min((1.24 * m) / rb, (0.8 * Math.PI) / n), ht = (0.42 * m) / ra;
  const P = (rad, a) => `${(rad * Math.cos(a)).toFixed(2)},${(-rad * Math.sin(a)).toFixed(2)}`;
  let d = "";
  for (let k = 0; k < n; k++) {
    const a = (2 * Math.PI * k) / n;
    d += `${k ? "L" : "M"}${P(rb, a - hr)}L${P(ra, a - ht)}L${P(ra, a + ht)}L${P(rb, a + hr)}`;
  }
  return `${d}Z`;
}

/** A curved arrow around (cx, cy) at radius R from angle a0 to a1 (deg, counterclockwise from +x). */
function arcArrow(parent, cx, cy, R, a0, a1, color, head) {
  const p = (a) => [cx + R * Math.cos((a * Math.PI) / 180), cy - R * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return el("path", {
    d: `M${x0.toFixed(1)},${y0.toFixed(1)} A${R},${R} 0 0 ${a1 > a0 ? 0 : 1} ${x1.toFixed(1)},${y1.toFixed(1)}`,
    fill: "none", stroke: color, "stroke-width": 2.5, "marker-end": head,
  }, parent);
}

/**
 * Two meshing spur gears seen face on. The input gear (left, n1 teeth) turns counterclockwise
 * under the input torque, and the output gear (right, n2 teeth) turns clockwise and carries the load J.
 * Returns an <svg> with .update({ th1, w1, w2 }), where th1 is the input angle (rad).
 */
export function gearPair({ n1, n2, width = 640, height = 320, m = 6 } = {}) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = `A ${n1}-tooth input gear meshing with a ${n2}-tooth output gear that drives a load inertia`;
  const r1 = (m * n1) / 2, r2 = (m * n2) / 2, cy = 190;
  const span = r1 + r2 + (r1 + m) + (r2 + m);
  const cx1 = width / 2 - span / 2 + r1 + m, cx2 = cx1 + r1 + r2;
  const colors = [C.blue, C.orange];

  const gears = [[cx1, n1, r1], [cx2, n2, r2]].map(([cx, n, r], i) => {
    const g = el("g", {}, svg);
    el("path", { d: gearPath(n, m), fill: C.gold_light, stroke: colors[i], "stroke-width": 2, "stroke-linejoin": "round" }, g);
    const rb = r - 1.25 * m;
    // A painted stripe and the hub make the rotation easy to follow.
    el("line", { x1: 0, y1: 0, x2: rb - 3, y2: 0, stroke: colors[i], "stroke-width": 4, "stroke-linecap": "round" }, g);
    const hub = i === 1 ? Math.max(11, 0.55 * rb) : Math.min(9, 0.4 * rb);
    el("circle", { r: hub, fill: i === 1 ? C.navy : C.white, stroke: C.black, "stroke-width": 1.5 }, g);
    if (i === 1) mathText(g, 0, 1, "J", { size: Math.min(20, 1.2 * hub), color: C.white });
    else el("circle", { r: 2.5, fill: C.black }, g);
    return { g, cx, n };
  });

  // Direction arrows over the tops of the gears, in the plot colors.
  const heads = colors.map((c) => arrowMarker(svg, nextId("gear"), c));
  arcArrow(svg, cx1, cy, r1 + m + 12, 50, 130, colors[0], heads[0]);
  arcArrow(svg, cx2, cy, r2 + m + 12, 130, 50, colors[1], heads[1]);
  mathText(svg, cx1, cy - r1 - m - 30, "τ₁, ω₁", { size: 17, color: colors[0] });
  mathText(svg, cx2, cy - r2 - m - 30, "τ₂, ω₂", { size: 17, color: colors[1] });

  sansText(svg, 12, 18, "input gear", { size: 14, color: C.navy, weight: 700 });
  sansText(svg, 12, 38, `n₁ = ${n1} teeth`, { size: 14, color: C.navy });
  const read1 = sansText(svg, 12, 58, "", { size: 14, color: C.navy });
  sansText(svg, width - 12, 18, "output gear and load J", { anchor: "end", size: 14, color: C.navy, weight: 700 });
  sansText(svg, width - 12, 38, `n₂ = ${n2} teeth`, { anchor: "end", size: 14, color: C.navy });
  const read2 = sansText(svg, width - 12, 58, "", { anchor: "end", size: 14, color: C.navy });

  // The output gear has a gap, not a tooth, at the contact point (angle pi) when th1 = 0.
  const phase2 = Math.PI + Math.PI / n2;
  const deg = (a) => (a * 180) / Math.PI;
  svg.update = ({ th1 = 0, w1 = 0, w2 = 0 } = {}) => {
    const th2 = -(n1 / n2) * th1;
    gears[0].g.setAttribute("transform", `translate(${gears[0].cx.toFixed(2)},${cy}) rotate(${(-deg(th1)).toFixed(3)})`);
    gears[1].g.setAttribute("transform", `translate(${gears[1].cx.toFixed(2)},${cy}) rotate(${(-deg(phase2 + th2)).toFixed(3)})`);
    read1.textContent = `ω₁ = ${w1.toFixed(2)} rad/s`;
    read2.textContent = `ω₂ = ${w2.toFixed(2)} rad/s`;
  };
  svg.update({});
  return svg;
}

/**
 * Playback speed for the gear animation, slowed so that no more than about
 * 12 teeth pass the contact point each second (faster looks like the gears run backward).
 */
export function gearPlaybackSpeed(res, n1) {
  const teethPerSec = (n1 * Math.max(...res.w1)) / (2 * Math.PI);
  return Math.max(0.2, Math.min(1, 12 / Math.max(teethPerSec, 1e-9)));
}

// ---------------------------------------------------------------------------
// Block and tackle
// ---------------------------------------------------------------------------

/** Distance (m) the load rises before its pulleys reach the fixed pulleys. */
export const HOIST = { m2: 20, g: 9.81, rise: 1.2, pxPerM: 50 };

/**
 * A hanging mass m1 on the free end of a rope lifts a load m2 through a block and tackle
 * with N rope segments holding the load. The rope pays out N times as fast as the load rises,
 * so with ideal pulleys a2 = (N m1 - m2) g / (m2 + N^2 m1). The load stays on the ground when N m1 <= m2.
 */
export function hoistResponse({ N, m1, m2 = HOIST.m2, g = HOIST.g, rise = HOIST.rise, tMax = 8, n = 801 }) {
  const a2 = Math.max(0, ((N * m1 - m2) * g) / (m2 + N * N * m1));
  const lifts = a2 > 0;
  const tTop = lifts ? Math.sqrt((2 * rise) / a2) : Infinity;
  const tEnd = lifts ? Math.min(tTop, tMax) : 3;
  const t = linspace(0, tEnd, n);
  const x2 = t.map((ti) => 0.5 * a2 * ti * ti), v2 = t.map((ti) => a2 * ti);
  const T = lifts ? m1 * (g - N * a2) : m1 * g; // rope tension (N); at rest it equals the hanging weight
  return { t, x2, x1: x2.map((v) => N * v), v2, v1: v2.map((v) => N * v), a2, a1: N * a2, T, lifts, tTop, tEnd, N, m1, m2 };
}

/**
 * A block and tackle with N pulleys and N rope segments holding the load.
 * The load m2 sits on a ledge, and the hanging mass m1 hangs past the ledge's edge.
 * Returns an <svg> with .update({ x2 }), where x2 is the load's rise (m).
 */
export function hoistScene({ N, m1, width = 640, height = 410 } = {}) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = `A block and tackle with ${N} pulleys: a hanging mass lifts a load from a ledge`;
  const { pxPerM: S, rise } = HOIST;
  const R = 18, yBeam = 28, yF = 66, gap = 10, bracket = 24, boxH = 46, boxW = 44;
  const yMtop = yF + 2 * R + gap; // moving-pulley axle height when the load stops
  const yM0 = yMtop + rise * S; // ... and at the start
  const yLedge = yM0 + bracket + boxH;
  const x0 = 200;
  const fixed = (k) => (N % 2 === 0 ? k % 2 === 1 : k % 2 === 0);
  const xs = Array.from({ length: N }, (_, k) => x0 + (2 * k + 1) * R);
  const xFree = x0 + 2 * N * R;
  const movingX = xs.filter((_, k) => !fixed(k)).concat(N % 2 ? [x0] : []);
  const barL = Math.min(...movingX), barR = Math.max(...movingX), xLoad = (barL + barR) / 2;
  const h1 = 24 + 20 * Math.sqrt(Math.min(m1, 30) / 30), w1 = 30 + 10 * Math.sqrt(Math.min(m1, 30) / 30);
  const y1top0 = yF + R + 14;

  // Ceiling, ledge, and the floor of the drop below the ledge.
  const xEdge = xFree - w1 / 2 - 6, yPit = height - 10;
  el("rect", { x: 120, y: yBeam - 10, width: xFree + 60 - 120, height: 10, fill: C.gray_light, stroke: C.black, "stroke-width": 1.5 }, svg);
  hatch(svg, 120, yBeam - 10, xFree + 60, yBeam - 10, "above");
  el("rect", { x: 60, y: yLedge, width: xEdge - 60, height: height - yLedge, fill: C.gold_pale, stroke: "none" }, svg);
  el("path", { d: `M60,${yLedge} H${xEdge} V${height}`, fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  hatch(svg, 60, yLedge, xEdge, yLedge, "below");
  el("line", { x1: xEdge, y1: yPit, x2: xFree + 90, y2: yPit, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  hatch(svg, xEdge, yPit, xFree + 90, yPit, "below");
  el("line", { x1: xLoad - 70, y1: yMtop + bracket, x2: xFree + 20, y2: yMtop + bracket, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
  sansText(svg, xLoad - 74, yMtop + bracket, "stop", { anchor: "end", size: 13, color: C.gray });

  // Fixed pulleys hang from the beam.
  for (let k = 0; k < N; k++) if (fixed(k)) el("line", { x1: xs[k], y1: yBeam, x2: xs[k], y2: yF, stroke: C.black, "stroke-width": 3 }, svg);
  if (N % 2 === 0) el("circle", { cx: x0, cy: yBeam + 4, r: 3, fill: C.black }, svg);

  const rope = el("path", { fill: "none", stroke: C.navy, "stroke-width": 2, "stroke-linejoin": "round" }, svg);
  const block = el("g", {}, svg);
  el("line", { x1: barL - 6, y1: 0, x2: barR + 6, y2: 0, stroke: C.black, "stroke-width": 5, "stroke-linecap": "round" }, block);
  el("line", { x1: xLoad, y1: 0, x2: xLoad, y2: bracket, stroke: C.black, "stroke-width": 3 }, block);
  el("rect", { x: xLoad - boxW / 2, y: bracket, width: boxW, height: boxH, fill: C.gold_light, stroke: C.orange, "stroke-width": 3 }, block);
  mathText(block, xLoad, bracket + boxH / 2, "m₂", { size: 20 });

  const wheels = xs.map((x, k) => {
    const g = el("g", {}, fixed(k) ? svg : block);
    el("circle", { r: R, fill: C.gray_light, stroke: C.black, "stroke-width": 1.75 }, g);
    const spin = el("g", {}, g);
    for (const a of [0, 60, 120]) el("line", { x1: -(R - 4) * Math.cos((a * Math.PI) / 180), y1: -(R - 4) * Math.sin((a * Math.PI) / 180), x2: (R - 4) * Math.cos((a * Math.PI) / 180), y2: (R - 4) * Math.sin((a * Math.PI) / 180), stroke: C.gray, "stroke-width": 1.5 }, spin);
    el("circle", { r: 3.5, fill: C.white, stroke: C.black, "stroke-width": 1.5 }, g);
    g.setAttribute("transform", `translate(${x},${fixed(k) ? yF : 0})`);
    return spin;
  });

  const hang = el("g", {}, svg);
  el("rect", { x: xFree - w1 / 2, y: 0, width: w1, height: h1, fill: C.gold_light, stroke: C.blue, "stroke-width": 3 }, hang);
  mathText(hang, xFree, h1 / 2, "m₁", { size: 18 });

  const status = sansText(svg, 450, 110, "", { size: 15, weight: 700 });
  sansText(svg, 450, 134, `${N} rope segments`, { size: 14, color: C.navy });
  sansText(svg, 450, 154, "hold the load", { size: 14, color: C.navy });

  svg.update = ({ x2 = 0 } = {}) => {
    const yM = yM0 - x2 * S, y1 = y1top0 + N * x2 * S;
    block.setAttribute("transform", `translate(0,${yM.toFixed(2)})`);
    hang.setAttribute("transform", `translate(0,${y1.toFixed(2)})`);
    // Rope: anchor, then over each fixed pulley and under each moving one, then down to m1.
    let d = `M${x0},${N % 2 === 0 ? yBeam + 4 : yM}`;
    xs.forEach((x, k) => {
      const yc = fixed(k) ? yF : yM;
      d += ` L${x - R},${yc.toFixed(2)} A${R},${R} 0 0 ${fixed(k) ? 1 : 0} ${x + R},${yc.toFixed(2)}`;
    });
    d += ` L${xFree},${y1.toFixed(2)}`;
    rope.setAttribute("d", d);
    // Pulley k passes (k + 1) x2 of rope: fixed pulleys turn clockwise and moving ones counterclockwise.
    wheels.forEach((spin, k) => {
      const a = ((k + 1) * x2 * S) / R * (180 / Math.PI);
      spin.setAttribute("transform", `rotate(${(fixed(k) ? a : -a).toFixed(2)})`);
    });
  };
  svg.setStatus = (text, color) => { status.textContent = text; status.setAttribute("fill", color); };
  svg.update({});
  return svg;
}
