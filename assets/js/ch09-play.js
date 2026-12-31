// Chapter 9 (Linearization): a car with true drag races its own linearized model.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText } from "./me3017.js";
import { svgBox, button, controlRow, note, slider, animator, pathOf } from "./play.js";

/**
 * Both cars obey v' = F/m - drag/m, with the engine force set for a cruise speed of 10 m/s.
 * The true drag is k v^2 (per unit mass); the model replaces it by its tangent line at v*.
 * k is large so that the speed settles within a few seconds.
 */
export const RACE = { k: 0.01, vCruise: 10, D: 200, tMax: 40 };
export const trueDrag = (v) => RACE.k * v * Math.abs(v);
export const linDrag = (v, vs) => RACE.k * (vs * vs + 2 * vs * (v - vs));

/** Race both cars from launch speed v0 and return their finishing times, for testing. */
export function raceTimes(v0, vs, dt = 1e-3) {
  const F = RACE.k * RACE.vCruise ** 2;
  const run = (drag) => {
    let x = 0, v = v0, t = 0;
    while (x < RACE.D && t < RACE.tMax) { v += (F - drag(v)) * dt; x += v * dt; t += dt; }
    return x >= RACE.D ? t : null;
  };
  return { real: run(trueDrag), model: run((v) => linDrag(v, vs)) };
}

export function raceDemo({ width = 640, height = 190 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const { k, vCruise, D, tMax } = RACE;
  const F = k * vCruise * vCruise;

  // Two lanes; the camera follows the leading car.
  const svg = svgBox(width, height, "A car with the true drag and a car with linearized drag racing side by side");
  svg.classList.add("me-panel");
  const S = 5.5, lanes = [70, 150], carScreen = 420;
  el("rect", { x: 0, y: 0, width, height, fill: C.white }, svg);
  for (const y of lanes) el("rect", { x: 0, y: y - 4, width, height: 26, fill: C.gray_light, opacity: 0.6 }, svg);
  const world = el("g", {}, svg);
  for (let x = 0; x <= D + 40; x += 20) {
    el("line", { x1: x * S, y1: 30, x2: x * S, y2: height - 10, stroke: C.gray_light, "stroke-width": 1 }, world);
    sansText(world, x * S + 3, height - 8, `${x} m`, { size: 13, color: C.gray });
  }
  for (let j = 0; j < 12; j++) el("rect", { x: D * S + (j % 2) * 6, y: 40 + j * 12, width: 6, height: 12, fill: C.black }, world);
  const makeCar = (stripe) => {
    const g = el("g", {}, world);
    el("path", { d: "M30,-8 L30,-22 L14,-22 L6,-36 L-16,-36 L-22,-22 L-30,-20 L-30,-8 Z", fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, g);
    el("line", { x1: -26, x2: 26, y1: -15, y2: -15, stroke: stripe, "stroke-width": 4, "stroke-linecap": "round" }, g);
    for (const x of [-17, 17]) el("circle", { cx: x, cy: -7, r: 7, fill: C.black }, g);
    return g;
  };
  const cars = [makeCar(C.navy), makeCar(C.orange)];
  const labels = [sansText(svg, 12, lanes[0] - 34, "", { size: 15, color: C.navy, weight: 700 }), sansText(svg, 12, lanes[1] - 34, "", { size: 15, color: C.orange, weight: 700 })];
  const status = sansText(svg, width - 12, 16, "", { anchor: "end", size: 16, weight: 700 });

  // Charts: speed over time (left), and the drag curve with its tangent line (right).
  const plot = svgBox(width, 180, "Speed of both cars over time, and the true drag curve with the tangent line used by the model");
  const ax0 = 50, ax1 = 360, y0 = 12, y1 = 140, vTop = 30, tTop = 25;
  const TX = (t) => ax0 + ((ax1 - ax0) * Math.min(t, tTop)) / tTop, VY = (v) => y1 - ((y1 - y0) * Math.max(0, Math.min(vTop, v))) / vTop;
  for (const v of [0, 10, 20, 30]) {
    el("line", { x1: ax0, y1: VY(v), x2: ax1, y2: VY(v), stroke: C.gray_light, "stroke-width": 1 }, plot);
    sansText(plot, ax0 - 6, VY(v), `${v}`, { anchor: "end", size: 13, color: C.gray });
  }
  for (let t = 0; t <= tTop; t += 5) sansText(plot, TX(t), y1 + 14, `${t}`, { anchor: "middle", size: 13, color: C.gray });
  sansText(plot, ax1, y1 + 30, "time (s)", { anchor: "end", size: 13, color: C.gray });
  el("text", { x: 14, y: (y0 + y1) / 2, transform: `rotate(-90 14 ${(y0 + y1) / 2})`, "text-anchor": "middle", "font-size": 15, fill: C.gray, "font-family": "Roboto, sans-serif" }, plot).textContent = "speed (m/s)";
  const speedLines = [C.navy, C.orange].map((col) => el("path", { fill: "none", stroke: col, "stroke-width": 2.2 }, plot));

  const bx0 = 410, bx1 = width - 14, dTop = 9;
  const BX = (v) => bx0 + ((bx1 - bx0) * v) / vTop, BY = (d) => y1 - ((y1 - y0) * Math.max(-1, Math.min(dTop, d))) / dTop;
  el("line", { x1: bx0, y1: BY(0), x2: bx1, y2: BY(0), stroke: C.gray, "stroke-width": 1 }, plot);
  for (const v of [0, 10, 20, 30]) sansText(plot, BX(v), y1 + 14, `${v}`, { anchor: "middle", size: 13, color: C.gray });
  sansText(plot, bx1, y1 + 30, "speed (m/s)", { anchor: "end", size: 13, color: C.gray });
  sansText(plot, bx0, y0 - 2, "drag per unit mass", { size: 13, color: C.gray });
  const curvePts = [];
  for (let v = 0; v <= vTop; v += 0.5) curvePts.push([v, trueDrag(v)]);
  el("path", { d: pathOf(curvePts, BX, BY), fill: "none", stroke: C.navy, "stroke-width": 2 }, plot);
  const tangent = el("path", { fill: "none", stroke: C.orange, "stroke-width": 2, "stroke-dasharray": "6,4" }, plot);
  const opDot = el("circle", { r: 5, fill: C.orange, stroke: C.black, "stroke-width": 1 }, plot);
  const thrustLine = el("line", { x1: bx0, x2: bx1, y1: BY(F), y2: BY(F), stroke: C.correct, "stroke-width": 1.5, "stroke-dasharray": "3,3" }, plot);
  sansText(plot, bx0 + 4, BY(F) - 8, "engine force", { size: 13, color: C.correct });

  // Controls.
  const row = controlRow(root);
  const v0In = slider(row, "launch speed (m/s)", { min: 0, max: 30, step: 0.5, value: 10, format: (v) => v.toFixed(1), onInput: () => restart() });
  const vsIn = slider(row, "linearize at v* (m/s)", { min: 1, max: 30, step: 0.5, value: 10, format: (v) => v.toFixed(1), onInput: () => restart() });
  const row2 = controlRow(root);
  button(row2, "Race again", () => restart());
  note(row2, `The engine force is the force needed to cruise at ${vCruise} m/s. The race is ${D} m and plays at twice real speed.`);

  let st, done;
  function restart() {
    const v0 = v0In.valueAsNumber, vs = vsIn.valueAsNumber;
    st = [{ x: 0, v: v0, fin: null, pts: [[0, v0]] }, { x: 0, v: v0, fin: null, pts: [[0, v0]] }];
    st.t = 0; done = false;
    const tl = [];
    for (let v = 0; v <= vTop; v += 1) tl.push([v, linDrag(v, vs)]);
    tangent.setAttribute("d", pathOf(tl, BX, BY));
    opDot.setAttribute("cx", BX(vs)); opDot.setAttribute("cy", BY(trueDrag(vs)));
    status.textContent = "";
    draw();
    go();
  }

  function draw() {
    const lead = Math.max(st[0].x, st[1].x);
    world.setAttribute("transform", `translate(${(carScreen - lead * S).toFixed(1)},0)`);
    st.forEach((c, i) => {
      cars[i].setAttribute("transform", `translate(${(c.x * S).toFixed(1)},${lanes[i] + 18})`);
      speedLines[i].setAttribute("d", pathOf(c.pts, TX, VY));
    });
    labels[0].textContent = `true drag: ${st[0].v.toFixed(1)} m/s${st[0].fin ? `, finished in ${st[0].fin.toFixed(2)} s` : ""}`;
    labels[1].textContent = `linearized model: ${st[1].v.toFixed(1)} m/s${st[1].fin ? `, finished in ${st[1].fin.toFixed(2)} s` : ""}`;
  }

  const go = animator(svg, (dt) => {
    if (done) return false;
    const vs = vsIn.valueAsNumber, sub = 0.002;
    for (let n = 0; n < Math.round((2 * dt) / sub); n++) {
      st.t += sub;
      st.forEach((c, i) => {
        if (c.fin !== null) return;
        const drag = i === 0 ? trueDrag(c.v) : linDrag(c.v, vs);
        c.v += (F - drag) * sub;
        c.x += c.v * sub;
        if (c.x >= D) c.fin = st.t;
        const last = c.pts[c.pts.length - 1];
        if (st.t - last[0] > 0.1) c.pts.push([st.t, c.v]);
      });
    }
    if ((st[0].fin !== null && st[1].fin !== null) || st.t > tMax) {
      done = true;
      if (st[0].fin !== null && st[1].fin !== null) {
        const d = st[1].fin - st[0].fin;
        status.textContent = Math.abs(d) < 0.05 ? "The model matched the real car!" : `The model finished ${Math.abs(d).toFixed(2)} s ${d < 0 ? "early" : "late"}.`;
        status.setAttribute("fill", Math.abs(d) < 0.2 ? C.correct : C.orange);
      } else { status.textContent = "A car never finished."; status.setAttribute("fill", C.orange); }
    }
    draw();
    return !done;
  });

  root.append(svg, plot);
  restart();
  return root;
}
