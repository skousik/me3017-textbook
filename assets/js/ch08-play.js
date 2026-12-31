// Chapter 8 (Frequency response): walkers make a footbridge sway sideways.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText } from "./me3017.js";
import { svgBox, button, holdButton, controlRow, note, slider, checkbox, animator, keys, pathOf } from "./play.js";

/**
 * The bridge's first sideways mode: x'' + 2 zeta wn x' + wn^2 x = force / mass.
 * Each footstep pushes the deck sideways, alternately left and right, so the push repeats at half the step rate.
 * dv is the deck's change in speed (m/s) when all N walkers step together.
 */
export const BRIDGE = { fn: 1.0, zeta: 0.03, N: 24, dv: 0.045 };
const wn = 2 * Math.PI * BRIDGE.fn;

/** Advance the deck by dt with no force (exact solution of the damped oscillator). */
export function coast(s, dt) {
  const { zeta } = BRIDGE, wd = wn * Math.sqrt(1 - zeta * zeta), sg = zeta * wn;
  const e = Math.exp(-sg * dt), c = Math.cos(wd * dt), sn = Math.sin(wd * dt);
  const x = e * (s.x * c + ((s.v + sg * s.x) / wd) * sn);
  const v = e * (s.v * c - ((sg * s.v + wn * wn * s.x) / wd) * sn);
  s.x = x; s.v = v; s.t += dt;
  return s;
}

/** One footstep from the whole crowd. In step, every walker pushes the same way; out of step, each foot is random. */
export function footstep(s, inStep, rand = Math.random) {
  const { N, dv } = BRIDGE;
  s.side = -s.side;
  if (inStep) s.v += s.side * dv;
  else { let sum = 0; for (let k = 0; k < N; k++) sum += rand() < 0.5 ? -1 : 1; s.v += (sum / N) * dv; }
  return s;
}

/** Steady sway amplitude (m) when the crowd steps in time at a given step rate (steps/s), for testing and the curve. */
export function steadySway(rate, inStep = true) {
  const s = { x: 0, v: 0, t: 0, side: 1 };
  let amp = 0;
  for (let k = 0; k < 400; k++) {
    footstep(s, inStep);
    const T = 1 / rate, n = 20;
    for (let j = 0; j < n; j++) { coast(s, T / n); if (k > 300) amp = Math.max(amp, Math.abs(s.x)); }
  }
  return amp;
}

export function bridgeDemo({ width = 640, height = 250 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const { N, fn } = BRIDGE;

  // Scene: the bridge seen from above, over a river. The sway is drawn ten times larger than it is.
  const svg = svgBox(width, height, "A footbridge seen from above, swaying sideways as people walk across it");
  svg.classList.add("me-panel");
  const exag = 40, pxPerM = 11; // the deck is 4 m wide (44 px), and the sway is drawn 40 times larger
  el("rect", { x: 0, y: 0, width, height, fill: C.gold_pale }, svg);
  el("rect", { x: 0, y: 70, width, height: 130, fill: C.blue, opacity: 0.25 }, svg);
  const x0 = 40, x1 = width - 40, yc = 135, halfW = 22;
  for (const xa of [x0, x1]) el("rect", { x: xa - 14, y: yc - halfW - 12, width: 28, height: 2 * halfW + 24, fill: C.gray, stroke: C.black, "stroke-width": 1 }, svg);
  const deck = el("path", { fill: C.gray_light, stroke: C.black, "stroke-width": 1.5 }, svg);
  const rail = el("path", { fill: "none", stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "4,4" }, svg);
  const walkers = [];
  for (let k = 0; k < N; k++) walkers.push({ u: k / N, lane: ((k * 7) % 5) / 4 - 0.5, node: el("circle", { r: 4, fill: k % 3 ? C.navy : C.gold_dark }, svg) });
  const swayPx = (x) => x * pxPerM * exag;
  const shape = (u) => Math.sin(Math.PI * u);
  const status = sansText(svg, 16, 22, "", { size: 16, weight: 700 });
  const readL = sansText(svg, 16, 46, "", { size: 15, color: C.black });
  const readR = sansText(svg, width - 16, 22, "", { anchor: "end", size: 15, color: C.black });
  sansText(svg, width - 16, height - 14, "sway drawn 40 times larger", { anchor: "end", size: 13, color: C.gray });

  // Charts: sway over time (left) and the steady sway against step rate (right).
  const plot = svgBox(width, 170, "Bridge sway over the last 12 seconds, and the steady sway for each step rate");
  const ax0 = 50, ax1 = 380, by0 = 14, by1 = 130, span = 12, xMax = 0.12;
  const TY = (x) => (by0 + by1) / 2 - ((by1 - by0) / 2) * Math.max(-1, Math.min(1, x / xMax));
  for (const v of [-10, 0, 10]) {
    el("line", { x1: ax0, y1: TY(v / 100), x2: ax1, y2: TY(v / 100), stroke: C.gray_light, "stroke-width": 1 }, plot);
    sansText(plot, ax0 - 6, TY(v / 100), `${v}`, { anchor: "end", size: 13, color: C.gray });
  }
  el("text", { x: 15, y: (by0 + by1) / 2, transform: `rotate(-90 15 ${(by0 + by1) / 2})`, "text-anchor": "middle", "font-size": 15, fill: C.gray, "font-family": "Roboto, sans-serif" }, plot).textContent = "sway (cm)";
  sansText(plot, ax1, by1 + 16, "the last 12 seconds", { anchor: "end", size: 13, color: C.gray });
  const swayLine = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2 }, plot);

  const fx0 = 440, fx1 = width - 16, rMin = 1.4, rMax = 2.6;
  const FX = (r) => fx0 + ((fx1 - fx0) * (r - rMin)) / (rMax - rMin);
  const curve = [];
  for (let r = rMin; r <= rMax + 1e-9; r += 0.02) curve.push([r, steadySway(r)]);
  const aTop = Math.max(...curve.map((p) => p[1]));
  const FY = (a) => by1 - ((by1 - by0 - 14) * a) / aTop;
  el("line", { x1: fx0, y1: by1, x2: fx1, y2: by1, stroke: C.gray, "stroke-width": 1 }, plot);
  el("path", { d: pathOf(curve, FX, FY), fill: "none", stroke: C.gray, "stroke-width": 2 }, plot);
  for (const r of [1.5, 2, 2.5]) sansText(plot, FX(r), by1 + 14, `${r}`, { anchor: "middle", size: 13, color: C.gray });
  sansText(plot, fx1, by1 + 30, "steps per second", { anchor: "end", size: 13, color: C.gray });
  sansText(plot, fx0, by0 - 2, "steady sway, in step", { size: 13, color: C.gray });
  const rateDot = el("circle", { r: 6, fill: C.gold, stroke: C.black, "stroke-width": 1 }, plot);

  // Controls.
  const row = controlRow(root);
  let walking = false;
  const walkBtn = button(row, "Start walking", () => { walking = !walking; walkBtn.textContent = walking ? "Stop walking" : "Start walking"; walkBtn.classList.toggle("me-play-on", walking); nextStep = s.t; go(); });
  const rateIn = slider(row, "pace (steps/s)", { min: 1.4, max: 2.6, step: 0.05, value: 1.6, format: (v) => v.toFixed(2) });
  const inStepBox = checkbox(row, "walk in step", true);
  // Set the pace yourself: each press of Step (or the space bar) is one footstep of the crowd.
  const row2 = controlRow(root);
  holdButton(row2, "Step", (down) => { if (down) tapStep(); });
  note(row2, "Or tap Step in a steady rhythm to set the pace yourself. On a keyboard, click the bridge and tap the space bar.");

  const s = { x: 0, v: 0, t: 0, side: 1 };
  let nextStep = 0, taps = [], tapRate = null;
  const hist = [];
  keys(root, (k) => { if (k === " ") tapStep(); });
  function tapStep() {
    if (walking) { walking = false; walkBtn.textContent = "Start walking"; walkBtn.classList.remove("me-play-on"); }
    footstep(s, inStepBox.checked);
    taps.push(performance.now() / 1000); // the reader's rhythm, in real time even if the animation lags
    if (taps.length > 5) taps.shift();
    if (taps.length >= 3) tapRate = (taps.length - 1) / (taps[taps.length - 1] - taps[0]);
    advance();
    go();
  }

  let stepCount = 0;
  function advance() { stepCount++; walkers.forEach((w) => { w.u = (w.u + 0.008) % 1; }); }

  function draw() {
    const pts = [];
    for (let k = 0; k <= 40; k++) { const u = k / 40; pts.push([x0 + (x1 - x0) * u, yc - swayPx(s.x) * shape(u)]); }
    const top = pts.map(([px, py]) => `${px.toFixed(1)},${(py - halfW).toFixed(1)}`), bot = pts.map(([px, py]) => `${px.toFixed(1)},${(py + halfW).toFixed(1)}`).reverse();
    deck.setAttribute("d", `M${top.join("L")}L${bot.join("L")}Z`);
    rail.setAttribute("d", `M${pts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join("L")}`);
    walkers.forEach((w) => {
      const px = x0 + (x1 - x0) * w.u, py = yc - swayPx(s.x) * shape(w.u) + w.lane * 30;
      w.node.setAttribute("cx", px.toFixed(1)); w.node.setAttribute("cy", py.toFixed(1));
    });
    const amp = hist.length ? Math.max(...hist.filter((h) => h[0] > s.t - 3).map((h) => Math.abs(h[1]))) : 0;
    const rate = walking ? rateIn.valueAsNumber : tapRate;
    readL.textContent = rate ? `${rate.toFixed(2)} steps/s, so the sideways push repeats at ${(rate / 2).toFixed(2)} Hz` : "";
    readR.textContent = `sway ±${(100 * amp).toFixed(1)} cm`;
    if (amp > 0.07) { status.textContent = "The bridge is swaying hard! People grab the rails."; status.setAttribute("fill", C.orange); }
    else if (amp > 0.03) { status.textContent = "The deck sways noticeably."; status.setAttribute("fill", C.gold_dark); }
    else { status.textContent = "The bridge feels steady."; status.setAttribute("fill", C.correct); }
    swayLine.setAttribute("d", pathOf(hist, (t) => ax1 - ((ax1 - ax0) * (s.t - t)) / span, TY));
    rateDot.style.display = rate ? "" : "none";
    if (rate) {
      const r = Math.max(rMin, Math.min(rMax, rate));
      rateDot.setAttribute("cx", FX(r)); rateDot.setAttribute("cy", FY(Math.min(aTop, steadyAt(r))));
    }
  }
  const steadyAt = (r) => { const k = Math.round((r - rMin) / 0.02); return curve[Math.max(0, Math.min(curve.length - 1, k))][1]; };

  const sub = 0.002;
  const go = animator(svg, (dt) => {
    const n = Math.round(dt / sub);
    for (let k = 0; k < n; k++) {
      if (walking && s.t >= nextStep) { footstep(s, inStepBox.checked); advance(); nextStep += 1 / rateIn.valueAsNumber; }
      coast(s, sub);
      if (k % 10 === 0) hist.push([s.t, s.x]);
    }
    while (hist.length && hist[0][0] < s.t - span) hist.shift();
    draw();
    return walking || Math.abs(s.x) > 1e-4 || Math.abs(s.v) > 1e-4;
  });

  root.append(svg, plot);
  draw();
  return root;
}
