// Chapter 3 (Mechanical systems): a pickup truck carries a loose crate over rocks.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText } from "./me3017.js";
import { svgBox, button, controlRow, note, slider, checkbox, animator, pathOf } from "./play.js";

/**
 * Truck parameters (SI units). The body heaves (z) and pitches (th) on a spring and a damper at each axle.
 * Each axle's wheels are a mass mu on a tire spring kt. Positions xf, xr, xc are measured forward from the body's center.
 * The suspension compresses at most `stroke` from its unloaded length before it hits a bump stop.
 */
export const TRUCK = { g: 9.81, m: 1800, I: 1800 * 1.3 ** 2, mu: 120, kt: 300e3, xf: 1.6, xr: -1.6, xc: -1.5, stroke: 0.25, kStop: 1e6, wall: 0.25, L: 100, tGoal: 10 };

/** Rocks and dips: [center (m), height (m), width (m)], each a raised cosine. */
const ROCKS = [[12, 0.09, 2.6], [20, 0.16, 3.0], [27, 0.09, 1.8], [35, -0.12, 3.0], [44, 0.2, 3.4], [52, 0.13, 2.4], [56, 0.13, 2.4], [66, 0.21, 3.8], [76, -0.14, 2.6], [86, 0.17, 2.6]];
export function road(x) {
  let h = 0;
  for (const [c, a, w] of ROCKS) { const u = (x - c) / w; if (Math.abs(u) < 0.5) h += a * 0.5 * (1 + Math.cos(2 * Math.PI * u)); }
  return h;
}

export function truckState() {
  return { X: -6, z: 0, zd: 0, th: 0, thd: 0, wheels: [{ y: 0, yd: 0 }, { y: 0, yd: 0 }], crate: { on: true, y: 0, vy: 0, lost: false, fly: 0 }, t: 0, bumped: 0, bedAcc: 0 };
}

/** One step at speed v with axle stiffness k and damping b. Heights are measured from the static equilibrium. */
export function truckStep(s, { k, b, v }, dt) {
  const { g, m, I, mu, kt, xf, xr, xc, stroke, kStop, wall } = TRUCK;
  const sag = (m / 2) * g / k;
  let F = 0, M = 0;
  [xf, xr].forEach((xi, j) => {
    const W = s.wheels[j];
    const zi = s.z + xi * s.th, zid = s.zd + xi * s.thd;
    const comp = W.y - zi + sag; // compression from the unloaded length
    let fs = k * (W.y - zi) + b * (W.yd - zid);
    if (comp > stroke) { fs += kStop * (comp - stroke); s.bumped = 0.4; }
    W.ydd = (kt * (road(s.X + xi) - W.y) - fs) / mu;
    F += fs; M += xi * fs;
  });
  for (const W of s.wheels) { W.yd += W.ydd * dt; W.y += W.yd * dt; }
  const zdd = F / m, thdd = M / I;
  s.zd += zdd * dt; s.z += s.zd * dt; s.thd += thdd * dt; s.th += s.thd * dt;
  s.X += v * dt; s.t += dt; s.bumped = Math.max(0, s.bumped - dt);
  // The crate rides on the bed until the bed drops away faster than gravity can pull the crate down.
  const bed = s.z + xc * s.th, bedv = s.zd + xc * s.thd;
  s.bedAcc = zdd + xc * thdd;
  const cr = s.crate;
  if (cr.lost) { cr.vy -= g * dt; cr.y += cr.vy * dt; cr.dx -= 1.2 * v * dt; cr.spin += 200 * dt; }
  else if (cr.on) { cr.y = bed; cr.vy = bedv; if (s.bedAcc < -g) cr.on = false; }
  else {
    cr.vy -= g * dt; cr.y += cr.vy * dt;
    cr.fly = Math.max(cr.fly, cr.y - bed);
    if (cr.y - bed > wall) { cr.lost = true; cr.dx = 0; cr.spin = 0; }
    else if (cr.y <= bed) { cr.on = true; cr.y = bed; }
  }
  return s;
}

/** Drive the whole course and report whether the crate stayed on, for testing. */
export function driveCourse(k, b, v, dt = 5e-4) {
  const s = truckState();
  while (s.X < TRUCK.L && !s.crate.lost) truckStep(s, { k, b, v }, dt);
  return { lost: s.crate.lost, at: s.X, fly: s.crate.fly, time: s.t };
}

export function truckDemo({ width = 640, height = 250 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const { xf, xr, xc, L, tGoal, wall, m, g } = TRUCK;

  const svg = svgBox(width, height, "A pickup truck with a loose crate on its bed drives over rocks");
  svg.classList.add("me-panel");
  const S = 62, baseY = height - 40, carX = 300; // pixels per meter, road datum, truck's screen position
  el("rect", { x: 0, y: 0, width, height, fill: C.white }, svg);
  const ground = el("path", { fill: C.gold_pale, stroke: C.gold_dark, "stroke-width": 2 }, svg);
  const flag = el("g", {}, svg);
  el("line", { x1: 0, y1: 0, x2: 0, y2: -70, stroke: C.black, "stroke-width": 2 }, flag);
  el("path", { d: "M0,-70 H54 V-50 H0 Z", fill: C.correct }, flag);
  sansText(flag, 4, -60, "finish", { size: 13, color: C.white, weight: 700 });
  const startMark = el("line", { y1: 0, y2: -30, stroke: C.gray, "stroke-width": 2, "stroke-dasharray": "4,3" }, svg);

  // Suspension struts (drawn under the body), wheels, body, and crate.
  const wheels = [0, 1].map(() => {
    const w = el("g", {}, svg);
    el("circle", { r: 0.42 * S, fill: C.black }, w);
    el("circle", { r: 0.2 * S, fill: C.gray_light }, w);
    el("line", { x1: 0, y1: 0, x2: 0.2 * S, y2: 0, stroke: C.black, "stroke-width": 2 }, w);
    return w;
  });
  const body = el("g", {}, svg);
  // Body outline in meters relative to the center of mass (x forward, y up), drawn with y flipped.
  const outline = [[2.5, 0.15], [2.5, 0.75], [1.9, 0.85], [1.3, 1.55], [0.1, 1.55], [-0.1, 0.85], [-2.6, 0.85], [-2.6, 0.15]];
  el("path", { d: "M" + outline.map(([x, y]) => `${(x * S).toFixed(1)},${(-y * S).toFixed(1)}`).join("L") + "Z", fill: C.gold, stroke: C.black, "stroke-width": 1.5 }, body);
  el("path", { d: `M${1.2 * S},${-1.45 * S} H${0.25 * S} V${-0.95 * S} H${1.7 * S} Z`, fill: C.glass, stroke: C.black, "stroke-width": 1 }, body);
  // Bed walls, as tall as the wall height.
  el("rect", { x: -2.6 * S, y: -(0.85 + wall) * S, width: 0.08 * S, height: wall * S, fill: C.gold_dark }, body);
  el("rect", { x: -0.18 * S, y: -(0.85 + wall) * S, width: 0.08 * S, height: wall * S, fill: C.gold_dark }, body);
  // Spring and damper at each axle, drawn over the body so that they stay visible.
  const struts = [0, 1].map(() => ({ spring: el("path", { fill: "none", stroke: C.navy, "stroke-width": 2.5 }, svg), damper: el("line", { stroke: C.black, "stroke-width": 5 }, svg) }));
  const crate = el("g", {}, svg);
  el("rect", { x: -0.35 * S, y: -0.6 * S, width: 0.7 * S, height: 0.6 * S, fill: C.gold_light, stroke: C.gold_dark, "stroke-width": 2 }, crate);
  el("path", { d: `M${-0.35 * S},${-0.6 * S} L${0.35 * S},0 M${0.35 * S},${-0.6 * S} L${-0.35 * S},0`, stroke: C.gold_dark, "stroke-width": 1.5 }, crate);

  const status = sansText(svg, 16, 22, "", { size: 16, weight: 700 });
  const readR = sansText(svg, width - 16, 22, "", { anchor: "end", size: 15, color: C.black });
  const bumpText = sansText(svg, width - 16, 44, "", { anchor: "end", size: 15, color: C.orange, weight: 700 });

  // Chart: the bed's vertical acceleration under the crate, against distance.
  const plot = svgBox(width, 160, "Vertical acceleration of the truck bed under the crate, along the course");
  const px0 = 54, px1 = width - 16, py0 = 12, py1 = 120, aLo = -2, aHi = 2;
  const PX = (x) => px0 + ((px1 - px0) * Math.max(0, x)) / L, PY = (a) => py1 - ((py1 - py0) * (Math.max(aLo, Math.min(aHi, a)) - aLo)) / (aHi - aLo);
  el("rect", { x: px0, y: PY(-1), width: px1 - px0, height: PY(aLo) - PY(-1), fill: C.orange, opacity: 0.12 }, plot);
  for (const a of [-2, -1, 0, 1, 2]) {
    el("line", { x1: px0, y1: PY(a), x2: px1, y2: PY(a), stroke: a === -1 ? C.orange : C.gray_light, "stroke-width": a === -1 ? 2 : 1 }, plot);
    sansText(plot, px0 - 6, PY(a), `${a}`, { anchor: "end", size: 13, color: C.gray });
  }
  sansText(plot, px0 + 8, PY(-1) + 12, "below −1 g, the bed drops away and the crate flies", { size: 13, color: C.orange });
  for (let x = 0; x <= L; x += 20) sansText(plot, PX(x), py1 + 14, `${x}`, { anchor: "middle", size: 13, color: C.gray });
  sansText(plot, px1, py1 + 30, "distance (m)", { anchor: "end", size: 13, color: C.gray });
  el("text", { x: 14, y: (py0 + py1) / 2, transform: `rotate(-90 14 ${(py0 + py1) / 2})`, "text-anchor": "middle", "font-size": 15, fill: C.gray, "font-family": "Roboto, sans-serif" }, plot).textContent = "bed accel. (g)";
  const ghost = el("path", { fill: "none", stroke: C.gray, "stroke-width": 1.2, opacity: 0.7 }, plot);
  const trace = el("path", { fill: "none", stroke: C.blue, "stroke-width": 1.8 }, plot);

  // Controls.
  const row = controlRow(root);
  const kIn = slider(row, "spring k (kN/m)", { min: 40, max: 200, step: 5, value: 40, format: (v) => v.toFixed(0), onInput: () => restart() });
  const bIn = slider(row, "damper b (kN·s/m)", { min: 1, max: 16, step: 0.5, value: 2, format: (v) => v.toFixed(1), onInput: () => restart() });
  const vIn = slider(row, "speed (m/s)", { min: 3, max: 14, step: 0.5, value: 12, format: (v) => v.toFixed(1), onInput: () => restart() });
  const row2 = controlRow(root);
  button(row2, "Drive again", () => restart());
  const slowBox = checkbox(row2, "slow motion", false);
  note(row2, `Goal: deliver the crate ${L} m in ${tGoal} s or less. The spring and damper values are for each axle.`);

  let s, pts, lastPts = null, finished;
  function restart() {
    if (pts && pts.length > 10) lastPts = pts;
    s = truckState(); pts = []; finished = false;
    ghost.setAttribute("d", lastPts ? pathOf(lastPts, PX, PY) : "");
    status.textContent = "";
    draw();
    go();
  }

  function draw() {
    const toPx = (x, y) => [carX + (x - s.X) * S, baseY - y * S];
    // Road over the visible window.
    const xs = [];
    for (let px = -10; px <= width + 10; px += 6) { const x = s.X + (px - carX) / S; xs.push(`${px},${(baseY - road(x) * S).toFixed(1)}`); }
    ground.setAttribute("d", `M-10,${height + 5} L${xs.join("L")} L${width + 10},${height + 5} Z`);
    const [fx] = toPx(L, 0);
    flag.setAttribute("transform", `translate(${fx.toFixed(1)},${baseY - road(L) * S})`);
    const [sx] = toPx(0, 0);
    startMark.setAttribute("x1", sx); startMark.setAttribute("x2", sx); startMark.setAttribute("y1", baseY); startMark.setAttribute("y2", baseY - 30);
    // Body: center of mass at its static ride height, plus heave and pitch.
    const ride = 0.45;
    const [bx, by] = toPx(s.X, ride + s.z);
    body.setAttribute("transform", `translate(${bx.toFixed(1)},${by.toFixed(1)}) rotate(${(-s.th * 180 / Math.PI).toFixed(2)})`);
    [xf, xr].forEach((xi, j) => {
      const W = s.wheels[j];
      const [wx, wy] = toPx(s.X + xi, 0.42 + W.y);
      wheels[j].setAttribute("transform", `translate(${wx.toFixed(1)},${wy.toFixed(1)}) rotate(${((s.X / 0.42) * 180 / Math.PI) % 360})`);
      const [mx, my] = toPx(s.X + xi, ride + s.z + xi * s.th + 0.6);
      const n = 8, pts2 = [];
      for (let k = 0; k <= n; k++) { const f = k / n; pts2.push(`${(wx + (k % 2 ? 7 : -7) * (k > 0 && k < n ? 1 : 0)).toFixed(1)},${(wy + (my - wy) * f).toFixed(1)}`); }
      struts[j].spring.setAttribute("d", "M" + pts2.join("L"));
      Object.entries({ x1: wx + 12, x2: wx + 12, y1: wy, y2: (wy + my) / 2 }).forEach(([a, v]) => struts[j].damper.setAttribute(a, v));
    });
    // Crate: on the bed, in the air above it, or tumbling off the back.
    const cr = s.crate;
    const bedH = ride + 0.85;
    if (cr.lost) {
      const [cx, cy] = toPx(s.X + xc + cr.dx, Math.max(road(s.X + xc + cr.dx), bedH + cr.y));
      crate.setAttribute("transform", `translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${-cr.spin})`);
    } else {
      const [cx, cy] = toPx(s.X + xc, bedH + cr.y);
      crate.setAttribute("transform", `translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${(-s.th * 180 / Math.PI).toFixed(2)})`);
    }
    readR.textContent = `${Math.max(0, s.X).toFixed(0)} m, ${Math.max(0, s.t - 6 / vIn.valueAsNumber).toFixed(1)} s`;
    bumpText.textContent = s.bumped > 0 ? "bump stop!" : "";
    trace.setAttribute("d", pathOf(pts, PX, PY));
  }

  const go = animator(svg, (dt) => {
    if (finished) return false;
    const p = { k: 1000 * kIn.valueAsNumber, b: 1000 * bIn.valueAsNumber, v: vIn.valueAsNumber };
    const sub = 5e-4, n = Math.round(((slowBox.checked ? 0.25 : 1) * dt) / sub);
    for (let k = 0; k < n; k++) {
      truckStep(s, p, sub);
      if (s.X >= 0 && s.X <= L && (pts.length === 0 || s.X - pts[pts.length - 1][0] > 0.1)) pts.push([s.X, s.bedAcc / g]);
    }
    if (s.crate.lost && !status.textContent) { status.textContent = `The crate bounced off at ${s.X.toFixed(0)} m.`; status.setAttribute("fill", C.orange); }
    if (s.X >= L + 3 && !s.crate.lost) {
      finished = true;
      if (L / p.v > tGoal + 1e-6) { status.textContent = `Delivered, but it took ${(L / p.v).toFixed(1)} s. Go faster!`; status.setAttribute("fill", C.gold_dark); }
      else { status.textContent = `Delivered in ${(L / p.v).toFixed(1)} s with the crate on board!`; status.setAttribute("fill", C.correct); }
    }
    if (s.crate.lost && s.t > 30) finished = true;
    if (s.crate.lost && s.X > L + 3) finished = true;
    draw();
    return !finished;
  });

  root.append(svg, plot);
  restart();
  return root;
}
