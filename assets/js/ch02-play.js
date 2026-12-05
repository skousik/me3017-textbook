// Chapter 2 (Laplace transform): fill a draining tank to a line and hold it there.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText } from "./me3017.js";
import { tankSchematic } from "./ch02.js";
import { svgBox, button, controlRow, note, slider, animator, keys, pathOf } from "./play.js";

/** Tank model q' = -c q + r, in liters and seconds, with the target band and the hold time. */
export const TANK = { c: 0.2, q0: 20, qMax: 100, target: 60, band: 3, hold: 5, rMax: 30, tEnd: 30 };

/**
 * The level for a two-step inflow plan (r1 until T1, then r2), as the sum of its three exponential pieces.
 * Returns [total, free response, first step, second step].
 */
export function planLevel(t, { r1, T1, r2 }) {
  const { c, q0 } = TANK;
  const free = q0 * Math.exp(-c * t);
  const step1 = (r1 / c) * (1 - Math.exp(-c * t));
  const step2 = t > T1 ? ((r2 - r1) / c) * (1 - Math.exp(-c * (t - T1))) : 0;
  return [free + step1 + step2, free, step1, step2];
}

/** When the level enters the band for good and stays for the hold time; null if it never does. */
export function holdTime(rows) {
  const { target, band, hold } = TANK;
  let enter = null;
  for (const [t, q] of rows) {
    if (Math.abs(q - target) <= band) { if (enter === null) enter = t; if (t - enter >= hold) return enter; }
    else enter = null;
  }
  return null;
}

export function tankDemo({ width = 640 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const { c, q0, qMax, target, band, hold, rMax, tEnd } = TANK;

  // The tank from Demo 2.2, with the target line drawn on it.
  const tank = tankSchematic({ width, height: 270 });
  const x0 = 220, x1 = 440, yTop = 70, yBot = 236, fullH = yBot - yTop - 8;
  const LY = (q) => yBot - (fullH * q) / qMax;
  el("rect", { x: x0, y: LY(target + band), width: x1 - x0, height: LY(target - band) - LY(target + band), fill: C.correct, opacity: 0.2 }, tank);
  el("line", { x1: x0 - 12, x2: x1 + 12, y1: LY(target), y2: LY(target), stroke: C.correct, "stroke-width": 2.5, "stroke-dasharray": "8,5" }, tank);
  sansText(tank, x0 - 16, LY(target), `${target} L`, { anchor: "end", size: 15, color: C.correct, weight: 700 });
  const valveText = sansText(tank, 70, 64, "", { size: 15, color: C.black });
  const status = sansText(tank, width - 12, 20, "", { anchor: "end", size: 16, weight: 700 });
  const clockText = sansText(tank, width - 12, 44, "", { anchor: "end", size: 15, color: C.black });

  // Level over time, with the target band and, for a plan, its three exponential pieces.
  const plot = svgBox(width, 180, "Water volume over time, with the target band and the pieces of the planned response");
  plot.style.overflow = "hidden";
  const px0 = 54, px1 = width - 16, py0 = 12, py1 = 140, yTopV = 110, yLoV = -40;
  const PX = (t) => px0 + ((px1 - px0) * t) / tEnd, PY = (q) => py1 - ((py1 - py0) * (q - yLoV)) / (yTopV - yLoV);
  el("rect", { x: px0, y: PY(target + band), width: px1 - px0, height: PY(target - band) - PY(target + band), fill: C.correct, opacity: 0.2 }, plot);
  for (const q of [-40, 0, 40, 80]) {
    el("line", { x1: px0, y1: PY(q), x2: px1, y2: PY(q), stroke: q === 0 ? C.gray : C.gray_light, "stroke-width": 1 }, plot);
    sansText(plot, px0 - 6, PY(q), `${q}`, { anchor: "end", size: 13, color: C.gray });
  }
  for (let t = 0; t <= tEnd; t += 5) sansText(plot, PX(t), py1 + 14, `${t}`, { anchor: "middle", size: 13, color: C.gray });
  sansText(plot, px1, py1 + 30, "time (s)", { anchor: "end", size: 13, color: C.gray });
  el("text", { x: 14, y: (py0 + py1) / 2, transform: `rotate(-90 14 ${(py0 + py1) / 2})`, "text-anchor": "middle", "font-size": 13, fill: C.gray, "font-family": "Roboto, sans-serif" }, plot).textContent = "volume (L)";
  const pieceColors = [C.gray, C.gold_dark, C.purple];
  const pieces = pieceColors.map((col) => el("path", { fill: "none", stroke: col, "stroke-width": 1.8, "stroke-dasharray": "5,4" }, plot));
  const pieceLabels = ["free draining", "first step", "second step"].map((txt, i) => sansText(plot, 0, 0, txt, { size: 13, color: pieceColors[i] }));
  const trace = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2.5 }, plot);

  // Controls.
  let mode = "hand";
  const row = controlRow(root);
  const handBtn = button(row, "By hand", () => setMode("hand"));
  const planBtn = button(row, "Plan two steps", () => setMode("plan"));
  button(row, "Restart", () => restart());
  const tip = note(row, "");
  const handRow = controlRow(root);
  const valveIn = slider(handRow, "valve (L/s)", { min: 0, max: rMax, step: 1, value: 0, format: (v) => v.toFixed(0) });
  const planRow = controlRow(root);
  const r1In = slider(planRow, "first inflow (L/s)", { min: 0, max: rMax, step: 1, value: 12, format: (v) => v.toFixed(0), onInput: () => restart() });
  const T1In = slider(planRow, "switch at (s)", { min: 0, max: 15, step: 0.1, value: 5, format: (v) => v.toFixed(1), onInput: () => restart() });
  const r2In = slider(planRow, "then (L/s)", { min: 0, max: rMax, step: 1, value: 12, format: (v) => v.toFixed(0), onInput: () => restart() });

  keys(root, (k) => {
    if (mode !== "hand") return;
    if (k === "ArrowUp") valveIn.set(Math.min(rMax, valveIn.valueAsNumber + 2));
    if (k === "ArrowDown") valveIn.set(Math.max(0, valveIn.valueAsNumber - 2));
  });

  let q, t, rows, done;
  const plan = () => ({ r1: r1In.valueAsNumber, T1: T1In.valueAsNumber, r2: r2In.valueAsNumber });

  function setMode(m) {
    mode = m;
    handBtn.classList.toggle("me-play-on", m === "hand");
    planBtn.classList.toggle("me-play-on", m === "plan");
    handRow.style.display = m === "hand" ? "" : "none";
    planRow.style.display = m === "plan" ? "" : "none";
    tip.textContent = m === "hand"
      ? "Drag the valve, or click the tank and use the up and down arrow keys. The clock starts when the valve opens."
      : "Set the two inflows and the switch time; the tank refills as soon as you change one.";
    restart();
  }

  function restart() {
    q = q0; t = 0; rows = [[0, q0]]; done = false;
    if (mode === "hand") valveIn.set(0);
    // In plan mode, draw the three pieces of the solution right away.
    const show = mode === "plan";
    const p = plan();
    pieces.forEach((path, i) => {
      const pts = [];
      for (let k = 0; k <= 300; k++) { const tt = (tEnd * k) / 300; pts.push([tt, planLevel(tt, p)[i + 1]]); }
      path.setAttribute("d", show ? pathOf(pts.map(([a, b]) => [a, Math.max(yLoV - 5, Math.min(yTopV + 5, b))]), PX, PY) : "");
      // Label each piece at a time where it is still on the chart.
      let tl = i === 2 ? Math.min(tEnd - 6, p.T1 + 4) : 10 + 6 * i;
      const inRange = (tt) => { const v = planLevel(tt, p)[i + 1]; return v > yLoV + 10 && v < yTopV - 10; };
      while (tl > 0.5 && !inRange(tl)) tl -= 0.25;
      const ql = planLevel(tl, p)[i + 1];
      pieceLabels[i].setAttribute("x", PX(tl) + 4); pieceLabels[i].setAttribute("y", PY(ql) - 9);
      pieceLabels[i].style.display = show && (i < 2 || p.r2 !== p.r1) ? "" : "none";
    });
    status.textContent = "";
    draw();
    go();
  }

  function inflow() {
    if (mode === "hand") return valveIn.valueAsNumber;
    const p = plan();
    return t < p.T1 ? p.r1 : p.r2;
  }

  function draw() {
    const r = inflow();
    tank.update({ q: Math.max(0, q), r, out: c * Math.max(0, q), qMax });
    valveText.textContent = `inflow ${r.toFixed(0)} L/s`;
    clockText.textContent = `t = ${t.toFixed(1)} s, ${Math.max(0, q).toFixed(1)} L`;
    trace.setAttribute("d", pathOf(rows, PX, PY));
  }

  const go = animator(tank, (dt) => {
    if (done) return false;
    if (mode === "hand" && t === 0 && valveIn.valueAsNumber === 0) { draw(); return true; } // the clock starts when the valve opens
    const speed = mode === "plan" ? 3 : 1, sub = 0.01;
    for (let k = 0; k < Math.round((speed * dt) / sub) && !done; k++) {
      q += (-c * q + inflow()) * sub;
      t += sub;
      if (q >= qMax) { q = qMax; done = true; status.textContent = "Overflow! The tank spilled."; status.setAttribute("fill", C.orange); }
      if (t - rows[rows.length - 1][0] >= 0.1) rows.push([t, q]);
      const th = holdTime(rows);
      if (!done && th !== null) { done = true; status.textContent = `Held the line! Reached it for good at ${th.toFixed(1)} s.`; status.setAttribute("fill", C.correct); }
      if (!done && t >= tEnd) { done = true; status.textContent = `Time is up: hold the level within ${band} L of the line for ${hold} s.`; status.setAttribute("fill", C.orange); }
    }
    draw();
    return !done;
  });

  root.append(tank, plot);
  setMode("hand");
  return root;
}
