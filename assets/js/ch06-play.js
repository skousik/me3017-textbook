// Chapter 6 (Electrical systems): a small wind turbine lights a house through a capacitor, a resistor, and an inductor.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText } from "./me3017.js";
import { svgBox, button, controlRow, note, slider, animator, pathOf } from "./play.js";

/**
 * Turbine and circuit parameters (SI units).
 * The rotor turns a DC generator whose two-segment commutator gives e = K w |sin(theta)|.
 * A diode lets the generator charge the capacitor, and each lamp is a 12 V, 10 W resistor.
 */
export const TURBINE = { J: 0.5, a: 0.073, b: 0.126, K: 0.5, Ra: 0.3, Rlamp: 14.4, vMean: 8, tauW: 1.5 };

/** A seeded random number generator and a Gaussian sample from it. */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

/** Initial state: rotor angle th, speed w, lamp voltage v, wind speed vw, line current i, series-capacitor voltage vcs, parallel-inductor current ilp. */
export const turbineState = (seed = 3) => ({ th: 0, w: 26, v: 12, vw: TURBINE.vMean, e: 0, i: 0, vcs: 0, ilp: 0, t: 0, r: rng(seed) });

/**
 * One step of the turbine and its circuit.
 * The generator (emf e, resistance Ra) feeds the lamps through a diode.
 * parts.C, parts.R, and parts.L each have a value (F, ohm, H; 0 means the part is left out) and series = true or false.
 * A series part sits in the line between the generator and the lamps; a parallel part sits across the lamps.
 * Each step uses backward Euler companion models (a capacitor becomes a resistance dt/C, an inductor L/dt),
 * so it stays stable for any part values. Cap (F) is the older argument for a capacitor across the lamps.
 */
export function turbineStep(s, { n, sigma, parts = {}, Cap }, dt) {
  const { J, a, b, K, Ra, Rlamp, vMean, tauW } = TURBINE;
  if (Cap !== undefined && !parts.C) parts = { ...parts, C: { value: Cap, series: false } };
  const C = parts.C || { value: 0 }, R = parts.R || { value: 0 }, L = parts.L || { value: 0 };
  s.vw += (-(s.vw - vMean) / tauW) * dt + sigma * Math.sqrt((2 * dt) / tauW) * gauss(s.r);
  s.vw = Math.max(0, s.vw);
  s.e = K * s.w * Math.abs(Math.sin(s.th));

  // The line: a total resistance Rs and source Es from the generator and the series parts.
  let Rs = Ra, Es = s.e;
  if (R.series && R.value > 0) Rs += R.value;
  if (L.series && L.value > 0) { Rs += L.value / dt; Es += (L.value / dt) * s.i; }
  if (C.series && C.value > 0) { Rs += dt / C.value; Es -= s.vcs; }
  // The lamps' node: a total conductance G and a source Ih from the lamps and the parallel parts.
  let G = n / Rlamp, Ih = 0;
  if (!R.series && R.value > 0) G += 1 / R.value;
  if (!C.series && C.value > 0) { G += C.value / dt; Ih += (C.value / dt) * s.v; }
  if (!L.series && L.value > 0) { G += dt / L.value; Ih -= s.ilp; }

  let v = (Es / Rs + Ih) / (1 / Rs + G);
  let i = (Es - v) / Rs;
  if (i < 0) { i = 0; v = G > 1e-12 ? Ih / G : 0; } // the diode blocks current back into the generator

  s.vcs = C.series && C.value > 0 ? s.vcs + (dt * i) / C.value : 0;
  s.ilp = !L.series && L.value > 0 ? s.ilp + (dt * v) / L.value : 0;
  s.i = i;
  s.v = v;
  s.w = Math.max(0, s.w + ((a * s.vw * s.vw - b * s.w - K * i) / J) * dt);
  s.th += s.w * dt;
  s.t += dt;
  return s;
}

/** Flicker: the range of lamp brightness (power, v^2) over a window, as a fraction of its mean. */
export function flicker(vs) {
  const p = vs.map((v) => v * v);
  const m = p.reduce((s, x) => s + x, 0) / p.length;
  return m > 1e-6 ? (Math.max(...p) - Math.min(...p)) / m : 0;
}

/** Run for tEnd seconds and return the worst flicker over 0.5 s windows after the start-up, for testing. */
export function simTurbine({ n = 4, Cap = 1, sigma = 1, parts, tEnd = 20, dt = 1e-3, seed = 3 } = {}) {
  const s = turbineState(seed), vs = [];
  for (let k = 0; s.t < tEnd; k++) {
    turbineStep(s, parts ? { n, sigma, parts } : { n, Cap, sigma }, dt);
    if (s.t > 6) vs.push(s.v);
  }
  const win = Math.round(0.5 / dt);
  let worst = 0;
  for (let i = 0; i + win <= vs.length; i += win / 5) worst = Math.max(worst, flicker(vs.slice(i, i + win)));
  return { worst, vMean: vs.reduce((x, y) => x + y, 0) / vs.length, w: s.w };
}

export function turbineDemo({ width = 640, height = 300 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const LIMIT = 10; // percent

  const svg = svgBox(width, height, "A wind turbine in gusty wind that powers the lights of a house through a circuit of a capacitor, a resistor, and an inductor");
  svg.classList.add("me-light-scene");   // a night sky in both themes
  const ground = height - 34;
  el("rect", { x: 0, y: 0, width, height: ground, fill: C.navy }, svg);
  el("rect", { x: 0, y: ground, width, height: height - ground, fill: C.gray, opacity: 0.5 }, svg);

  // Wind streaks drift to the right at the wind speed.
  const streaks = [];
  for (let k = 0; k < 14; k++) {
    const y = 20 + ((k * 47) % 150), x = (k * 97) % width;
    streaks.push({ x, y, node: el("line", { y1: y, y2: y, stroke: C.white, "stroke-width": 1.5, opacity: 0.35, "stroke-linecap": "round" }, svg) });
  }

  // Turbine: tower, nacelle with the generator, and three blades.
  const hx = 150, hy = 92;
  el("path", { d: `M${hx - 5},${hy + 8} L${hx - 11},${ground} H${hx + 11} L${hx + 5},${hy + 8} Z`, fill: C.white, stroke: C.gray, "stroke-width": 1 }, svg);
  el("rect", { x: hx - 4, y: hy - 9, width: 34, height: 18, rx: 5, fill: C.white, stroke: C.gray, "stroke-width": 1 }, svg);
  sansText(svg, hx + 13, hy, "G", { anchor: "middle", size: 13, weight: 700 });
  const blades = el("g", {}, svg);
  for (let k = 0; k < 3; k++) {
    el("path", { d: "M0,0 C6,-10 5,-50 0,-70 C-3,-50 -4,-10 0,0 Z", fill: C.white, stroke: C.gray, "stroke-width": 1, transform: `rotate(${k * 120})` }, blades);
  }
  el("circle", { cx: hx, cy: hy, r: 6, fill: C.gold, stroke: C.black, "stroke-width": 1 }, svg);

  // The circuit: the line from the generator to the house, with slots for series parts on the line
  // and parallel parts dropped from the line to ground. It is redrawn whenever a part changes.
  const wireY = ground - 60, houseX = 460, lineX0 = hx + 46;
  el("path", { d: `M${hx + 30},${hy + 4} H${lineX0} V${wireY}`, fill: "none", stroke: C.gold_light, "stroke-width": 2 }, svg);
  const circuit = el("g", {}, svg);
  const SYMBOL = {
    R: "M-15,0 H-12 L-10,-6 L-6,6 L-2,-6 L2,6 L6,-6 L10,6 L12,0 H15",
    L: "M-15,0 H-12 a3,3 0 0 1 6,0 a3,3 0 0 1 6,0 a3,3 0 0 1 6,0 a3,3 0 0 1 6,0 H15",
    C: "M-15,0 H-4 M-4,-10 V10 M4,-10 V10 M4,0 H15",
  };
  const SERIES_X = { R: 225, L: 265, C: 305 }, PARALLEL_X = { C: 350, R: 390, L: 430 };
  const UNIT = { C: "F", R: "Ω", L: "H" };
  const fmtPart = (k, v) => `${k === "R" ? v.toFixed(1) : v.toFixed(2)} ${UNIT[k]}`;
  let drawnKey = "";
  function drawCircuit(parts) {
    const key = JSON.stringify(parts);
    if (key === drawnKey) return;
    drawnKey = key;
    circuit.replaceChildren();
    const wire = { fill: "none", stroke: C.gold_light, "stroke-width": 2 };
    // The line, broken where a series part sits.
    let d = `M${lineX0},${wireY}`;
    for (const k of ["R", "L", "C"]) {
      const p = parts[k];
      if (p.value > 0 && p.series) d += ` H${SERIES_X[k] - 15} M${SERIES_X[k] + 15},${wireY}`;
    }
    el("path", { d: `${d} H${houseX}`, ...wire }, circuit);
    for (const k of ["R", "L", "C"]) {
      const p = parts[k];
      if (!(p.value > 0)) continue;
      if (p.series) {
        el("path", { d: SYMBOL[k], ...wire, "stroke-width": k === "C" ? 3 : 2, transform: `translate(${SERIES_X[k]},${wireY})` }, circuit);
        sansText(circuit, SERIES_X[k], wireY - 18, fmtPart(k, p.value), { anchor: "middle", size: 12, color: C.white });
      } else {
        const x = PARALLEL_X[k];
        el("circle", { cx: x, cy: wireY, r: 3, fill: C.gold_light }, circuit);
        el("path", { d: `M${x},${wireY} V${wireY + 15} M${x},${wireY + 45} V${ground}`, ...wire }, circuit);
        el("path", { d: SYMBOL[k], ...wire, "stroke-width": k === "C" ? 3 : 2, transform: `translate(${x},${wireY + 30}) rotate(90)` }, circuit);
        sansText(circuit, x, ground + 14, fmtPart(k, p.value), { anchor: "middle", size: 12, color: C.navy });
      }
    }
  }

  // House with four windows; click a window to switch its lamp.
  const hw = 150, hh = 120, hyTop = ground - hh;
  el("path", { d: `M${houseX - 10},${hyTop} L${houseX + hw / 2},${hyTop - 54} L${houseX + hw + 10},${hyTop} Z`, fill: C.gold_dark, stroke: C.black, "stroke-width": 1.5 }, svg);
  el("rect", { x: houseX, y: hyTop, width: hw, height: hh, fill: C.cream, stroke: C.black, "stroke-width": 1.5 }, svg);
  el("rect", { x: houseX + hw / 2 - 14, y: ground - 44, width: 28, height: 44, fill: C.gold_dark, stroke: C.black, "stroke-width": 1 }, svg);
  const lampsOn = [true, true, true, true];
  const windows = [];
  [[houseX + 16, hyTop + 16], [houseX + hw - 64, hyTop + 16], [houseX + 16, hyTop + 64], [houseX + hw - 64, hyTop + 64]].forEach(([x, y], k) => {
    const g = el("g", { style: "cursor:pointer" }, svg);
    const pane = el("rect", { x, y, width: 48, height: 36, fill: C.gold, stroke: C.black, "stroke-width": 1.5 }, g);
    el("line", { x1: x + 24, y1: y, x2: x + 24, y2: y + 36, stroke: C.black, "stroke-width": 1 }, g);
    el("line", { x1: x, y1: y + 18, x2: x + 48, y2: y + 18, stroke: C.black, "stroke-width": 1 }, g);
    g.addEventListener("click", () => { lampsOn[k] = !lampsOn[k]; });
    windows.push(pane);
  });

  const readL = sansText(svg, 12, 18, "", { size: 15, color: C.white });
  const readL2 = sansText(svg, 12, 40, "", { size: 15, color: C.white });
  const readR = sansText(svg, width - 12, 18, "", { anchor: "end", size: 15, color: C.white });
  const status = sansText(svg, width - 12, 42, "", { anchor: "end", size: 16, weight: 700 });
  // The real rotor turns about four times a second, too fast to follow, so the blades are drawn slower.
  const SLOW = 16;
  sansText(svg, 12, ground + 14, `blades drawn ${SLOW} times slower`, { size: 12, color: C.navy });

  // Strip chart: the generator's voltage and the lamps' voltage over the last few seconds.
  const plot = svgBox(width, 160, "Generator voltage and lamp voltage over the last four seconds");
  const px0 = 54, px1 = width - 16, py0 = 14, py1 = 122, span = 4, vTop = 30;
  const PY = (v) => py1 - ((py1 - py0) * Math.min(v, vTop)) / vTop;
  for (const v of [0, 10, 20, 30]) {
    el("line", { x1: px0, y1: PY(v), x2: px1, y2: PY(v), stroke: C.gray_light, "stroke-width": 1 }, plot);
    sansText(plot, px0 - 6, PY(v), `${v}`, { anchor: "end", size: 13, color: C.gray });
  }
  el("text", { x: 14, y: (py0 + py1) / 2, transform: `rotate(-90 14 ${(py0 + py1) / 2})`, "text-anchor": "middle", "font-size": 13, fill: C.gray, "font-family": "Roboto, sans-serif" }, plot).textContent = "voltage (V)";
  sansText(plot, px1, py1 + 16, "the last 4 seconds", { anchor: "end", size: 13, color: C.gray });
  const eLine = el("path", { fill: "none", stroke: C.gray, "stroke-width": 1.2 }, plot);
  const vLine = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2.5 }, plot);
  // Legend.
  el("line", { x1: px0 + 8, y1: py1 + 30, x2: px0 + 30, y2: py1 + 30, stroke: C.gray, "stroke-width": 1.5 }, plot);
  sansText(plot, px0 + 36, py1 + 30, "generator voltage", { size: 13, color: C.gray });
  el("line", { x1: px0 + 180, y1: py1 + 30, x2: px0 + 202, y2: py1 + 30, stroke: C.blue, "stroke-width": 2.5 }, plot);
  sansText(plot, px0 + 208, py1 + 30, "lamp voltage", { size: 13, color: C.gray });

  // Controls: a slider for each part, and a choice of where it goes.
  const parts = { C: { value: 0, series: false }, R: { value: 0, series: true }, L: { value: 0, series: true } };
  function partRow(k, name, range) {
    const row = controlRow(root);
    slider(row, name, { ...range, value: 0, format: (v) => (v > 0 ? fmtPart(k, v) : "none"), onInput: (v) => { parts[k].value = v; } });
    const bS = button(row, "in series", () => set(true)), bP = button(row, "in parallel", () => set(false));
    function set(series) {
      parts[k].series = series;
      bS.classList.toggle("me-play-on", series);
      bP.classList.toggle("me-play-on", !series);
    }
    set(parts[k].series);
  }
  partRow("C", "capacitor", { min: 0, max: 3, step: 0.05 });
  partRow("R", "resistor", { min: 0, max: 20, step: 0.5 });
  partRow("L", "inductor", { min: 0, max: 2, step: 0.05 });
  const row = controlRow(root);
  const gustIn = slider(row, "gusts", { min: 0, max: 2, step: 0.1, value: 1, format: (v) => `±${v.toFixed(1)} m/s` });
  const row2 = controlRow(root);
  note(row2, "In series, a part sits in the line between the generator and the house; in parallel, it sits across the lamps. Click a window to switch its lamp on or off. The lights flicker when their brightness changes by more than 10% within half a second.");

  const s = turbineState();
  const fine = [], coarse = [];
  const sub = 1e-3;
  const go = animator(svg, (dt) => {
    const n = lampsOn.filter(Boolean).length;
    const sigma = gustIn.valueAsNumber;
    const steps = Math.round(dt / sub);
    for (let k = 0; k < steps; k++) {
      turbineStep(s, { n, sigma, parts }, sub);
      if (k % 5 === 0) fine.push(s.v);
      if (k % 10 === 0) coarse.push([s.t, s.e, s.v]);
    }
    while (fine.length > 100) fine.shift();
    while (coarse.length && coarse[0][0] < s.t - span) coarse.shift();

    // Scene.
    blades.setAttribute("transform", `translate(${hx},${hy}) rotate(${((s.th * 180) / Math.PI / SLOW) % 360})`);
    for (const st of streaks) {
      st.x = (st.x + s.vw * dt * 14) % (width + 60);
      st.node.setAttribute("x1", (st.x - 60).toFixed(1));
      st.node.setAttribute("x2", (st.x - 60 + 4 * s.vw).toFixed(1));
    }
    drawCircuit(parts);
    const bright = Math.min(1.6, (s.v / 12) ** 2);
    windows.forEach((w, k) => {
      w.setAttribute("fill", lampsOn[k] ? C.gold : C.navy);
      w.setAttribute("fill-opacity", lampsOn[k] ? (0.08 + 0.92 * Math.min(1, bright)).toFixed(2) : 1);
    });

    // Readouts.
    const pct = n > 0 && s.t > 1 ? Math.round(100 * flicker(fine)) : 0;
    readL.textContent = `wind ${s.vw.toFixed(1)} m/s`;
    readL2.textContent = `rotor ${((s.w * 60) / (2 * Math.PI)).toFixed(0)} rpm`;
    readR.textContent = `lamps ${n} on, ${s.v.toFixed(1)} V`;
    if (s.t < 1) status.textContent = "";
    else if (n === 0) { status.textContent = "All lamps off"; status.setAttribute("fill", C.white); }
    else if (pct <= LIMIT) { status.textContent = `Steady light: flicker ${pct}%`; status.setAttribute("fill", C.gold); }
    else { status.textContent = `Flickering: ${pct}%`; status.setAttribute("fill", C.orange); }

    // Chart.
    const PX = (t) => px1 - ((px1 - px0) * (s.t - t)) / span;
    eLine.setAttribute("d", pathOf(coarse.map((p) => [p[0], p[1]]), PX, PY));
    vLine.setAttribute("d", pathOf(coarse.map((p) => [p[0], p[2]]), PX, PY));
    return true;
  });

  root.append(svg, plot);
  go();
  return root;
}
