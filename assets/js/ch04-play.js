// Chapter 4 (Transfer Functions): a plane flying through turbulence, modeled by the
// transfer function from vertical gust speed to the acceleration that passengers feel.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText, mathText, arrowMarker, nextId } from "./me3017.js";
import { svgBox, button, controlRow, slider, checkbox, animator, pathOf } from "./play.js";

// A gust w lifts the wing in proportion to w/V, so the plane's vertical acceleration is
// a = (c/m)(w - zdot), where c/m = rho V S CLa / (2 m) grows with airspeed V.
// Then A(s)/W(s) = (c/m) s / (s + c/m). Numbers are typical of a regional jet in cruise.
export const PLANE = { rho: 0.7, CLa: 5.5, wingLoading: 400, L: 300, tEnd: 30, tauAct: 0.08, spill: 0.3 * 9.81, cooldown: 1 };

export const gustRate = (V) => (PLANE.rho * V * PLANE.CLa) / (2 * PLANE.wingLoading);

/** Seeded normal random numbers, so "the same air" is the same on every run. */
function rng(seed) {
  let s = seed >>> 0;
  const u = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return () => Math.sqrt(-2 * Math.log(u() + 1e-12)) * Math.cos(2 * Math.PI * u());
}

/** Frozen turbulence along the flight path: vertical gust speed at every meter, with unit standard deviation. */
export function gustField(seed, length = 8000) {
  const n = rng(seed), a = Math.exp(-1 / PLANE.L), b = Math.sqrt(1 - a * a);
  const w = new Float64Array(length + 1);
  w[0] = n();
  for (let i = 1; i <= length; i++) w[i] = a * w[i - 1] + b * n();
  return w;
}

const gustAt = (field, x) => {
  const i = Math.min(field.length - 2, Math.floor(x)), f = x - i;
  return field[i] * (1 - f) + field[i + 1] * f;
};

/**
 * Fly the whole route. sigma is the gust intensity (m/s), k the gust-alleviation gain.
 * Rows are [t, w, a, zdot, spilled]. A spill is a rise of |a| past the spill limit;
 * the coffee needs a second to settle before it can spill again.
 */
export function flyThrough(field, { V, sigma, k = 0, dt = 0.005 }) {
  const r = gustRate(V);
  // Start in equilibrium with the first gust, so the flight does not begin with a jolt.
  const w0 = sigma * gustAt(field, 0);
  let y = w0, zd = (1 - k) * w0, spills = 0, last = -Infinity;
  const rows = [];
  for (let t = 0; t <= PLANE.tEnd + 1e-9; t += dt) {
    const w = sigma * gustAt(field, V * t);
    const a = r * (w - k * y - zd);
    const spilled = Math.abs(a) > PLANE.spill && t - last > PLANE.cooldown;
    if (spilled) { spills++; last = t; }
    rows.push([t, w, a, zd, spilled]);
    zd += a * dt;
    y += ((w - y) / PLANE.tauAct) * dt;
  }
  return { rows, spills };
}

export function turbulenceDemo({ width = 640 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";

  // Block diagram with the live transfer function.
  const bd = svgBox(width, 140, "Block diagram: the gust speed w passes through the aircraft's transfer function to give the passengers' acceleration a, with an optional gust-alleviation path");
  bd.classList.add("me-panel");
  const head = arrowMarker(bd, nextId("tb"));
  const arrow = (x1, y1, x2, y2, g = bd) => el("line", { x1, y1, x2, y2, stroke: C.black, "stroke-width": 1.75, "marker-end": head }, g);
  const y0 = 36, xs = 330, bx = 382, bw = 150, ab = [140, 300], ay = y0 + 58;
  mathText(bd, 20, y0, "w", { size: 22 });
  sansText(bd, 20, y0 + 22, "gust", { anchor: "middle", size: 13, color: C.gray });
  arrow(34, y0, xs - 10, y0);
  el("circle", { cx: xs, cy: y0, r: 9, fill: C.summer, stroke: C.black, "stroke-width": 1.75 }, bd);
  sansText(bd, xs - 16, y0 - 11, "+", { anchor: "middle", size: 15, color: C.black, weight: 700 });
  arrow(xs + 9, y0, bx, y0);
  el("rect", { x: bx, y: y0 - 26, width: bw, height: 52, fill: C.gold_light, stroke: C.black, "stroke-width": 1.75 }, bd);
  const tfText = el("text", { x: bx + bw / 2, y: y0 + 1, "text-anchor": "middle", "dominant-baseline": "middle", "font-size": 18, "font-family": '"Latin Modern Math", "STIX Two Math", serif', fill: C.black }, bd);
  sansText(bd, bx + bw / 2, y0 + 40, "aircraft", { anchor: "middle", size: 13, color: C.gray });
  arrow(bx + bw, y0, 596, y0);
  mathText(bd, 610, y0, "a", { size: 22 });
  sansText(bd, 636, y0 + 22, "felt in cabin", { anchor: "end", size: 13, color: C.gray });
  const alleviation = el("g", {}, bd);
  el("circle", { cx: 90, cy: y0, r: 3, fill: C.black }, alleviation);
  el("path", { d: `M90,${y0} V${ay} H${ab[0] - 2}`, fill: "none", stroke: C.black, "stroke-width": 1.75 }, alleviation);
  el("rect", { x: ab[0], y: ay - 19, width: ab[1] - ab[0], height: 38, fill: C.gold_pale, stroke: C.black, "stroke-width": 1.75 }, alleviation);
  const kText = el("text", { x: (ab[0] + ab[1]) / 2, y: ay + 1, "text-anchor": "middle", "dominant-baseline": "middle", "font-size": 16, "font-family": '"Latin Modern Math", "STIX Two Math", serif', fill: C.black }, alleviation);
  el("path", { d: `M${ab[1]},${ay} H${xs} V${y0 + 22}`, fill: "none", stroke: C.black, "stroke-width": 1.75 }, alleviation);
  arrow(xs, y0 + 22, xs, y0 + 10, alleviation);
  sansText(alleviation, xs + 11, y0 + 20, "−", { anchor: "middle", size: 15, color: C.black, weight: 700 });
  sansText(alleviation, (ab[0] + ab[1]) / 2, ay + 32, "gust alleviation (flaps)", { anchor: "middle", size: 13, color: C.gray });

  // Scene: the plane in the sky, with the cabin's coffee cup.
  const H = 190;
  const scene = svgBox(width, H, "A plane flying through bumpy air, and a cup of coffee in its cabin");
  scene.classList.add("me-panel");
  el("rect", { x: 0, y: 0, width, height: H, fill: C.white }, scene);
  const clouds = el("g", {}, scene);
  const cloudXs = [40, 200, 330, 470, 600, 760];
  const cloudEls = cloudXs.map((x, i) => {
    const g = el("g", {}, clouds);
    const cy = 30 + ((i * 53) % 110);
    for (const [dx, dy, r] of [[0, 0, 14], [14, -6, 12], [26, 0, 11], [12, 5, 12]]) el("circle", { cx: dx, cy: cy + dy, r, fill: C.gray_light, opacity: 0.7 }, g);
    return { g, x };
  });
  const plane = el("g", {}, scene);
  el("path", { d: "M-70,0 Q-72,-9 -56,-10 L52,-10 Q70,-9 76,0 Q70,8 52,9 L-56,9 Q-72,9 -70,0 Z", fill: C.gold_light, stroke: C.black, "stroke-width": 1.75 }, plane);
  el("path", { d: "M-58,-9 L-74,-34 L-62,-34 L-40,-9 Z", fill: C.gold, stroke: C.black, "stroke-width": 1.5 }, plane);
  el("path", { d: "M-6,2 L-26,26 L-10,26 L18,2 Z", fill: C.gold, stroke: C.black, "stroke-width": 1.5 }, plane);
  for (let i = 0; i < 8; i++) el("circle", { cx: -40 + 11 * i, cy: -3, r: 2.4, fill: C.navy }, plane);
  el("path", { d: "M60,-8 Q70,-6 74,-1 L60,-1 Z", fill: C.navy }, plane);
  // Coffee cup inset.
  const cupX = width - 92, cupY = 112;
  el("rect", { x: cupX - 64, y: 24, width: 140, height: 152, rx: 6, fill: C.cream, stroke: C.gray_light, "stroke-width": 1 }, scene);
  sansText(scene, cupX + 6, 40, "in the cabin", { anchor: "middle", size: 13, color: C.gray });
  const liquid = el("path", { fill: C.gold_dark }, scene);
  el("path", { d: `M${cupX - 26},${cupY - 30} L${cupX - 20},${cupY + 26} H${cupX + 20} L${cupX + 26},${cupY - 30}`, fill: "none", stroke: C.black, "stroke-width": 2.5, "stroke-linejoin": "round" }, scene);
  el("path", { d: `M${cupX + 24},${cupY - 18} q16,4 12,18 q-3,10 -14,10`, fill: "none", stroke: C.black, "stroke-width": 2.5 }, scene);
  el("line", { x1: cupX - 40, y1: cupY + 28, x2: cupX + 46, y2: cupY + 28, stroke: C.gray, "stroke-width": 2 }, scene);
  const drops = el("g", {}, scene);
  const spillText = sansText(scene, cupX + 6, 162, "", { anchor: "middle", size: 14, weight: 700 });
  const status = sansText(scene, 12, 18, "", { size: 16, weight: 700 });

  // Strip charts of w and a over the last 10 s.
  const P = svgBox(width, 170, "Gust speed and cabin acceleration over the last 10 seconds, with the spill limits marked");
  const win = 10, px0 = 56, px1 = width - 14;
  const PX = (t, tNow) => px1 - ((px1 - px0) * (tNow - t)) / win;
  const band = (y0p, y1p, lim, label, color, unit) => {
    const Yp = (v) => (y0p + y1p) / 2 - ((y1p - y0p) / 2) * (v / lim);
    el("line", { x1: px0, y1: Yp(0), x2: px1, y2: Yp(0), stroke: C.gray_light, "stroke-width": 1 }, P);
    sansText(P, px0 - 6, (y0p + y1p) / 2, label, { anchor: "end", size: 15, color });
    sansText(P, px0 - 6, (y0p + y1p) / 2 + 16, unit, { anchor: "end", size: 12, color: C.gray });
    return Yp;
  };
  const Yw = band(8, 68, 10, "w", C.blue, "m/s");
  const Ya = band(90, 160, 6, "a", C.orange, "m/s²");
  for (const sgn of [1, -1]) el("line", { x1: px0, y1: Ya(sgn * PLANE.spill), x2: px1, y2: Ya(sgn * PLANE.spill), stroke: C.orange, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, P);
  sansText(P, px1, Ya(PLANE.spill) - 7, "spill limit, 0.3 g", { anchor: "end", size: 12, color: C.orange });
  const wPath = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2 }, P);
  const aPath = el("path", { fill: "none", stroke: C.orange, "stroke-width": 2 }, P);

  // Controls.
  const row = controlRow(root);
  const vIn = slider(row, "airspeed", { min: 100, max: 250, step: 5, value: 230, format: (v) => `${v} m/s`, onInput: () => fly() });
  const sIn = slider(row, "turbulence", { min: 0.5, max: 4, step: 0.25, value: 2, format: (v) => `σ = ${v.toFixed(2)} m/s`, onInput: () => fly() });
  const row2 = controlRow(root);
  const gla = checkbox(row2, "gust alleviation", false, () => fly());
  const kIn = slider(row2, "alleviation gain", { min: 0, max: 1, step: 0.05, value: 0.6, format: (v) => v.toFixed(2), onInput: () => { if (gla.checked) fly(); } });
  button(row2, "Fly again", () => fly());
  button(row2, "New air", () => { seed += 1; field = gustField(seed); fly(); });

  let seed = 7, field = gustField(seed), run = null, tNow = 0, iDrawn = 0, spillsSoFar = 0, dropT = -1;

  function fly() {
    const V = vIn.valueAsNumber, k = gla.checked ? kIn.valueAsNumber : 0;
    run = flyThrough(field, { V, sigma: sIn.valueAsNumber, k });
    const r = gustRate(V);
    tfText.textContent = `${r.toFixed(2)} s / (s + ${r.toFixed(2)})`;
    kText.textContent = `${k.toFixed(2)} / (${PLANE.tauAct} s + 1)`;
    alleviation.setAttribute("opacity", gla.checked ? 1 : 0.25);
    tNow = 0; iDrawn = 0; spillsSoFar = 0; dropT = -1;
    status.textContent = ""; drops.replaceChildren();
    go();
  }

  function frame() {
    const rows = run.rows, dt = rows[1][0] - rows[0][0];
    const i = Math.min(rows.length - 1, Math.round(tNow / dt));
    const [, , a] = rows[i];
    // Count spills between the last drawn row and this one.
    for (let j = iDrawn + 1; j <= i; j++) if (rows[j][4]) { spillsSoFar++; dropT = tNow; }
    iDrawn = i;
    // Plane height follows the integrated vertical speed, exaggerated for the picture.
    let z = 0;
    for (let j = Math.max(0, i - 400); j <= i; j++) z += rows[j][3] * dt;
    plane.setAttribute("transform", `translate(${width / 2 - 80},${H / 2 + 10 - Math.max(-60, Math.min(60, 12 * z))}) rotate(${Math.max(-8, Math.min(8, -rows[i][3] * 1.5))})`);
    const V = vIn.valueAsNumber;
    for (const c of cloudEls) {
      c.x -= (V / 230) * 4;
      if (c.x < -60) c.x += 800;
      c.g.setAttribute("transform", `translate(${c.x},0)`);
    }
    // Coffee surface tilts and slops with the acceleration.
    const tilt = Math.max(-14, Math.min(14, a * 4)), lvl = cupY - 14 - Math.max(-6, Math.min(10, -a * 2.5));
    liquid.setAttribute("d", `M${cupX - 23},${lvl + tilt} L${cupX + 23},${lvl - tilt} L${cupX + 20},${cupY + 26} H${cupX - 20} Z`);
    if (dropT >= 0 && tNow - dropT < 0.6) {
      drops.replaceChildren();
      const s = (tNow - dropT) / 0.6;
      for (const dx of [-30, 30]) el("circle", { cx: cupX + dx * (1 + s), cy: cupY - 34 + 60 * s * s, r: 3.5, fill: C.gold_dark }, drops);
    } else drops.replaceChildren();
    spillText.textContent = `spills: ${spillsSoFar}`;
    spillText.setAttribute("fill", spillsSoFar ? C.orange : C.correct);
    // Charts.
    const j0 = Math.max(0, Math.round((tNow - win) / dt));
    const seg = rows.slice(j0, i + 1).filter((_, k) => k % 4 === 0);
    wPath.setAttribute("d", pathOf(seg.map((q) => [q[0], q[1]]), (t) => PX(t, Math.max(win, tNow)), Yw));
    aPath.setAttribute("d", pathOf(seg.map((q) => [q[0], Math.max(-6.5, Math.min(6.5, q[2]))]), (t) => PX(t, Math.max(win, tNow)), Ya));
    if (i === rows.length - 1) {
      status.textContent = run.spills === 0 ? "Smooth flight: no coffee spilled!" : `Flight over: the coffee spilled ${run.spills} time${run.spills > 1 ? "s" : ""}.`;
      status.setAttribute("fill", run.spills === 0 ? C.correct : C.orange);
      return false;
    }
    return true;
  }

  const go = animator(scene, (dt) => {
    if (!run) return false;
    tNow += dt;
    return frame();
  });

  root.append(bd, scene, P);
  fly();
  return root;
}
