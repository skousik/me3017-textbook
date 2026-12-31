// Chapter 10 (Stability): balance a stick on your hand with the mouse, with an adjustable reaction delay.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText } from "./me3017.js";
import { svgBox, button, controlRow, note, slider, animator, svgPoint, pathOf } from "./play.js";

/**
 * A uniform stick of length L pivots on a hand that moves sideways with acceleration a:
 * theta'' = (3 / 2L) (g sin(theta) - a cos(theta)), with theta measured from upright.
 * Linearized about upright, its poles are at s = ±p with p = sqrt(3g / 2L).
 * The hand chases the mouse (delayed by T) like a stiff spring and damper.
 */
export const STICK = { g: 9.81, wHand: 25, zHand: 0.9, fall: Math.PI / 3, noise: 0.15 };
export const unstablePole = (L) => Math.sqrt((3 * STICK.g) / (2 * L));

export function stickStep(s, target, L, dt, kick = 0) {
  const { g, wHand, zHand } = STICK;
  const a = wHand * wHand * (target - s.x) - 2 * zHand * wHand * s.v;
  s.v += a * dt; s.x += s.v * dt;
  const thdd = (3 / (2 * L)) * (g * Math.sin(s.th) - a * Math.cos(s.th)) + kick;
  s.thd += thdd * dt; s.th += s.thd * dt; s.t += dt;
  return s;
}

export function broomDemo({ width = 640, height = 350 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const { fall, noise } = STICK;

  const svg = svgBox(width, height, "A broom balanced upright on the fingertip of a cartoon hand that follows the mouse");
  svg.classList.add("me-panel");
  const S = 62, floorY = height - 34, handY = floorY - 60, xMid = width / 2, xLim = (width / 2 - 30) / S;
  el("rect", { x: 0, y: 0, width, height, fill: C.white }, svg);
  el("rect", { x: 0, y: floorY, width, height: height - floorY, fill: C.gold_pale }, svg);
  const targetMark = el("path", { fill: C.gray_light, stroke: C.gray, "stroke-width": 1 }, svg);
  const ghostHand = el("circle", { r: 6, fill: "none", stroke: C.gray, "stroke-width": 1.5, "stroke-dasharray": "3,2" }, svg);
  const stick = el("line", { stroke: C.gold_dark, "stroke-width": 7, "stroke-linecap": "round" }, svg);
  const bristles = el("path", { fill: C.gold, stroke: C.gold_dark, "stroke-width": 1.5 }, svg);
  const bristleLines = el("path", { fill: "none", stroke: C.gold_dark, "stroke-width": 1, "stroke-linecap": "round" }, svg);
  const binding = el("path", { fill: C.gold_dark, stroke: "none" }, svg);
  // A cartoon raised hand (like the emoji), with the broom resting on the tip of its middle finger at (0, 0).
  // Each shape is drawn twice: a thick dark outline underneath, then the fill on top, so the outlines merge.
  const hand = el("g", {}, svg);
  const handShapes = [
    { tag: "rect", x: -13.5, y: 4, width: 8, height: 26, rx: 4 },   // index finger
    { tag: "rect", x: -4, y: 0, width: 8, height: 28, rx: 4 },      // middle finger, the pivot
    { tag: "rect", x: 5.5, y: 3, width: 8, height: 26, rx: 4 },     // ring finger
    { tag: "rect", x: 15, y: 10, width: 7, height: 20, rx: 3.5 },   // little finger
    { tag: "rect", x: -24, y: 14, width: 8, height: 24, rx: 4, transform: "rotate(-32 -16 36)" }, // thumb
    { tag: "rect", x: -15, y: 22, width: 37, height: 26, rx: 10 },  // palm
  ];
  for (const [stroke, sw] of [[C.black, 3], ["none", 0]]) {
    for (const { tag, ...a } of handShapes) el(tag, { ...a, fill: C.buzz_gold, stroke, "stroke-width": sw }, hand);
  }
  el("rect", { x: -11, y: 46, width: 29, height: 9, rx: 3, fill: C.cream, stroke: C.black, "stroke-width": 1.5 }, hand); // cuff
  el("path", { d: "M-9,30 Q-3,34 -4,43", fill: "none", stroke: C.black, "stroke-width": 1, "stroke-linecap": "round", opacity: 0.5 }, hand); // palm crease
  const status = sansText(svg, 14, 22, "", { size: 16, weight: 700 });
  const timeText = sansText(svg, width - 14, 22, "", { anchor: "end", size: 15, color: C.black });
  const poleText = sansText(svg, width - 14, 44, "", { anchor: "end", size: 15, color: C.gray });

  // Tilt over the last 10 seconds.
  const plot = svgBox(width, 120, "Tilt of the stick over the last 10 seconds");
  const px0 = 54, px1 = width - 16, py0 = 10, py1 = 96, span = 10, thMax = fall;
  const PY = (th) => (py0 + py1) / 2 - ((py1 - py0) / 2) * Math.max(-1, Math.min(1, th / thMax));
  for (const d of [-60, 0, 60]) {
    el("line", { x1: px0, y1: PY((d * Math.PI) / 180), x2: px1, y2: PY((d * Math.PI) / 180), stroke: d ? C.orange : C.gray_light, "stroke-width": d ? 1.5 : 1 }, plot);
    sansText(plot, px0 - 6, PY((d * Math.PI) / 180), `${d}°`, { anchor: "end", size: 13, color: C.gray });
  }
  sansText(plot, px1, py1 + 16, "the last 10 seconds", { anchor: "end", size: 13, color: C.gray });
  const tiltLine = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2 }, plot);

  // Controls.
  const row = controlRow(root);
  const LIn = slider(row, "stick length (m)", { min: 1, max: 4, step: 0.1, value: 3, format: (v) => v.toFixed(1), onInput: () => reset() });
  const TIn = slider(row, "extra delay (s)", { min: 0, max: 0.5, step: 0.01, value: 0, format: (v) => v.toFixed(2), onInput: () => reset() });
  const row2 = controlRow(root);
  button(row2, "Start", () => begin());
  note(row2, "Press Start, then move the mouse (or drag a finger) left and right over the scene to keep the broom up. The hand follows the mouse after the extra delay. Press the space bar or click the scene to restart.");

  let s, mouseX = 0, buf, running = false, best = 0, hist;
  svg.addEventListener("pointermove", (e) => { mouseX = Math.max(-xLim, Math.min(xLim, (svgPoint(svg, e).x - xMid) / S)); });
  svg.addEventListener("pointerdown", (e) => { root.focus({ preventScroll: true }); mouseX = Math.max(-xLim, Math.min(xLim, (svgPoint(svg, e).x - xMid) / S)); if (!running) begin(); });
  // The space bar restarts the run whenever focus is inside the demo (after clicking the scene or the Start button).
  // Keys typed into the sliders keep their usual behavior.
  root.tabIndex = 0;
  root.style.outline = "none";
  root.addEventListener("keydown", (e) => {
    if (e.key !== " " || e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    begin();
  });

  function reset() {
    running = false;
    s = { x: mouseX, v: 0, th: 0.03 * (Math.random() < 0.5 ? -1 : 1), thd: 0, t: 0 };
    buf = []; hist = [];
    const L = LIn.valueAsNumber, p = unstablePole(L);
    poleText.textContent = `unstable pole at s = +${p.toFixed(2)}`;
    status.textContent = "Press Start."; status.setAttribute("fill", C.black);
    draw();
  }
  function begin() { reset(); running = true; status.textContent = ""; go(); }

  function draw() {
    const L = LIn.valueAsNumber;
    const hx = xMid + s.x * S, tx = hx + Math.sin(s.th) * L * S, ty = handY - Math.cos(s.th) * L * S;
    hand.setAttribute("transform", `translate(${hx.toFixed(1)},${handY})`);
    stick.setAttribute("x1", hx); stick.setAttribute("y1", handY - 1); stick.setAttribute("x2", tx); stick.setAttribute("y2", ty);
    // Broom head at the top end.
    const ux = Math.sin(s.th), uy = -Math.cos(s.th), nx = -uy, ny = ux;
    const P = (a, b) => `${(tx + ux * a + nx * b).toFixed(1)},${(ty + uy * a + ny * b).toFixed(1)}`;
    bristles.setAttribute("d", `M${P(0, -8)}L${P(0, 8)}L${P(26, 18)}L${P(26, -18)}Z`);
    binding.setAttribute("d", `M${P(0, -8)}L${P(0, 8)}L${P(5, 10)}L${P(5, -10)}Z`);
    let lines = "";
    for (let i = -4; i <= 4; i++) lines += `M${P(7, i * 2)}L${P(26, i * 4.2)}`;
    bristleLines.setAttribute("d", lines);
    const mx = xMid + mouseX * S;
    targetMark.setAttribute("d", `M${mx - 7},${floorY} L${mx},${floorY - 10} L${mx + 7},${floorY} Z`);
    ghostHand.setAttribute("cx", mx); ghostHand.setAttribute("cy", handY);
    ghostHand.style.display = TIn.valueAsNumber > 0 ? "" : "none";
    timeText.textContent = `balanced ${s.t.toFixed(1)} s${best > 0 ? `, best ${best.toFixed(1)} s` : ""}`;
    tiltLine.setAttribute("d", pathOf(hist, (t) => px1 - ((px1 - px0) * (s.t - t)) / span, PY));
  }

  const go = animator(svg, (dt) => {
    if (!running) return false;
    const L = LIn.valueAsNumber, T = TIn.valueAsNumber, sub = 0.002;
    for (let k = 0; k < Math.round(dt / sub) && running; k++) {
      buf.push([s.t, mouseX]);
      while (buf.length > 1 && buf[1][0] <= s.t - T) buf.shift();
      stickStep(s, buf[0][1], L, sub, noise * (Math.random() - 0.5) * 2);
      if (k % 10 === 0) hist.push([s.t, s.th]);
      if (Math.abs(s.th) > fall) {
        running = false;
        best = Math.max(best, s.t);
        status.textContent = `It fell after ${s.t.toFixed(1)} s. Press the space bar or click the scene to try again.`;
        status.setAttribute("fill", C.orange);
      }
    }
    while (hist.length && hist[0][0] < s.t - span) hist.shift();
    draw();
    return running;
  });

  root.append(svg, plot);
  reset();
  return root;
}
