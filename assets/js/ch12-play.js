// Chapter 12 (Control): a Moon lander that the reader flies by hand or with a PD autopilot.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText } from "./me3017.js";
import { svgBox, button, holdButton, controlRow, note, slider, animator, keys, pathOf } from "./play.js";

export const LANDER = { g: 1.62, aMax: 5, h0: 60, v0: -6, fuel: 10, soft: 2, hard: 4 };

/** One step of the lander: thrust acceleration a (m/s^2) for dt seconds. Fuel is in seconds of full thrust. */
export function landerStep(s, a, dt) {
  const { g, aMax } = LANDER;
  const thrust = s.fuel > 0 ? Math.max(0, Math.min(aMax, a)) : 0;
  s.fuel = Math.max(0, s.fuel - (thrust / aMax) * dt);
  s.v += (thrust - g) * dt;
  s.h += s.v * dt;
  s.t += dt;
  s.a = thrust;
  return s;
}

/** The PD autopilot: thrust = -kp h - kd v, which aims for h = 0 and v = 0. */
export const pdThrust = (s, kp, kd) => -kp * s.h - kd * s.v;

/** Fly a whole landing with the autopilot (for testing and for the plan preview). */
export function simAutopilot(kp, kd, dt = 0.01) {
  const s = { h: LANDER.h0, v: LANDER.v0, fuel: LANDER.fuel, t: 0, a: 0 };
  while (s.h > 0 && s.t < 120) landerStep(s, pdThrust(s, kp, kd), dt);
  return s;
}

/** A touchdown speed as text. Just above the soft limit, round up to two decimals so it never reads as the limit itself. */
export const speedText = (v) => (v > LANDER.soft && Number(v.toFixed(1)) <= LANDER.soft ? (Math.ceil(v * 100) / 100).toFixed(2) : v.toFixed(1));

export function landerDemo({ width = 640, height = 330 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const { h0, aMax, soft, hard } = LANDER;

  // Scene: the lander descends over the Moon's surface; altitude scale on the left.
  const svg = svgBox(width, height, "A lander descending toward the Moon's surface, with its altitude, speed, and fuel");
  svg.classList.add("me-light-scene");   // a night sky and gray Moon in both themes
  const top = 24, ground = height - 40, hMax = 66;
  const Y = (h) => ground - ((ground - top) * h) / hMax;
  el("rect", { x: 0, y: 0, width, height, fill: C.navy }, svg); // full height, so the sky fills the dips in the surface
  for (let k = 0; k < 45; k++) {
    const x = (k * 137.5) % width, y = 6 + ((k * 61.8) % (ground - 30));
    el("circle", { cx: x, cy: y, r: k % 3 ? 0.9 : 1.4, fill: C.white, opacity: 0.7 }, svg);
  }
  el("path", { d: `M0,${ground} Q80,${ground - 8} 160,${ground - 2} T340,${ground} T520,${ground - 4} T${width},${ground} V${height} H0 Z`, fill: C.gray_light, stroke: C.gray, "stroke-width": 1.5 }, svg);
  for (const [cx, rx] of [[70, 22], [470, 30], [590, 14]]) el("ellipse", { cx, cy: ground + 16, rx, ry: 5, fill: C.gray, opacity: 0.35 }, svg);
  const landX = 330;
  // Altitude ruler.
  for (let h = 0; h <= 60; h += 10) {
    el("line", { x1: 34, y1: Y(h), x2: 42, y2: Y(h), stroke: C.white, "stroke-width": 1 }, svg);
    sansText(svg, 30, Y(h), `${h}`, { anchor: "end", size: 13, color: C.white });
  }
  sansText(svg, 12, top - 10, "altitude (m)", { size: 13, color: C.white });

  // The lander, drawn around its feet at (0, 0).
  const lander = el("g", {}, svg);
  const flame = el("path", { fill: C.orange, stroke: C.buzz_gold, "stroke-width": 1.5 }, lander);
  for (const sx of [-1, 1]) {
    el("line", { x1: sx * 10, y1: -14, x2: sx * 20, y2: 0, stroke: C.gold_light, "stroke-width": 2.5 }, lander);
    el("line", { x1: sx * 24, y1: 0, x2: sx * 16, y2: 0, stroke: C.gold_light, "stroke-width": 2.5 }, lander);
  }
  el("rect", { x: -15, y: -30, width: 30, height: 18, rx: 3, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, lander);
  el("path", { d: "M-9,-30 L-6,-40 H6 L9,-30 Z", fill: C.gold, stroke: C.black, "stroke-width": 1.5 }, lander);
  el("path", { d: "M-6,-12 L-8,-6 H8 L6,-12 Z", fill: C.gray, stroke: C.black, "stroke-width": 1 }, lander);
  const setFlame = (a) => {
    const L = 6 + 30 * (a / aMax);
    flame.setAttribute("d", a > 0.05 ? `M-6,-6 L0,${(-6 + L).toFixed(1)} L6,-6 Z` : "");
  };

  // Gauges.
  const readout = sansText(svg, width - 12, top - 4, "", { anchor: "end", size: 15, color: C.white });
  const readout2 = sansText(svg, width - 12, top + 18, "", { anchor: "end", size: 15, color: C.white });
  el("rect", { x: width - 152, y: top + 32, width: 140, height: 10, fill: "none", stroke: C.white, "stroke-width": 1 }, svg);
  const fuelBar = el("rect", { x: width - 152, y: top + 32, width: 140, height: 10, fill: C.buzz_gold }, svg);
  sansText(svg, width - 158, top + 37, "fuel", { anchor: "end", size: 13, color: C.white });
  const status = sansText(svg, width / 2, height - 14, "", { anchor: "middle", size: 17, weight: 700 });

  // Strip chart of vertical speed with the soft-landing band.
  const plot = svgBox(width, 150, "Vertical speed of the lander over time, with the band of safe touchdown speeds");
  const px0 = 54, px1 = width - 16, py0 = 12, py1 = 118, tMax = 40, vMin = -20, vMaxP = 4;
  const PX = (t) => px0 + ((px1 - px0) * Math.min(t, tMax)) / tMax, PY = (v) => py0 + ((py1 - py0) * (vMaxP - v)) / (vMaxP - vMin);
  el("rect", { x: px0, y: PY(0), width: px1 - px0, height: PY(-soft) - PY(0), fill: C.correct, opacity: 0.15 }, plot);
  for (const v of [0, -5, -10, -15, -20]) {
    el("line", { x1: px0, y1: PY(v), x2: px1, y2: PY(v), stroke: C.gray_light, "stroke-width": 1 }, plot);
    sansText(plot, px0 - 6, PY(v), `${v}`, { anchor: "end", size: 13, color: C.gray });
  }
  for (let t = 0; t <= tMax; t += 10) sansText(plot, PX(t), py1 + 14, `${t}`, { anchor: "middle", size: 13, color: C.gray });
  sansText(plot, px1, py1 + 28, "time (s)", { anchor: "end", size: 13, color: C.gray });
  sansText(plot, px0 + 8, PY(-soft) + 11, "safe touchdown speed", { size: 13, color: C.correct });
  el("text", { x: 14, y: (py0 + py1) / 2, transform: `rotate(-90 14 ${(py0 + py1) / 2})`, "text-anchor": "middle", "font-size": 15, fill: C.gray, "font-family": "Roboto, sans-serif" }, plot).textContent = "speed (m/s)";
  const trace = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2.5 }, plot);
  const ghost = el("path", { fill: "none", stroke: C.gray, "stroke-width": 1.5, "stroke-dasharray": "5,4" }, plot);

  // Controls.
  let mode = "manual", s, pts, lastRun = null, flying = false;
  const row = controlRow(root);
  const manualBtn = button(row, "Fly it yourself", () => setMode("manual"));
  const autoBtn = button(row, "Autopilot", () => setMode("auto"));
  button(row, "Restart", () => restart());
  // The engine fires while this button (or the space bar or up arrow) is held, and the first press starts the flight.
  let firing = false;
  const fireRow = controlRow(root); // moved under the scene below, within reach of a thumb
  const fire = holdButton(fireRow, "Fire engine", (down) => { firing = down; if (down) maybeStart(); });
  const tip = note(row, "");
  const gains = controlRow(root);
  const kpIn = slider(gains, "kp", { min: 0, max: 1, step: 0.01, value: 0.5, format: (v) => v.toFixed(2), onInput: () => restart() });
  const kdIn = slider(gains, "kd", { min: 0, max: 2, step: 0.05, value: 0.3, format: (v) => v.toFixed(2), onInput: () => restart() });
  const law = document.createElement("span");
  law.className = "me-play-note";
  law.textContent = "thrust = −kp·h − kd·v";
  gains.appendChild(law);

  const held = keys(root, (k) => { if (k === " " || k === "ArrowUp") maybeStart(); });
  function maybeStart() { if (mode === "manual" && !flying && s.h > 0 && s.t === 0) start(); }

  function setMode(m) {
    mode = m;
    manualBtn.classList.toggle("me-play-on", m === "manual");
    autoBtn.classList.toggle("me-play-on", m === "auto");
    gains.style.display = m === "auto" ? "" : "none";
    fireRow.style.display = m === "manual" ? "" : "none";
    tip.textContent = m === "manual" ? "Hold Fire engine to fire the engine, or click the scene and hold the space bar or the up arrow." : "Choose the gains. The autopilot starts a new flight whenever you change one.";
    lastRun = null;
    restart();
  }

  // The last finished landing stays on the chart as a dashed gray line for comparison.
  function restart() {
    ghost.setAttribute("d", lastRun ? pathOf(lastRun, PX, PY) : "");
    s = { h: h0, v: LANDER.v0, fuel: LANDER.fuel, t: 0, a: 0 };
    pts = [[0, s.v]];
    flying = mode === "auto";
    status.textContent = mode === "manual" ? "Fire the engine to start." : "";
    status.setAttribute("fill", C.navy);
    draw();
    if (flying) go();
  }

  function start() { flying = true; status.textContent = ""; go(); }

  function draw() {
    lander.setAttribute("transform", `translate(${landX},${Y(Math.max(0, s.h))})`);
    setFlame(s.a);
    readout.textContent = `altitude ${Math.max(0, s.h).toFixed(1)} m`;
    readout2.textContent = `speed ${Math.abs(s.v).toFixed(1)} m/s ${s.v < -0.05 ? "down" : s.v > 0.05 ? "up" : ""}`;
    fuelBar.setAttribute("width", (140 * s.fuel) / LANDER.fuel);
    trace.setAttribute("d", pathOf(pts, PX, PY));
  }

  function land() {
    flying = false;
    const v = -s.v;
    s.h = 0; s.a = 0;
    pts.push([s.t, s.v]);
    lastRun = pts.slice();
    if (v <= soft) { status.textContent = `Soft landing at ${v.toFixed(1)} m/s, with ${s.fuel.toFixed(1)} s of fuel left!`; status.setAttribute("fill", C.correct); }
    else if (v <= hard) { status.textContent = `Hard landing at ${speedText(v)} m/s: the legs bent.`; status.setAttribute("fill", C.gold_dark); }
    else { status.textContent = `Crash at ${v.toFixed(1)} m/s.`; status.setAttribute("fill", C.orange); }
  }

  const go = animator(svg, (dt) => {
    if (!flying) return false;
    const sub = 0.005;
    for (let k = 0; k < Math.round(dt / sub) && flying; k++) {
      const a = mode === "auto" ? pdThrust(s, kpIn.valueAsNumber, kdIn.valueAsNumber) : (firing || held.has(" ") || held.has("ArrowUp") ? aMax : 0);
      landerStep(s, a, sub);
      if (s.h <= 0) land();
      else if (s.t > 120) { flying = false; status.textContent = "Still hovering after two minutes."; }
    }
    if (s.t - pts[pts.length - 1][0] > 0.1) pts.push([s.t, s.v]);
    if (s.fuel <= 0 && flying) { status.textContent = "Out of fuel!"; status.setAttribute("fill", C.orange); }
    draw();
    return flying;
  });

  root.append(svg, fireRow, plot);
  setMode("manual");
  return root;
}
