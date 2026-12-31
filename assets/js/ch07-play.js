// Chapter 7 (Transient response): a rally car lands a jump, and the reader tunes its suspension.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText } from "./me3017.js";
import { svgBox, button, controlRow, note, slider, animator, pathOf } from "./play.js";

/** Suspension travel (m), bump-stop stiffness (as a natural frequency, rad/s), and the goals. */
export const JUMP = { g: 9.81, travel: 0.3, wStop: 60, vx: 12, gMax: 5, tsMax: 1, tEnd: 2.5 };

/**
 * The landing, as a quarter-car body on a wheel that stays on the ground.
 * x is the suspension's compression (m), zero when the car is in the air, and it obeys
 * x'' = g - 2 zeta wn x' - wn^2 x  (minus the bump stop's force past the travel).
 * The car's weight arrives suddenly at touchdown, which is a step input, and the car also lands at speed sqrt(2 g h).
 * Returns the time history [t, x, felt g] and the peak, the felt acceleration, and the 2% settling time.
 */
export function landing(wn, zeta, h, dt = 1e-3) {
  const { g, travel, wStop, tEnd } = JUMP;
  const xs = g / (wn * wn);
  let x = 0, v = Math.sqrt(2 * g * h), t = 0, peak = 0, tPeak = 0, gFelt = 0, bottomed = false, lastOut = 0;
  const rows = [[0, 0, 0]];
  while (t < tEnd - 1e-9) {
    for (let k = 0; k < 10; k++) {
      let F = wn * wn * x + 2 * zeta * wn * v;
      if (x > travel) { F += wStop * wStop * (x - travel); bottomed = true; }
      v += (g - F) * dt;
      x += v * dt;
      t += dt;
      if (x > peak) { peak = x; tPeak = t; }
      gFelt = Math.max(gFelt, F / g);
      if (Math.abs(x - xs) > 0.02 * xs) lastOut = t;
    }
    rows.push([t, x, F_(x, v)]);
  }
  function F_(x, v) { return (wn * wn * x + 2 * zeta * wn * v + (x > travel ? wStop * wStop * (x - travel) : 0)) / g; }
  return { rows, xs, peak, tPeak, gFelt, bottomed, ts: lastOut, settled: lastOut < tEnd - 0.3 };
}

/** The verdict on a landing, in order of how bad the problem is. */
export function verdict(r) {
  const { gMax, tsMax } = JUMP;
  if (r.bottomed) return { ok: false, text: "Bottomed out: the suspension hit its bump stop." };
  if (r.gFelt > gMax) return { ok: false, text: `Too harsh: the driver felt ${r.gFelt.toFixed(1)} g.` };
  if (!r.settled || r.ts > tsMax) return { ok: false, text: r.settled ? `Too bouncy: it took ${r.ts.toFixed(2)} s to settle.` : "Too bouncy: still bouncing." };
  return { ok: true, text: `Clean landing! Peak ${r.gFelt.toFixed(1)} g, settled in ${r.ts.toFixed(2)} s.` };
}

export function jumpDemo({ width = 640, height = 250 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const { g, travel, vx, tEnd } = JUMP;

  // Scene: the camera follows the car, so the ramp and the ground markers scroll past.
  const svg = svgBox(width, height, "A rally car drives off a ramp, flies, and lands on its suspension");
  svg.classList.add("me-panel");
  const S = 46, groundY = height - 46, carX = 250; // pixels per meter, ground line, car's screen position
  el("rect", { x: 0, y: 0, width, height: groundY, fill: C.white }, svg);
  el("rect", { x: 0, y: groundY, width, height: height - groundY, fill: C.gold_pale }, svg);
  el("line", { x1: 0, y1: groundY, x2: width, y2: groundY, stroke: C.gold_dark, "stroke-width": 2 }, svg);
  const world = el("g", {}, svg);
  const ramp = el("path", { fill: C.gold_light, stroke: C.gold_dark, "stroke-width": 1.5 }, world);
  for (let k = -20; k <= 60; k += 2) el("line", { x1: k * S, y1: groundY + 4, x2: k * S, y2: groundY + 14, stroke: C.gold_dark, "stroke-width": 1.5 }, world);

  // The car: two wheels, two shock absorbers, and a body that rides on them.
  const R = 0.33, L0 = 0.42; // wheel radius and the suspension's length in the air (m)
  const car = el("g", {}, svg);
  const shocks = [-1.25, 1.25].map((dx) => el("line", { stroke: C.gray, "stroke-width": 4 }, car));
  const body = el("g", { class: "me-light-scene" }, car);   // a navy car in both themes
  el("path", { d: `M${-2.15 * S},0 V${-0.42 * S} L${-1.5 * S},${-0.52 * S} L${-0.85 * S},${-1.0 * S} H${0.65 * S} L${1.35 * S},${-0.5 * S} L${2.15 * S},${-0.42 * S} V0 Z`, fill: C.navy, stroke: C.black, "stroke-width": 1.5 }, body);
  el("path", { d: `M${-0.72 * S},${-0.9 * S} H${-0.12 * S} V${-0.55 * S} H${-1.15 * S} Z M${0.02 * S},${-0.9 * S} H${0.58 * S} L${1.05 * S},${-0.55 * S} H${0.02 * S} Z`, fill: C.gray_light }, body);
  el("text", { x: 0.25 * S, y: -0.16 * S, "text-anchor": "middle", "font-size": 15, "font-weight": 700, fill: C.gold, "font-family": "Roboto, sans-serif" }, body).textContent = "3017";
  const wheels = [-1.25, 1.25].map((dx) => {
    const w = el("g", {}, car);
    el("circle", { r: R * S, fill: C.black }, w);
    el("circle", { r: R * S * 0.5, fill: C.gray_light }, w);
    el("line", { x1: 0, y1: 0, x2: R * S * 0.5, y2: 0, stroke: C.black, "stroke-width": 2 }, w);
    return { dx, w };
  });

  // Suspension gauge.
  const gx = width - 70, gy0 = 30, gh = 130;
  sansText(svg, gx + 12, gy0 - 14, "suspension", { anchor: "middle", size: 13, color: C.gray });
  el("rect", { x: gx, y: gy0, width: 24, height: gh, fill: "none", stroke: C.gray, "stroke-width": 1.5 }, svg);
  const gaugeFill = el("rect", { x: gx, width: 24, fill: C.blue }, svg);
  sansText(svg, gx - 6, gy0 + gh, "0", { anchor: "end", size: 13, color: C.gray });
  sansText(svg, gx - 6, gy0, `${travel * 100} cm`, { anchor: "end", size: 13, color: C.orange });
  el("line", { x1: gx - 4, y1: gy0, x2: gx + 28, y2: gy0, stroke: C.orange, "stroke-width": 3 }, svg);
  const status = sansText(svg, 16, 22, "", { size: 16, weight: 700 });

  // Strip chart of compression after touchdown, with the specifications marked.
  const plot = svgBox(width, 190, "Suspension compression after touchdown, with its final value, peak, settling band, and bump stop");
  const px0 = 54, px1 = width - 16, py0 = 14, py1 = 150, yLo = -0.15, yHi = 0.4;
  const PX = (t) => px0 + ((px1 - px0) * t) / tEnd, PY = (x) => py1 - ((py1 - py0) * (x - yLo)) / (yHi - yLo);
  const band = el("rect", { x: px0, width: px1 - px0, fill: C.correct, opacity: 0.18 }, plot);
  for (const x of [-0.1, 0, 0.1, 0.2, 0.3]) {
    el("line", { x1: px0, y1: PY(x), x2: px1, y2: PY(x), stroke: C.gray_light, "stroke-width": 1 }, plot);
    sansText(plot, px0 - 6, PY(x), `${Math.round(x * 100)}`, { anchor: "end", size: 13, color: C.gray });
  }
  for (let t = 0; t <= tEnd + 1e-9; t += 0.5) sansText(plot, PX(t), py1 + 14, `${t}`, { anchor: "middle", size: 13, color: C.gray });
  sansText(plot, px1, py1 + 30, "time after touchdown (s)", { anchor: "end", size: 13, color: C.gray });
  el("text", { x: 14, y: (py0 + py1) / 2, transform: `rotate(-90 14 ${(py0 + py1) / 2})`, "text-anchor": "middle", "font-size": 15, fill: C.gray, "font-family": "Roboto, sans-serif" }, plot).textContent = "compression (cm)";
  el("line", { x1: px0, y1: PY(travel), x2: px1, y2: PY(travel), stroke: C.orange, "stroke-width": 2 }, plot);
  sansText(plot, px1 - 4, PY(travel) - 9, "bump stop", { anchor: "end", size: 13, color: C.orange });
  const finalLine = el("line", { x1: px0, x2: px1, stroke: C.gray, "stroke-width": 1.5, "stroke-dasharray": "6,4" }, plot);
  const finalLabel = sansText(plot, px1 - 4, 0, "final value", { anchor: "end", size: 13, color: C.gray });
  const ghost = el("path", { fill: "none", stroke: C.gray, "stroke-width": 1.5, "stroke-dasharray": "4,4", opacity: 0.8 }, plot);
  const trace = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2.5 }, plot);
  const peakDot = el("circle", { r: 5, fill: C.gold, stroke: C.black, "stroke-width": 1 }, plot);
  const peakLabel = sansText(plot, 0, 0, "", { size: 13, color: C.black });
  const tsLine = el("line", { y1: py0, y2: py1, stroke: C.correct, "stroke-width": 2 }, plot);
  const tsLabel = sansText(plot, 0, py1 - 8, "", { size: 13, color: C.correct });

  // Controls.
  const row = controlRow(root);
  const wnIn = slider(row, "ωn (rad/s)", { min: 6, max: 15, step: 0.5, value: 8, format: (v) => v.toFixed(1), onInput: () => jump() });
  const zIn = slider(row, "ζ", { min: 0.1, max: 1.5, step: 0.05, value: 0.3, format: (v) => v.toFixed(2), onInput: () => jump() });
  const hIn = slider(row, "jump height (m)", { min: 0.3, max: 1, step: 0.05, value: 0.75, format: (v) => v.toFixed(2), onInput: () => jump() });
  const row2 = controlRow(root);
  button(row2, "Jump again", () => jump());
  note(row2, `Goal: stay off the bump stop, keep the driver under ${JUMP.gMax} g, and settle within 2% in under ${JUMP.tsMax} s. Plays at half speed.`);

  // A precomputed run: the approach, the ramp, the flight, and the landing.
  let run = null, lastRows = null, clock = 0;
  function plan() {
    const h = hIn.valueAsNumber, hl = h / 2, vy = Math.sqrt(g * h), Lr = (hl * vx) / vy;
    const tFlight = vy / g + Math.sqrt((2 * h) / g), tRamp = Lr / vx, tApp = 1.0;
    const land = landing(wnIn.valueAsNumber, zIn.valueAsNumber, h);
    return { h, hl, vy, Lr, tApp, tRamp, tFlight, tTouch: tApp + tRamp + tFlight, land };
  }
  // Car state at time t: position along the road, height of the wheels above the ground, compression.
  function stateAt(t) {
    const { hl, vy, Lr, tApp, tRamp, tTouch, land } = run;
    const x = vx * (t - tApp - tRamp); // zero at the ramp's lip
    if (t < tApp) return { x, y: 0, c: land.xs };
    if (t < tApp + tRamp) return { x, y: (hl * (x + Lr)) / Lr, c: land.xs };
    if (t < tTouch) { const tf = t - tApp - tRamp; return { x, y: hl + vy * tf - 0.5 * g * tf * tf, c: 0 }; }
    const k = Math.min(land.rows.length - 1, Math.round((t - tTouch) / 0.01));
    return { x, y: 0, c: land.rows[k][1] };
  }

  function draw() {
    const st = stateAt(clock), { land } = run;
    world.setAttribute("transform", `translate(${(carX - st.x * S).toFixed(1)},0)`);
    ramp.setAttribute("d", `M${-run.Lr * S},${groundY} L0,${groundY - run.hl * S} V${groundY} Z`);
    const wy = groundY - (st.y + R) * S, by = wy - (L0 - st.c) * S;
    car.setAttribute("transform", `translate(${carX},0)`);
    body.setAttribute("transform", `translate(0,${by.toFixed(1)})`);
    wheels.forEach(({ dx, w }) => w.setAttribute("transform", `translate(${dx * S},${wy.toFixed(1)}) rotate(${((st.x / R) * 180) / Math.PI})`));
    shocks.forEach((s, i) => { const dx = [-1.25, 1.25][i] * S; Object.entries({ x1: dx, x2: dx, y1: wy, y2: by }).forEach(([k, v]) => s.setAttribute(k, v)); });
    const cc = Math.max(0, Math.min(travel, st.c));
    gaugeFill.setAttribute("y", gy0 + gh * (1 - cc / travel));
    gaugeFill.setAttribute("height", (gh * cc) / travel);
    gaugeFill.setAttribute("fill", st.c >= travel ? C.orange : C.blue);
    // Chart: the trace so far, and the specifications once they are known.
    const tl = clock - run.tTouch;
    const shown = tl > 0 ? land.rows.filter((r) => r[0] <= tl) : [];
    trace.setAttribute("d", shown.length > 1 ? pathOf(shown, PX, PY) : "");
    const showPeak = tl > land.tPeak;
    peakDot.style.display = peakLabel.style.display = showPeak ? "" : "none";
    if (showPeak) {
      const os = (100 * (land.peak - land.xs)) / land.xs;
      peakDot.setAttribute("cx", PX(land.tPeak)); peakDot.setAttribute("cy", PY(land.peak));
      peakLabel.setAttribute("x", PX(land.tPeak) + 9); peakLabel.setAttribute("y", PY(land.peak) - 8);
      peakLabel.textContent = `peak ${(100 * land.peak).toFixed(0)} cm, overshoot ${os.toFixed(0)}%`;
    }
    const done = tl >= tEnd - 0.01;
    const showTs = done && land.settled;
    tsLine.style.display = tsLabel.style.display = showTs ? "" : "none";
    if (showTs) {
      tsLine.setAttribute("x1", PX(land.ts)); tsLine.setAttribute("x2", PX(land.ts));
      tsLabel.setAttribute("x", PX(land.ts) + 5); tsLabel.textContent = `settled at ${land.ts.toFixed(2)} s`;
    }
    if (done) {
      const v = verdict(land);
      status.textContent = v.text;
      status.setAttribute("fill", v.ok ? C.correct : C.orange);
    } else status.textContent = "";
  }

  function jump() {
    if (run && clock > run.tTouch) lastRows = run.land.rows;
    run = plan();
    clock = 0;
    const { xs } = run.land;
    band.setAttribute("y", PY(1.02 * xs)); band.setAttribute("height", PY(0.98 * xs) - PY(1.02 * xs));
    finalLine.setAttribute("y1", PY(xs)); finalLine.setAttribute("y2", PY(xs));
    finalLabel.setAttribute("y", PY(xs) + 11);
    ghost.setAttribute("d", lastRows ? pathOf(lastRows, PX, PY) : "");
    draw();
    go();
  }

  const go = animator(svg, (dt) => {
    clock = Math.min(clock + 0.5 * dt, run.tTouch + tEnd);
    draw();
    return clock < run.tTouch + tEnd;
  });

  root.append(svg, plot);
  jump();
  return root;
}
