// Chapter 1 (Introduction): three playable demos for the systems in Section 1.1.
// A planar quadrotor that flies to a clicked point, a car that drift-parks,
// and a two-link arm that picks up a box and drops it into a basket.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText, arrowMarker, nextId, hatch } from "./me3017.js";
import { svgBox, svgPoint, button, controlRow, animator } from "./play.js";

// ---------------------------------------------------------------------------
// Drone: minimum-jerk trajectories (Mueller, Hehn, and D'Andrea, IROS 2013)
// tracked by a cascaded PD controller on a planar quadrotor.
// ---------------------------------------------------------------------------

/**
 * Minimum-jerk motion along one axis from (p0, v0, a0) to rest at pf in time T.
 * Returns the coefficients of Mueller et al.'s closed-form solution, eq. (20).
 */
export function minJerkAxis(p0, v0, a0, pf, T) {
  const dp = pf - p0 - v0 * T - 0.5 * a0 * T * T, dv = -v0 - a0 * T, da = -a0;
  const T2 = T * T, T3 = T2 * T, T4 = T3 * T, T5 = T4 * T;
  return {
    p0, v0, a0, pf, T,
    al: (720 * dp - 360 * T * dv + 60 * T2 * da) / T5,
    be: (-360 * T * dp + 168 * T2 * dv - 24 * T3 * da) / T5,
    ga: (60 * T2 * dp - 24 * T3 * dv + 3 * T4 * da) / T5,
  };
}

/** Position, velocity, and acceleration of a minimum-jerk axis at time t. */
export function evalAxis(c, t) {
  if (t >= c.T) return [c.pf, 0, 0];
  const { al, be, ga, a0, v0, p0 } = c;
  return [
    al / 120 * t ** 5 + be / 24 * t ** 4 + ga / 6 * t ** 3 + a0 / 2 * t * t + v0 * t + p0,
    al / 24 * t ** 4 + be / 6 * t ** 3 + ga / 2 * t * t + a0 * t + v0,
    al / 6 * t ** 3 + be / 2 * t * t + ga * t + a0,
  ];
}

const DRONE = { m: 1, J: 0.02, l: 0.2, g: 9.81, fMax: 9.81 };

/**
 * Plan a minimum-jerk flight from state s to rest at (xf, yf). The planner tries
 * durations from short to long and keeps the first one whose total thrust and tilt
 * stay within the drone's limits and that stays above the ground.
 */
export function planFlight(s, xf, yf) {
  const { m, g, fMax } = DRONE;
  for (let T = 0.6; T <= 8; T += 0.1) {
    const cx = minJerkAxis(s.x, s.vx, s.ax, xf, T), cy = minJerkAxis(s.y, s.vy, s.ay, yf, T);
    let ok = true;
    for (let k = 0; k <= 40 && ok; k++) {
      const t = (T * k) / 40;
      const [, , ax] = evalAxis(cx, t), [y, , ay] = evalAxis(cy, t);
      const fx = ax, fy = ay + g;
      const thrust = m * Math.hypot(fx, fy);
      if (thrust > 0.7 * 2 * fMax || fy < 0.3 * g || Math.abs(Math.atan2(fx, fy)) > (35 * Math.PI) / 180 || y < 0.35) ok = false;
    }
    if (ok) return { cx, cy, T };
  }
  return null;
}

/**
 * The drone, seen from the side, in body coordinates: the rotor arm lies on the
 * x-axis, centered on the origin, with the rotors on top. k scales the drawing
 * but not the line widths. Returns the x-coordinates of the two rotors.
 */
export function droneShape(g, k = 1) {
  const half = DRONE.l * 60 * 1.6 * k;   // the demo's 60 px per meter, with the arm drawn 1.6 times long
  el("line", { x1: -half, y1: 0, x2: half, y2: 0, stroke: C.black, "stroke-width": 4 }, g);
  for (const sx of [-1, 1]) {
    el("line", { x1: sx * half, y1: 0, x2: sx * half, y2: -7 * k, stroke: C.black, "stroke-width": 3.4 }, g);
    el("ellipse", { cx: sx * half, cy: -9 * k, rx: 13 * k, ry: 3 * k, fill: C.gold_light, stroke: C.black, "stroke-width": 2 }, g);
  }
  el("rect", { x: -11 * k, y: -5 * k, width: 22 * k, height: 12 * k, rx: 3 * k, fill: C.gold_light, stroke: C.black, "stroke-width": 2.4 }, g);
  return [-half, half];
}

export function droneDemo({ width = 640, height = 360 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const { m, J, l, g, fMax } = DRONE;
  const W = 10, H = 5.4, s = 60, ox = 20, oy = height - 26;
  const X = (x) => ox + s * x, Y = (y) => oy - s * y;
  const svg = svgBox(width, height, "A drone, seen from the side, that flies to the point you click and holds its position there");
  svg.classList.add("me-panel");
  svg.style.cursor = "crosshair";
  const head = arrowMarker(svg, nextId("drn"), C.navy);
  const windHead = arrowMarker(svg, nextId("wnd"), C.blue);

  // Sky, light grid, and ground.
  const sky = el("rect", { x: X(0), y: Y(H), width: s * W, height: s * H, fill: C.white }, svg);
  for (let i = 1; i < W; i++) el("line", { x1: X(i), y1: Y(0), x2: X(i), y2: Y(H), stroke: C.gray_light, "stroke-width": 0.75 }, svg);
  for (let j = 1; j < H; j++) el("line", { x1: X(0), y1: Y(j), x2: X(W), y2: Y(j), stroke: C.gray_light, "stroke-width": 0.75 }, svg);
  el("line", { x1: X(0), y1: Y(0), x2: X(W), y2: Y(0), stroke: C.black, "stroke-width": 2 }, svg);
  hatch(svg, X(0), Y(0), X(W), Y(0), "below", 12, 8);
  sansText(svg, X(W), Y(0) + 17, "grid spacing 1 m", { anchor: "end", size: 13, color: C.gray });

  const plan = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2, "stroke-dasharray": "6,5" }, svg);
  const trail = el("path", { fill: "none", stroke: C.gray, "stroke-width": 1.75 }, svg);
  const target = el("g", { opacity: 0 }, svg);
  el("circle", { cx: 0, cy: 0, r: 7, fill: "none", stroke: C.orange, "stroke-width": 2 }, target);
  el("path", { d: "M-11,0 H11 M0,-11 V11", stroke: C.orange, "stroke-width": 1.5 }, target);
  const wind = el("g", { opacity: 0 }, svg);

  // The drone, drawn in body coordinates (pixels) and placed by a transform.
  const body = el("g", {}, svg), k = 1.35;
  const thr = [0, 1].map(() => el("line", { stroke: C.navy, "stroke-width": 2.5 * k, "marker-end": head }, body));
  const rotorX = droneShape(body, k);
  const readout = sansText(svg, X(0) + 8, Y(H) + 14, "", { size: 14, color: C.navy });

  // State: position, tilt (counterclockwise positive), velocities, and the
  // current acceleration, which the planner needs as its initial condition.
  let st, ref, tRef, trailPts, gustT, settle;
  function reset() {
    st = { x: 2, y: 1.5, th: 0, vx: 0, vy: 0, w: 0, ax: 0, ay: 0, f1: (m * g) / 2, f2: (m * g) / 2 };
    ref = { cx: minJerkAxis(2, 0, 0, 2, 1), cy: minJerkAxis(1.5, 0, 0, 1.5, 1), T: 1 };
    tRef = 1; trailPts = []; gustT = -1; settle = 0;
    plan.setAttribute("d", ""); target.setAttribute("opacity", 0);
    draw();
  }

  function controlForces(wx) {
    const [xr, vxr, axr] = evalAxis(ref.cx, tRef), [yr, vyr, ayr] = evalAxis(ref.cy, tRef);
    // Outer loop: the force the drone needs to follow the reference.
    const Fx = m * (axr + 6 * (xr - st.x) + 4.5 * (vxr - st.vx)) - wx;
    const Fy = m * (ayr + 6 * (yr - st.y) + 4.5 * (vyr - st.vy) + g);
    const lim = (35 * Math.PI) / 180;
    const thDes = Math.max(-lim, Math.min(lim, Math.atan2(-Fx, Fy)));
    const T = Math.max(0, -Fx * Math.sin(st.th) + Fy * Math.cos(st.th));
    // Inner loop: tilt the drone toward the direction of the needed force.
    const tau = J * (200 * (thDes - st.th) - 24 * st.w);
    const clamp = (f) => Math.max(0, Math.min(fMax, f));
    return [clamp((T - tau / l) / 2), clamp((T + tau / l) / 2)];
  }

  function physics(dt) {
    const gusting = gustT >= 0 && gustT < 0.8;
    const wx = gusting ? 6 : 0;
    const sub = 0.001;
    for (let k = 0; k < Math.round(dt / sub); k++) {
      if (k % 5 === 0) [st.f1, st.f2] = controlForces(wx);   // controller runs at 200 Hz
      const T = st.f1 + st.f2, tau = (st.f2 - st.f1) * l;
      st.ax = (-T * Math.sin(st.th) + wx) / m;
      st.ay = (T * Math.cos(st.th)) / m - g;
      st.vx += st.ax * sub; st.vy += st.ay * sub; st.w += (tau / J) * sub;
      st.x += st.vx * sub; st.y += st.vy * sub; st.th += st.w * sub;
      if (st.y < 0.2) { st.y = 0.2; st.vy = Math.max(0, st.vy); }
      tRef += sub;
      if (gustT >= 0) gustT += sub;
    }
    if (gustT > 0.8) gustT = -1;
  }

  function draw() {
    body.setAttribute("transform", `translate(${X(st.x)},${Y(st.y)}) rotate(${(-st.th * 180) / Math.PI})`);
    [st.f1, st.f2].forEach((f, i) => {
      const x = rotorX[i], len = 8 + 34 * (f / (m * g / 2) - 0.5);
      thr[i].setAttribute("x1", x); thr[i].setAttribute("x2", x);
      thr[i].setAttribute("y1", -13 * k); thr[i].setAttribute("y2", k * (-13 - Math.max(4, len)));
    });
    trail.setAttribute("d", trailPts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(""));
    wind.setAttribute("opacity", gustT >= 0 ? 1 : 0);
    const tilt = Math.round((st.th * 180) / Math.PI);
    readout.textContent = `left thrust f₁ = ${st.f1.toFixed(1)} N,  right thrust f₂ = ${st.f2.toFixed(1)} N,  tilt ${tilt === 0 ? "0°" : `${Math.abs(tilt)}° ${tilt > 0 ? "left" : "right"}`}`;
  }

  // Wind arrows, shown during a gust.
  for (let j = 0; j < 4; j++) el("line", { x1: X(0.3), y1: Y(1 + j * 1.1), x2: X(1.3), y2: Y(1 + j * 1.1), stroke: C.blue, "stroke-width": 2, "marker-end": windHead }, wind);
  sansText(wind, X(0.3), Y(H) + 36, "gust", { size: 14, color: C.blue });

  const start = animator(svg, (dt) => {
    physics(dt);
    const last = trailPts[trailPts.length - 1];
    if (!last || Math.hypot(st.x - last[0], st.y - last[1]) > 0.03) trailPts.push([st.x, st.y]);
    if (trailPts.length > 400) trailPts.shift();
    draw();
    const still = tRef > ref.T && gustT < 0 && Math.hypot(st.vx, st.vy) < 0.005 && Math.abs(st.w) < 0.01;
    settle = still ? settle + dt : 0;
    return settle < 0.5;
  });

  svg.addEventListener("pointerdown", (ev) => {
    const p = svgPoint(svg, ev);
    const xf = Math.max(0.4, Math.min(W - 0.4, (p.x - ox) / s)), yf = Math.max(0.5, Math.min(H - 0.3, (oy - p.y) / s));
    const pl = planFlight(st, xf, yf);
    if (!pl) return;
    ref = pl; tRef = 0;
    target.setAttribute("transform", `translate(${X(xf)},${Y(yf)})`);
    target.setAttribute("opacity", 1);
    const pts = [];
    for (let k = 0; k <= 80; k++) { const t = (pl.T * k) / 80; pts.push([evalAxis(pl.cx, t)[0], evalAxis(pl.cy, t)[0]]); }
    plan.setAttribute("d", pts.map((q, i) => `${i ? "L" : "M"}${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join(""));
    start();
  });

  const row = controlRow(root);
  button(row, "Gust of wind", () => { gustT = 0; start(); });
  button(row, "Reset", () => { reset(); start(); });
  const note = document.createElement("span");
  note.className = "me-play-note";
  note.textContent = "Click anywhere in the sky to send the drone there.";
  row.appendChild(note);
  root.appendChild(svg);
  reset();
  sky.style.cursor = "crosshair";
  return root;
}

// ---------------------------------------------------------------------------
// Car: a single-track model with Fiala brush tires and the drift-parking
// maneuver of Chung, Jung, Kong, and Kousik (RSS 2024).
// ---------------------------------------------------------------------------

// A car close in size to a DeLorean, the car used in the drift-parking paper.
const CAR = { m: 1724, Iz: 1300, a: 1.35, b: 1.15, Cf: 120000, Cr: 175000, mu: 1.1, g: 9.81, len: 4.267, wid: 1.988, drive: 7684, brake: 5163 };

/** Fiala brush tire: lateral force from slip angle alpha, derated by the longitudinal force Fx. */
function fiala(alpha, Cal, Fz, Fx) {
  const muFz = CAR.mu * Fz;
  const fx = Math.max(-0.99 * muFz, Math.min(0.99 * muFz, Fx));
  const xi = Math.sqrt(muFz * muFz - fx * fx) / muFz;
  const t = Math.tan(alpha);
  if (Math.abs(t) >= (3 * xi * muFz) / Cal) return -xi * muFz * Math.sign(alpha);
  return -Cal * t + ((Cal * Cal) / (3 * xi * muFz)) * Math.abs(t) * t - (Cal ** 3 / (27 * xi * xi * muFz * muFz)) * t ** 3;
}

/** Forces [longitudinal, lateral] on a tire whose contact patch moves at (ux, uy) in the tire frame. */
function tireForce(ux, uy, Cal, Fz, { drive = 0, brake = 0, locked = false }) {
  if (locked) {
    const k = (CAR.mu * Fz) / Math.max(Math.hypot(ux, uy), 0.3);
    return [-ux * k, -uy * k];
  }
  const fx = drive - brake * Math.tanh(ux / 0.3);
  return [fx, fiala(Math.atan2(uy, Math.max(Math.abs(ux), 0.3)), Cal, Fz, fx)];
}

/**
 * Simulate the drift-parking maneuver. The car drives straight at v0. At tFlick the
 * driver flicks the wheel left, then steers right to deltaMax at full throttle, which
 * breaks the rear tires loose. When the sideslip angle passes betaBrake, the driver
 * locks the rear wheels with the handbrake and brakes the front, and the car slides to a stop.
 * Rows are [t, x, y, heading, vx, vy, yaw rate, phase, steering angle].
 */
export function simDrift({ v0, deltaMax, tFlick, betaBrake = 0.85, flick = 0.4, tEnd = 12, dt = 0.004 }) {
  const { m, Iz, a, b, Cf, Cr, g } = CAR;
  const Fzf = (m * g * b) / (a + b), Fzr = (m * g * a) / (a + b);
  const f = (z, u) => {
    const [, , ps, vx, vy, r] = z;
    const c = Math.cos(u.d), sn = Math.sin(u.d), vfy = vy + a * r;
    const [Fxf, Fyf] = tireForce(vx * c + vfy * sn, -vx * sn + vfy * c, Cf, Fzf, { brake: u.brake });
    const [Fxr, Fyr] = tireForce(vx, vy - b * r, Cr, Fzr, { drive: u.drive, locked: u.locked });
    const FX = Fxf * c - Fyf * sn + Fxr, FY = Fxf * sn + Fyf * c + Fyr;
    return [vx * Math.cos(ps) - vy * Math.sin(ps), vx * Math.sin(ps) + vy * Math.cos(ps), r,
      FX / m + r * vy, FY / m - r * vx, (a * (Fxf * sn + Fyf * c) - b * Fyr) / Iz];
  };
  let z = [0, 0, 0, v0, 0, 0], t = 0, phase = 0;
  const rows = [[0, ...z, 0, 0]];
  let d = 0;
  while (t < tEnd) {
    const beta = Math.atan2(z[4], z[3]), speed = Math.hypot(z[3], z[4]);
    if (phase === 0 && t >= tFlick) phase = 1;
    if (phase === 1 && t >= tFlick + flick) phase = 2;
    if (phase === 2 && Math.abs(beta) >= betaBrake) phase = 3;
    if (phase === 3 && speed < 0.15 && Math.abs(z[5]) < 0.1) break;
    const u = [
      { d: 0, drive: 0, brake: 0 },
      { d: 0.5 * deltaMax, drive: 0, brake: 0 },
      { d: -deltaMax, drive: CAR.drive, brake: 0 },
      { d: -deltaMax, drive: 0, brake: CAR.brake, locked: true },
    ][phase];
    d = u.d;
    const k1 = f(z, u), k2 = f(z.map((x, i) => x + (dt / 2) * k1[i]), u);
    const k3 = f(z.map((x, i) => x + (dt / 2) * k2[i]), u), k4 = f(z.map((x, i) => x + dt * k3[i]), u);
    z = z.map((x, i) => x + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    t += dt;
    if (Math.round(t / dt) % 5 === 0) rows.push([t, ...z, phase, d]);
  }
  rows.push([t, ...z, 4, d]);
  return rows;
}

// Wheels for drawing: half the track width, and the tire's length and width
// (drawn a little larger than life so that their color is easy to see).
const WHEEL = { track: 0.8, len: 0.9, wid: 0.4 };

/**
 * Slip angle (radians, at least 0) of each tire, in the order front left, front right,
 * rear left, rear right, for one row of simDrift. A tire's slip angle is the angle
 * between the way it points and the way its contact patch moves.
 */
export function tireSlips(row) {
  const [, , , , vx, vy, r, , d] = row;
  return [[CAR.a, WHEEL.track, d], [CAR.a, -WHEEL.track, d], [-CAR.b, WHEEL.track, 0], [-CAR.b, -WHEEL.track, 0]].map(([px, py, dw]) => {
    const wx = vx - r * py, wy = vy + r * px;
    const ux = wx * Math.cos(dw) + wy * Math.sin(dw), uy = -wx * Math.sin(dw) + wy * Math.cos(dw);
    return Math.atan(Math.abs(uy) / Math.max(Math.abs(ux), 0.3));
  });
}

/** A tire's slip angle, in degrees, at which it is drawn fully red. */
export const SLIP_FULL = 10;

/** Tire color for a slip angle in radians: black at zero, blending to red at SLIP_FULL. */
export function slipColor(alpha) {
  const p = Math.min(1, (alpha * 180) / Math.PI / SLIP_FULL);
  return `color-mix(in oklab, ${C.slip} ${(100 * p).toFixed(0)}%, ${C.black})`;
}

/**
 * The car seen from above, in pixels at s pixels per meter, pointing along +x,
 * with its left side toward -y (screen up when the car points right).
 * wheels is null for an outline only, or { delta, colors } to draw the four tires
 * with the front pair steered by delta (radians, left positive) and filled with
 * colors in the order of tireSlips.
 */
export function carShape(g, s, { fill = C.gold_light, stroke = C.black, sw = 1.5, wheels = null } = {}) {
  const L = CAR.len * s, Wd = CAR.wid * s;
  el("rect", { x: -L / 2, y: -Wd / 2, width: L, height: Wd, rx: 0.12 * Wd, fill, stroke, "stroke-width": sw }, g);
  // Windscreens: the front one, and a narrower rear one.
  el("rect", { x: 0.06 * L, y: -0.4 * Wd, width: 0.13 * L, height: 0.8 * Wd, rx: 0.07 * Wd, fill: C.glass, stroke, "stroke-width": 1 }, g);
  el("rect", { x: -0.4 * L, y: -0.25 * Wd, width: 0.08 * L, height: 0.5 * Wd, rx: 0.06 * Wd, fill: C.glass, stroke, "stroke-width": 1 }, g);
  if (!wheels) return [];
  const tl = WHEEL.len * s, tw = WHEEL.wid * s;
  return [[CAR.a, -1, wheels.delta], [CAR.a, 1, wheels.delta], [-CAR.b, -1, 0], [-CAR.b, 1, 0]].map(([px, side, dw], i) => {
    const cx = px * s, cy = side * WHEEL.track * s;
    const tire = el("rect", { x: cx - tl / 2, y: cy - tw / 2, width: tl, height: tw, rx: 0.3 * tw, transform: `rotate(${(-dw * 180) / Math.PI} ${cx} ${cy})` }, g);
    tire.style.fill = wheels.colors ? wheels.colors[i] : C.black;
    return tire;
  });
}

function carCorners(x, y, th, len = CAR.len, wid = CAR.wid) {
  const c = Math.cos(th), s = Math.sin(th);
  return [[len / 2, wid / 2], [len / 2, -wid / 2], [-len / 2, -wid / 2], [-len / 2, wid / 2]].map(([p, q]) => [x + p * c - q * s, y + p * s + q * c]);
}

function overlaps(A, B) {
  for (const P of [A, B]) for (let i = 0; i < 4; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % 4];
    const nx = y2 - y1, ny = x1 - x2;
    const pa = A.map((p) => p[0] * nx + p[1] * ny), pb = B.map((p) => p[0] * nx + p[1] * ny);
    if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
  }
  return true;
}

// The street: the car starts at the origin heading in +x. The parking lane holds two
// parked cars with an 11 m gap between them, about two and a half car lengths.
const STREET = { xc: 30, yc: -3.6, gap: 11, curb: -4.9, lane: -2.3 };

/**
 * Run the maneuver and judge it. The result is "parked", "car" (hit a parked car),
 * "curb", or "missed", and detail says what went wrong in words.
 */
export function driftParking(params) {
  const rows = simDrift(params);
  const { xc, yc, curb, lane } = STREET, gap = params.gap ?? STREET.gap;
  const xs = [xc - gap / 2 - CAR.len / 2, xc + gap / 2 + CAR.len / 2];
  const parked = xs.map((x) => carCorners(x, yc, Math.PI));
  let end = rows.length - 1, result = null, detail = "";
  for (let i = 0; i < rows.length && !result; i++) {
    const c = carCorners(rows[i][1], rows[i][2], rows[i][3]);
    const hit = parked.findIndex((p) => overlaps(c, p));
    if (hit >= 0) { end = i; result = "car"; detail = hit === 0 ? "Crash: the car hit the parked car behind the spot." : "Crash: the car hit the parked car beyond the spot."; }
    else if (c.some((p) => p[1] < curb)) { end = i; result = "curb"; detail = "Crash: the car hit the curb."; }
  }
  if (!result) {
    const e = rows[end], c = carCorners(e[1], e[2], e[3]);
    let h = ((e[3] % Math.PI) + Math.PI) % Math.PI;
    h = Math.min(h, Math.PI - h);
    const inside = c.every((p) => p[0] > xc - gap / 2 && p[0] < xc + gap / 2 && p[1] > curb && p[1] < lane + 0.3);
    if (inside && h < (12 * Math.PI) / 180) { result = "parked"; detail = "Parked!"; }
    else {
      result = "missed";
      const dx = e[1] - xc, deg = Math.round((h * 180) / Math.PI);
      if (Math.abs(dx) > 1.5) detail = `Missed: the car stopped ${Math.abs(dx).toFixed(1)} m ${dx < 0 ? "short of" : "past"} the middle of the spot.`;
      else if (e[2] > lane) detail = "Missed: the car stopped in the street, short of the curb.";
      else detail = `Missed: the car stopped ${deg}° from parallel to the curb.`;
    }
  }
  return { rows: rows.slice(0, end + 1), result, detail };
}

export function driftDemo({ width = 660, height = 230 } = {}) {
  const x0 = -2.5, x1 = 41, y0 = -6.4, y1 = 3.6;
  const s = width / (x1 - x0), X = (x) => (x - x0) * s, Y = (y) => (y1 - y) * s;
  const svg = svgBox(width, Math.round((y1 - y0) * s) + 4, "A car seen from above drives down a street and drifts into a parking spot between two parked cars");
  svg.classList.add("me-panel");
  const { xc, yc, gap, curb, lane } = STREET;

  // Road, lane markings, curb, and sidewalk.
  el("rect", { x: X(x0), y: Y(y1), width: (x1 - x0) * s, height: (y1 - curb) * s, fill: C.road }, svg);
  el("rect", { x: X(x0), y: Y(curb), width: (x1 - x0) * s, height: (curb - y0) * s, fill: C.cream }, svg);
  el("line", { x1: X(x0), y1: Y(curb), x2: X(x1), y2: Y(curb), stroke: C.road_edge, "stroke-width": 2 }, svg);
  el("line", { x1: X(x0), y1: Y(lane), x2: X(x1), y2: Y(lane), stroke: C.road_line, "stroke-width": 2, "stroke-dasharray": "14,10" }, svg);
  el("rect", { x: X(xc - gap / 2), y: Y(lane), width: gap * s, height: (lane - curb) * s, fill: "none", stroke: C.correct, "stroke-width": 2, "stroke-dasharray": "6,4" }, svg);
  sansText(svg, X(xc), Y(curb) + 13, "parking spot", { anchor: "middle", size: 16, color: C.correct, weight: 700 });
  sansText(svg, X(x0) + 6, Y(curb) + 13, "curb", { size: 15, color: C.gray });

  const drawCar = (parent, x, y, th, { opacity = 1, ...opts } = {}) => {
    const g = el("g", { transform: `translate(${X(x)},${Y(y)}) rotate(${(-th * 180) / Math.PI})`, opacity }, parent);
    carShape(g, s, opts);
    return g;
  };
  for (const x of [xc - gap / 2 - CAR.len / 2, xc + gap / 2 + CAR.len / 2]) drawCar(svg, x, yc, Math.PI, { fill: C.gray, stroke: C.black });

  // Key for the tire colors, at the top right.
  const key = el("g", { transform: `translate(${X(x1) - 150},${Y(y1) + 8})` }, svg);
  const gid = nextId("slip");
  const grad = el("linearGradient", { id: gid }, el("defs", {}, key));
  for (let k = 0; k <= 4; k++) el("stop", { offset: k / 4 }, grad).style.stopColor = slipColor(((k / 4) * SLIP_FULL * Math.PI) / 180);
  sansText(key, 0, 6, "tire slip angle", { size: 13, color: C.navy, anchor: "end" });
  sansText(key, 8, 6, "0°", { size: 13, color: C.navy });
  el("rect", { x: 26, y: 0, width: 70, height: 11, rx: 2, fill: `url(#${gid})` }, key);
  sansText(key, 101, 6, `${SLIP_FULL}°+`, { size: 13, color: C.navy });

  const ghosts = el("g", {}, svg);
  const path = el("path", { fill: "none", stroke: C.navy, "stroke-width": 2 }, svg);
  const marks = el("g", {}, svg);
  const carLayer = el("g", {}, svg);
  const status = sansText(svg, X(x0) + 8, Y(y1) + 16, "", { size: 18, weight: 700 });

  let run = null, tAnim = 0;
  function showUpTo(t) {
    carLayer.replaceChildren();
    const rows = run.rows;
    let i = rows.findIndex((r) => r[0] >= t);
    if (i < 0) i = rows.length - 1;
    const r = rows[i], done = i === rows.length - 1;
    const bad = done && (run.result === "car" || run.result === "curb");
    drawCar(carLayer, r[1], r[2], r[3], { fill: bad ? C.orange_fill : C.gold, stroke: C.black, sw: 2, wheels: { delta: r[8], colors: tireSlips(r).map(slipColor) } });
    path.setAttribute("d", rows.slice(0, i + 1).map((q, k) => `${k ? "L" : "M"}${X(q[1]).toFixed(1)},${Y(q[2]).toFixed(1)}`).join(""));
    status.textContent = done ? run.detail : "";
    status.setAttribute("fill", run.result === "parked" ? C.correct : C.black);
    return done;
  }

  const start = animator(svg, (dt) => {
    if (!run) return false;
    tAnim += dt;
    return !showUpTo(tAnim);
  });

  svg.update = (params) => {
    run = driftParking(params);
    ghosts.replaceChildren(); marks.replaceChildren();
    let next = 0;
    for (const r of run.rows) if (r[0] >= next) { drawCar(ghosts, r[1], r[2], r[3], { fill: "none", stroke: C.gray, sw: 1, opacity: 0.5 }); next += 0.4; }
    // Mark where the flick starts and where the driver brakes.
    const labels = { 1: "flick", 3: "brake" };
    for (const ph of [1, 3]) {
      const r = run.rows.find((q) => q[7] === ph);
      if (!r) continue;
      el("circle", { cx: X(r[1]), cy: Y(r[2]), r: 4, fill: C.navy }, marks);
      sansText(marks, X(r[1]), Y(r[2]) - 14, labels[ph], { anchor: "middle", size: 16, color: C.navy, weight: 700 });
    }
    tAnim = 0;
    showUpTo(0);
    start();
    return run;
  };
  svg.replay = () => { tAnim = 0; start(); };
  return svg;
}

// ---------------------------------------------------------------------------
// Robot arm: a two-link arm in a vertical plane with a gripper on a wrist that
// stays level. Each move is a minimum-jerk path in joint space, tracked by a
// controller that either models the coupling between the joints or ignores it.
// ---------------------------------------------------------------------------

const ARM = { l1: 0.55, l2: 0.45, m1: 3, m2: 2, mGrip: 0.3, mBox: 0.6, g: 9.81, base: [0, 0.55], grip: 0.1, fric: 0.3 };
const SCENE = { tableX: [-1.05, -0.45], tableY: 0.45, basketX: -0.75, basketIn: 0.11, basketH: 0.13, box: 0.08 };

/** Mass matrix, Coriolis and centrifugal torques, and gravity torques for payload mp at the wrist. */
export function armModel(q, dq, mp) {
  const { l1, l2, m1, m2, g } = ARM;
  const lc1 = l1 / 2, I1 = (m1 * l1 * l1) / 12;
  const M2 = m2 + mp, lc2 = (m2 * (l2 / 2) + mp * l2) / M2;
  const I2 = (m2 * l2 * l2) / 12 + m2 * (l2 / 2 - lc2) ** 2 + mp * (l2 - lc2) ** 2;
  const c2 = Math.cos(q[1]), h = -M2 * l1 * lc2 * Math.sin(q[1]);
  const M = [
    [m1 * lc1 * lc1 + I1 + M2 * (l1 * l1 + lc2 * lc2 + 2 * l1 * lc2 * c2) + I2, M2 * (lc2 * lc2 + l1 * lc2 * c2) + I2],
    [0, M2 * lc2 * lc2 + I2],
  ];
  M[1][0] = M[0][1];
  const cor = [h * (2 * dq[0] * dq[1] + dq[1] * dq[1]), -h * dq[0] * dq[0]];
  const c12 = Math.cos(q[0] + q[1]);
  const grav = [(m1 * lc1 + M2 * l1) * g * Math.cos(q[0]) + M2 * lc2 * g * c12, M2 * lc2 * g * c12];
  return { M, cor, grav };
}

export function wristOf(q) {
  const { l1, l2, base } = ARM;
  return [base[0] + l1 * Math.cos(q[0]) + l2 * Math.cos(q[0] + q[1]), base[1] + l1 * Math.sin(q[0]) + l2 * Math.sin(q[0] + q[1])];
}

/** Elbow-up inverse kinematics for a wrist point, clamped to the reachable ring. */
export function armIK(x, y, qNow) {
  const { l1, l2, base } = ARM;
  let dx = x - base[0], dy = y - base[1];
  const r = Math.hypot(dx, dy), rMax = l1 + l2 - 0.01, rMin = Math.abs(l1 - l2) + 0.05;
  const k = Math.max(rMin, Math.min(rMax, r)) / r;
  dx *= k; dy *= k;
  const c2 = (dx * dx + dy * dy - l1 * l1 - l2 * l2) / (2 * l1 * l2);
  let best = null;
  for (const sgn of [1, -1]) {
    const q2 = sgn * Math.acos(Math.max(-1, Math.min(1, c2)));
    let q1 = Math.atan2(dy, dx) - Math.atan2(l2 * Math.sin(q2), l1 + l2 * Math.cos(q2));
    while (q1 - qNow[0] > Math.PI) q1 -= 2 * Math.PI;
    while (q1 - qNow[0] < -Math.PI) q1 += 2 * Math.PI;
    const elbowY = l1 * Math.sin(q1);
    if (!best || elbowY > best.elbowY) best = { q: [q1, q2], elbowY };
  }
  return best.q;
}

export function quintic(q0, q1, T, t) {
  const u = Math.max(0, Math.min(1, t / T));
  const s = 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5, ds = (30 * u ** 2 - 60 * u ** 3 + 30 * u ** 4) / T, dds = (60 * u - 180 * u ** 2 + 120 * u ** 3) / (T * T);
  return [q0.map((a, i) => a + (q1[i] - a) * s), q0.map((a, i) => (q1[i] - a) * ds), q0.map((a, i) => (q1[i] - a) * dds)];
}

/**
 * The arm in pixels: links from base to elbow to wrist (each a [x, y] point), the
 * joints, and a gripper that hangs level below the wrist. s is pixels per meter,
 * which sizes the gripper, and half is half the gap between the open fingers.
 */
export function armShape(g, base, elbow, wrist, s, half) {
  const link = (p0, p1) => {
    el("line", { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], stroke: C.black, "stroke-width": 16, "stroke-linecap": "round" }, g);
    el("line", { x1: p0[0], y1: p0[1], x2: p1[0], y2: p1[1], stroke: C.gold_light, "stroke-width": 12, "stroke-linecap": "round" }, g);
  };
  link(base, elbow); link(elbow, wrist);
  for (const p of [base, elbow]) el("circle", { cx: p[0], cy: p[1], r: 5, fill: C.gold_dark, stroke: C.black, "stroke-width": 1.75 }, g);
  const [gx, gy] = wrist, post = 0.045 * s, fing = 0.055 * s;
  el("circle", { cx: gx, cy: gy, r: 4, fill: C.black }, g);
  el("line", { x1: gx, y1: gy, x2: gx, y2: gy + post, stroke: C.black, "stroke-width": 3 }, g);
  el("line", { x1: gx - half - 2, y1: gy + post, x2: gx + half + 2, y2: gy + post, stroke: C.black, "stroke-width": 3, "stroke-linecap": "round" }, g);
  for (const sx of [-1, 1]) el("line", { x1: gx + sx * (half + 2), y1: gy + post, x2: gx + sx * (half + 2), y2: gy + post + fing, stroke: C.black, "stroke-width": 3, "stroke-linecap": "round" }, g);
}

/** The arm's pedestal, from the floor to the shoulder, for world-to-pixel maps X and Y. */
export function pedestalShape(g, X, Y) {
  el("path", { d: `M${X(-0.09)},${Y(0)} L${X(-0.05)},${Y(ARM.base[1])} L${X(0.05)},${Y(ARM.base[1])} L${X(0.09)},${Y(0)} Z`, fill: C.gold_light, stroke: C.black, "stroke-width": 2 }, g);
}

/** Wrist and elbow positions for joint angles q. */
export function armPoints(q) {
  const [bx, by] = ARM.base;
  return [[bx, by], [bx + ARM.l1 * Math.cos(q[0]), by + ARM.l1 * Math.sin(q[0])], wristOf(q)];
}

export function armDemo({ width = 640, height = 340 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const s = 260, ox = width / 2 + 30, oy = height - 22;
  const X = (x) => ox + s * x, Y = (y) => oy - s * y;
  const svg = svgBox(width, height, "A two-link robot arm, seen from the side, with a box on the floor and a basket on a table");
  svg.classList.add("me-panel");
  svg.style.cursor = "crosshair";
  const { tableX, tableY, basketX, basketIn, basketH, box } = SCENE;

  // Floor, table, basket, and the arm's pedestal.
  el("rect", { x: 0, y: 0, width, height, fill: C.white }, svg);
  el("line", { x1: 0, y1: Y(0), x2: width, y2: Y(0), stroke: C.black, "stroke-width": 2 }, svg);
  hatch(svg, 0, Y(0), width, Y(0), "below", 12, 8);
  for (const xl of [tableX[0] + 0.04, tableX[1] - 0.04]) el("rect", { x: X(xl) - 4, y: Y(tableY), width: 8, height: tableY * s, fill: C.gold_dark }, svg);
  el("rect", { x: X(tableX[0]), y: Y(tableY), width: (tableX[1] - tableX[0]) * s, height: 9, fill: C.gold_dark, stroke: C.black, "stroke-width": 1.5 }, svg);
  const bl = X(basketX - basketIn - 0.02), br = X(basketX + basketIn + 0.02), bt = Y(tableY + basketH), bb = Y(tableY);
  el("path", { d: `M${bl},${bt} L${bl + 4},${bb} L${br - 4},${bb} L${br},${bt}`, fill: C.gold_pale, stroke: C.black, "stroke-width": 2, "stroke-linejoin": "round" }, svg);
  for (let k = 1; k < 4; k++) { const yy = bt + ((bb - bt) * k) / 4; el("line", { x1: bl + (4 * k) / 4, y1: yy, x2: br - (4 * k) / 4, y2: yy, stroke: C.gold_dark, "stroke-width": 1 }, svg); }
  sansText(svg, X(basketX), Y(tableY) + 24, "basket", { anchor: "middle", size: 15, color: C.gray });
  pedestalShape(svg, X, Y);

  const planPath = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2, "stroke-dasharray": "6,5" }, svg);
  const boxG = el("rect", { width: box * s, height: box * s, rx: 2, fill: C.orange_fill, stroke: C.black, "stroke-width": 1.5 }, svg);
  const armG = el("g", {}, svg);
  const status = sansText(svg, 10, 18, "", { size: 17, weight: 700 });
  const readout = sansText(svg, 10, 42, "", { size: 15, color: C.navy });

  let q, dq, ref, tRef, boxS, gripClosed, settle, maxErr;
  function reset() {
    q = armIK(0.2, 0.7, [Math.PI / 2, 0]); dq = [0, 0];
    ref = { q0: q.slice(), q1: q.slice(), T: 1 }; tRef = 1;
    boxS = { x: 0.65, y: box / 2, vx: 0, vy: 0, held: false, where: "floor" };
    gripClosed = false; settle = 0; maxErr = 0;
    planPath.setAttribute("d", "");
    gripBtn.textContent = "Close gripper";
    status.textContent = "Click near the orange box to move the gripper there.";
    status.setAttribute("fill", C.navy);
    draw();
  }

  const gripPoint = () => { const w = wristOf(q); return [w[0], w[1] - ARM.grip]; };

  function physics(dt) {
    const sub = 0.001;
    for (let k = 0; k < Math.round(dt / sub); k++) {
      const mp = ARM.mGrip + (boxS.held ? ARM.mBox : 0);
      const [qr, dqr, ddqr] = quintic(ref.q0, ref.q1, ref.T, tRef);
      const e = [qr[0] - q[0], qr[1] - q[1]], de = [dqr[0] - dq[0], dqr[1] - dq[1]];
      const v = [0, 1].map((i) => ddqr[i] + 100 * e[i] + 20 * de[i]);
      const mdl = armModel(q, dq, mp);
      let tau;
      if (coupling.checked) {
        // Computed torque: the full model, including how each joint's motion loads the other.
        tau = [0, 1].map((i) => mdl.M[i][0] * v[0] + mdl.M[i][1] * v[1] + mdl.cor[i] + mdl.grav[i] + ARM.fric * dq[i]);
      } else {
        // Each joint on its own: the same gains, gravity, and friction, but no coupling terms.
        tau = [0, 1].map((i) => mdl.M[i][i] * v[i] + mdl.grav[i] + ARM.fric * dq[i]);
      }
      tau = [Math.max(-60, Math.min(60, tau[0])), Math.max(-30, Math.min(30, tau[1]))];
      const rhs = [0, 1].map((i) => tau[i] - mdl.cor[i] - mdl.grav[i] - ARM.fric * dq[i]);
      const [[a, b], [c, d]] = mdl.M, det = a * d - b * c;
      const ddq = [(d * rhs[0] - b * rhs[1]) / det, (-c * rhs[0] + a * rhs[1]) / det];
      dq = [dq[0] + ddq[0] * sub, dq[1] + ddq[1] * sub];
      q = [q[0] + dq[0] * sub, q[1] + dq[1] * sub];
      tRef += sub;
      const gp = gripPoint();
      if (boxS.held) { boxS.x = gp[0]; boxS.y = gp[1]; }
      else if (boxS.where === "air") fall(sub);
    }
    const w = wristOf(q), wr = wristOf(quintic(ref.q0, ref.q1, ref.T, tRef)[0]);
    maxErr = Math.max(maxErr, Math.hypot(w[0] - wr[0], w[1] - wr[1]));
  }

  function fall(h) {
    boxS.vy -= ARM.g * h;
    boxS.x += boxS.vx * h; boxS.y += boxS.vy * h;
    const hb = box / 2;
    const inBasket = Math.abs(boxS.x - basketX) < basketIn;
    const onTable = boxS.x > tableX[0] && boxS.x < tableX[1];
    const floorY = inBasket ? tableY + 0.01 : onTable ? tableY + 0.03 : 0;
    if (boxS.y - hb <= floorY && boxS.vy < 0) {
      boxS.y = floorY + hb; boxS.vx = 0; boxS.vy = 0;
      boxS.where = inBasket ? "basket" : onTable ? "table" : "floor";
      const msg = { basket: "The box is in the basket!", table: "The box landed on the table, next to the basket.", floor: "The box landed on the floor. Pick it up and try again." };
      status.textContent = msg[boxS.where];
      status.setAttribute("fill", boxS.where === "basket" ? C.correct : C.orange);
    }
  }

  function draw() {
    armG.replaceChildren();
    const half = gripClosed ? (boxS.held ? (box / 2) * s + 2 : 4) : 0.07 * s;
    armShape(armG, ...armPoints(q).map(([x, y]) => [X(x), Y(y)]), s, half);
    boxG.setAttribute("x", X(boxS.x - box / 2)); boxG.setAttribute("y", Y(boxS.y + box / 2));
    readout.textContent = `largest tracking error in this move: ${(100 * maxErr).toFixed(1)} cm`;
  }

  const start = animator(svg, (dt) => {
    physics(dt);
    draw();
    const still = tRef > ref.T && Math.hypot(dq[0], dq[1]) < 0.002 && boxS.where !== "air";
    settle = still ? settle + dt : 0;
    return settle < 0.5;
  });

  function moveTo(xg, yg) {
    const onTable = xg > tableX[0] - 0.05 && xg < tableX[1] + 0.05;
    const floor = (onTable ? tableY + 0.03 : 0) + (boxS.held ? box : box / 2);
    const yc = Math.max(floor, yg);
    const q1 = armIK(xg, yc + ARM.grip, q);
    const dmax = Math.max(Math.abs(q1[0] - q[0]), Math.abs(q1[1] - q[1]));
    const [qr] = quintic(ref.q0, ref.q1, ref.T, tRef);
    ref = { q0: qr, q1, T: Math.max(0.5, 0.45 * dmax + 0.2) };
    tRef = 0; maxErr = 0;
    const pts = [];
    for (let k = 0; k <= 50; k++) { const w = wristOf(quintic(ref.q0, ref.q1, ref.T, (ref.T * k) / 50)[0]); pts.push([w[0], w[1] - ARM.grip]); }
    planPath.setAttribute("d", pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(""));
    start();
  }

  svg.addEventListener("pointerdown", (ev) => {
    const p = svgPoint(svg, ev);
    moveTo((p.x - ox) / s, (oy - p.y) / s);
  });

  const row = controlRow(root);
  const gripBtn = button(row, "Close gripper", () => {
    if (!gripClosed) {
      gripClosed = true;
      const gp = gripPoint();
      if (!boxS.held && boxS.where !== "air" && Math.abs(gp[0] - boxS.x) < 0.045 && Math.abs(gp[1] - boxS.y) < 0.05) {
        boxS.held = true; boxS.where = "held";
        status.textContent = "Got it! Now click above the basket to carry the box there.";
        status.setAttribute("fill", C.navy);
      } else if (!boxS.held) {
        status.textContent = "The gripper missed the box. Open it, move closer, and try again.";
        status.setAttribute("fill", C.orange);
      }
      gripBtn.textContent = "Open gripper";
    } else {
      gripClosed = false;
      if (boxS.held) {
        // The box leaves with the gripper's velocity.
        const h = 1e-4, w0 = wristOf(q), w1 = wristOf([q[0] + dq[0] * h, q[1] + dq[1] * h]);
        boxS.held = false; boxS.where = "air";
        boxS.vx = (w1[0] - w0[0]) / h; boxS.vy = (w1[1] - w0[1]) / h;
        status.textContent = "";
      }
      gripBtn.textContent = "Close gripper";
    }
    draw();
    start();
  });
  button(row, "Reset", () => { reset(); start(); });
  const lab = document.createElement("label");
  lab.className = "me-play-check";
  const coupling = document.createElement("input");
  coupling.type = "checkbox";
  coupling.checked = true;
  lab.append(coupling, " controller models how the joints push on each other");
  row.appendChild(lab);
  root.appendChild(svg);
  reset();
  return root;
}
