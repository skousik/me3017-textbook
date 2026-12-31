// Chapter 12 (Feedback Control): simulations and drawings for the demos.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, el, mathText, sansText, arrowMarker, nextId, hatch, springPath, fmt, planeAxes, simulateODE } from "./me3017.js";
import { roots } from "./tf.js";

function svgBox(width, height, title) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = title;
  return svg;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

/** Fixed-step fourth-order Runge-Kutta that also records an output y = g(t, x). */
function rk4(f, x0, { tEnd, dt, out }) {
  const n = Math.max(2, Math.round(tEnd / dt) + 1);
  const t = new Float64Array(n);
  const X = Array.from({ length: x0.length }, () => new Float64Array(n));
  const Y = out ? Array.from({ length: out(0, x0).length }, () => new Float64Array(n)) : [];
  let x = x0.slice();
  const add = (a, b, h) => a.map((v, i) => v + h * b[i]);
  for (let i = 0; i < n; i++) {
    t[i] = i * dt;
    for (let j = 0; j < x.length; j++) X[j][i] = x[j];
    if (out) { const y = out(t[i], x); for (let j = 0; j < y.length; j++) Y[j][i] = y[j]; }
    if (i === n - 1) break;
    const k1 = f(t[i], x), k2 = f(t[i] + dt / 2, add(x, k1, dt / 2));
    const k3 = f(t[i] + dt / 2, add(x, k2, dt / 2)), k4 = f(t[i] + dt, add(x, k3, dt));
    x = x.map((v, j) => v + (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
  }
  return { t, X, Y };
}

/**
 * Step-response numbers for y tracking a constant reference r from y0:
 * percent overshoot, 2% settling time, and the final error r - y(tEnd).
 */
export function stepMetrics(t, y, r, y0 = 0) {
  const span = r - y0;
  const n = y.length;
  let peak = -Infinity;
  for (let i = 0; i < n; i++) peak = Math.max(peak, (y[i] - y0) / span);
  const yEnd = y[n - 1];
  const band = 0.02 * Math.abs(span);
  let ts = 0;
  for (let i = n - 1; i >= 0; i--) if (Math.abs(y[i] - yEnd) > band) { ts = t[Math.min(n - 1, i + 1)]; break; }
  // A response that never settles near its end value gets no settling time.
  const settled = Math.abs(y[n - 1] - y[Math.floor(n * 0.8)]) < band;
  return { overshoot: Math.max(0, (peak - 1) * 100), settling: settled ? ts : Infinity, error: r - yEnd };
}

// ---------------------------------------------------------------------------
// Demo 12.1: open-loop and closed-loop control of a spring-mass-damper
// ---------------------------------------------------------------------------

/**
 * Cart m x'' + b x' + k x = u + d with target position a.
 * Open loop: u = khat a (the input that works if the model's spring constant is right).
 * Closed loop: PI feedback u = kp e + ki int(e), e = a - x.
 * The disturbance force d0 switches on at tDist.
 */
export function simOpenClosed({ k = 2, khat = 2, d0 = 0, m = 1, b = 1.5, a = 1, kp = 6, ki = 4, tEnd = 20, tDist = 10, dt = 0.005 } = {}) {
  const d = (t) => (t >= tDist ? d0 : 0);
  const ol = rk4((t, [x, v]) => [v, (khat * a + d(t) - b * v - k * x) / m], [0, 0], { tEnd, dt, out: () => [khat * a] });
  const cl = rk4((t, [x, v, z]) => {
    const e = a - x, u = kp * e + ki * z;
    return [v, (u + d(t) - b * v - k * x) / m, e];
  }, [0, 0, 0], { tEnd, dt, out: (t, [x, v, z]) => [kp * (a - x) + ki * z] });
  return { t: ol.t, xOL: ol.X[0], xCL: cl.X[0], uOL: ol.Y[0], uCL: cl.Y[0], a, tDist };
}

// ---------------------------------------------------------------------------
// Demo 12.2: on-off (bang-bang) attitude control of a spacecraft
// ---------------------------------------------------------------------------

/**
 * Spacecraft J theta'' = u with thrusters that give u = +umax or -umax (or 0).
 * The goal is theta = 0, so the error is e = -theta.
 * mode "error": u = umax sign(e).
 * mode "rate":  u = umax sign(e + tau e'), which switches early and brakes.
 * A deadband of width `dead` (rad) turns the thrusters off near the target.
 */
export function simBangBang({ mode = "error", tau = 1, umax = 0.2, theta0 = 1, dead = 0.01, J = 1, tEnd = 40, dt = 0.002 } = {}) {
  const law = (theta, omega) => {
    const e = -theta, edot = -omega;
    const s = mode === "rate" ? e + tau * edot : e;
    return Math.abs(s) < dead ? 0 : umax * sign(s);
  };
  // Explicit switching: hold u fixed over each step, so the record matches what the thrusters did.
  const n = Math.round(tEnd / dt) + 1;
  const t = new Float64Array(n), th = new Float64Array(n), om = new Float64Array(n), u = new Float64Array(n);
  let x = theta0, v = 0, switches = 0, fuel = 0, prev = null;
  for (let i = 0; i < n; i++) {
    t[i] = i * dt;
    const ui = law(x, v);
    if (prev !== null && ui !== prev) switches++;
    prev = ui;
    th[i] = x; om[i] = v; u[i] = ui;
    fuel += Math.abs(ui) * dt;
    // Exact update for constant acceleration over the step.
    const acc = ui / J;
    x += v * dt + 0.5 * acc * dt * dt;
    v += acc * dt;
  }
  return { t, theta: th, omega: om, u, switches, fuel };
}

// ---------------------------------------------------------------------------
// Demo 12.3: PID altitude control of a drone
// ---------------------------------------------------------------------------

/**
 * Drone of true mass m (kg) with thrust u (N): m x'' = u - m g.
 * The controller was designed for mass mhat; with schedule = true its gains scale by m / mhat.
 * PID with the derivative acting on the measured climb rate:
 *   u = kp e + ki int(e) - kd x',  e = r - x,  thrust limited to [0, uMax].
 * The integrator stops while the thrust is saturated (conditional integration).
 * The drone is released from x0 at t = 0 and the ground stops it at x = 0.
 */
export function simDrone({ kp = 20, ki = 10, kd = 6, m = 1, mhat = 1, schedule = false, gravity = true, r = 2, x0 = 1, uMax = 40, tEnd = 15, dt = 0.002 } = {}) {
  const g = gravity ? 9.81 : 0;
  const s = schedule ? m / mhat : 1;
  const Kp = kp * s, Ki = ki * s, Kd = kd * s;
  const n = Math.round(tEnd / dt) + 1;
  const t = new Float64Array(n), x = new Float64Array(n), u = new Float64Array(n);
  let p = x0, v = 0, z = 0;
  const thrust = (p, v, z) => clamp(Kp * (r - p) + Ki * z - Kd * v, 0, uMax);
  const deriv = (p, v, z) => {
    const ui = thrust(p, v, z);
    const raw = Kp * (r - p) + Ki * z - Kd * v;
    const saturated = raw !== ui;
    return [v, ui / m - g, saturated ? 0 : r - p];
  };
  for (let i = 0; i < n; i++) {
    t[i] = i * dt; x[i] = p; u[i] = thrust(p, v, z);
    const k1 = deriv(p, v, z);
    const k2 = deriv(p + (dt / 2) * k1[0], v + (dt / 2) * k1[1], z + (dt / 2) * k1[2]);
    const k3 = deriv(p + (dt / 2) * k2[0], v + (dt / 2) * k2[1], z + (dt / 2) * k2[2]);
    const k4 = deriv(p + dt * k3[0], v + dt * k3[1], z + dt * k3[2]);
    p += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    v += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    z += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
    if (p < 0) { p = 0; v = Math.max(0, v); }
  }
  // Closed-loop characteristic polynomial m s^3 + Kd s^2 + Kp s + Ki (drop the s = 0 root when Ki = 0).
  const poly = Ki === 0 ? [m, Kd, Kp] : [m, Kd, Kp, Ki];
  const p_ = roots(poly);
  return { t, x, u, r, x0, poles: p_, gains: { kp: Kp, ki: Ki, kd: Kd }, g, m };
}

// ---------------------------------------------------------------------------
// Demo 12.4: Ziegler-Nichols tuning of a third-order process
// ---------------------------------------------------------------------------

/**
 * Plant 1/(s+1)^3 under PID control (derivative on the measurement),
 * unit step reference. Returns the output and the control signal.
 */
export function simProcess({ kp = 1, ki = 0, kd = 0, tEnd = 30, dt = 0.005 } = {}) {
  const r = 1;
  const f = (t, [x1, x2, x3, z]) => {
    const y = x3, ydot = -x3 + x2;
    const u = kp * (r - y) + ki * z - kd * ydot;
    return [-x1 + u, -x2 + x1, -x3 + x2, r - y];
  };
  const res = rk4(f, [0, 0, 0, 0], { tEnd, dt, out: (t, [x1, x2, x3, z]) => [kp * (r - x3) + ki * z - kd * (-x3 + x2)] });
  return { t: res.t, y: res.X[2], u: res.Y[0] };
}

/**
 * Period and growth of an oscillation in the second half of a record:
 * the mean spacing of upward crossings of the record's late mean, and
 * the ratio of the last peak to the first peak in that window.
 */
export function oscillation(t, y) {
  const n = y.length, i0 = Math.floor(n * 0.3);
  let mean = 0;
  for (let i = i0; i < n; i++) mean += y[i];
  mean /= n - i0;
  const ups = [];
  for (let i = i0 + 1; i < n; i++) if (y[i - 1] < mean && y[i] >= mean) ups.push(t[i]);
  const peaks = [];
  for (let i = i0 + 1; i < n - 1; i++) if (y[i] > y[i - 1] && y[i] >= y[i + 1] && y[i] > mean) peaks.push(y[i] - mean);
  const period = ups.length >= 2 ? (ups[ups.length - 1] - ups[0]) / (ups.length - 1) : NaN;
  const growth = peaks.length >= 2 ? peaks[peaks.length - 1] / peaks[0] : NaN;
  return { period, growth, amplitude: peaks.length ? peaks[peaks.length - 1] : 0 };
}

/** Classic Ziegler-Nichols gains from the ultimate gain Ku and period Tu. */
export function zieglerNichols(rule, Ku, Tu) {
  if (rule === "P") return { kp: 0.5 * Ku, ki: 0, kd: 0 };
  if (rule === "PI") { const kp = 0.45 * Ku; return { kp, ki: kp / (Tu / 1.2), kd: 0 }; }
  const kp = 0.6 * Ku;
  return { kp, ki: kp / (Tu / 2), kd: kp * (Tu / 8) };
}

// ---------------------------------------------------------------------------
// Demo 12.5: pole placement for a self-balancing scooter
// ---------------------------------------------------------------------------

/**
 * Linearized scooter (dimensionless units): theta'' = theta + u, v' = u,
 * where theta is the rider's lean (positive backward), v the speed, and u the wheel acceleration.
 * State feedback u = -k1 theta - k2 theta' - k3 (v - vd) places the closed-loop
 * poles at p (real) and sigma +/- j omega.
 */
export function scooterGains({ p = -2, sigma = -2, omega = 2 } = {}) {
  const a2 = -p - 2 * sigma, a1 = sigma * sigma + omega * omega + 2 * sigma * p, a0 = -p * (sigma * sigma + omega * omega);
  const k3 = -a0, k2 = a2 - k3, k1 = a1 + 1;
  return { k1, k2, k3, char: [1, a2, a1, a0] };
}

export function simScooter({ k1, k2, k3, vd = 1, tEnd = 8, dt = 0.002 } = {}) {
  const f = (t, [th, w, v, x]) => {
    const u = -k1 * th - k2 * w - k3 * (v - vd);
    return [w, th + u, u, v];
  };
  const res = rk4(f, [0, 0, 0, 0], { tEnd, dt, out: (t, [th, w, v]) => [-k1 * th - k2 * w - k3 * (v - vd)] });
  return { t: res.t, theta: res.X[0], v: res.X[2], x: res.X[3], u: res.Y[0], vd };
}

// ---------------------------------------------------------------------------
// Demo 12.6: input shaping for a crane
// ---------------------------------------------------------------------------

/**
 * Trolley acceleration for a rest-to-rest move: +amax, coast, -amax.
 * With a shaper designed for rope length Ldesign, the command is split into two
 * half-size copies, the second delayed by half the pendulum period (a zero-vibration shaper).
 */
export function craneCommand({ shaped = false, Ldesign = 4, amax = 1, tAcc = 1, tCoast = 3, g = 9.81 } = {}) {
  const base = (t) => (t < 0 ? 0 : t < tAcc ? amax : t < tAcc + tCoast ? 0 : t < 2 * tAcc + tCoast ? -amax : 0);
  if (!shaped) return { a: base, tEnd: 2 * tAcc + tCoast };
  const half = Math.PI * Math.sqrt(Ldesign / g);
  return { a: (t) => 0.5 * base(t) + 0.5 * base(t - half), tEnd: 2 * tAcc + tCoast + half };
}

/** Swing angle phi of a load on a rope of length L below a trolley with acceleration a(t). */
export function simCrane({ L = 4, Ldesign = 4, shaped = false, tEnd = 20, dt = 0.004, g = 9.81 } = {}) {
  const cmd = craneCommand({ shaped, Ldesign, g });
  const f = (t, [x, v, phi, w]) => {
    const a = cmd.a(t);
    return [v, a, w, -(g / L) * Math.sin(phi) - (a / L) * Math.cos(phi)];
  };
  const res = rk4(f, [0, 0, 0, 0], { tEnd, dt });
  const phi = res.X[2];
  let residual = 0;
  for (let i = 0; i < res.t.length; i++) if (res.t[i] >= cmd.tEnd) residual = Math.max(residual, Math.abs(phi[i]));
  return { t: res.t, x: res.X[0], phi, residual, moveEnd: cmd.tEnd, L };
}

// ---------------------------------------------------------------------------
// Demo 12.7: balancing an inverted pendulum on a cart
// ---------------------------------------------------------------------------

/** LQR gains for theta'' = v with cost int(q theta^2 + r v^2): closed form for a double integrator. */
export function lqrDoubleIntegrator(q, r) {
  const k1 = Math.sqrt(q / r);
  return { k1, k2: Math.sqrt(2 * k1) };
}

/**
 * Pendulum on a cart, as on the slides: theta'' = (g/L) sin(theta) - c theta' + (cos(theta)/L) u,
 * with u the cart's acceleration (theta measured from upright) and c = b/(m_p L).
 * mode "exact":  feedback linearization u = L/cos(theta) (v - (g/L) sin(theta) + c theta').
 * mode "linear": the same law built from the linearized model (sin(theta) ~ theta, cos(theta) ~ 1).
 * The outer law is v = -k1 theta - k2 theta'. The cart's acceleration is limited to +/- uMax.
 */
export function simCartPendulum({ mode = "exact", k1 = 3, k2 = 2.4, theta0 = 0.5, uMax = 30, L = 0.5, c = 0.2, g = 9.81, tEnd = 6, dt = 0.001 } = {}) {
  const law = (th, w) => {
    const v = -k1 * th - k2 * w;
    let u;
    if (mode === "exact") {
      const cs = Math.cos(th);
      u = Math.abs(cs) < 1e-3 ? sign(cs || 1) * uMax * 10 : (L / cs) * (v - (g / L) * Math.sin(th) + c * w);
    } else {
      u = L * (v - (g / L) * th + c * w);
    }
    return clamp(u, -uMax, uMax);
  };
  const n = Math.round(tEnd / dt) + 1;
  const t = new Float64Array(n), th = new Float64Array(n), u = new Float64Array(n), xc = new Float64Array(n);
  let s = [theta0, 0, 0, 0], fell = null;
  const f = ([a, w, x, xv]) => { const ui = law(a, w); return [w, (g / L) * Math.sin(a) - c * w + (Math.cos(a) / L) * ui, xv, ui]; };
  const add = (a, b, h) => a.map((v, i) => v + h * b[i]);
  for (let i = 0; i < n; i++) {
    t[i] = i * dt; th[i] = s[0]; xc[i] = s[2]; u[i] = law(s[0], s[1]);
    if (fell === null && Math.abs(s[0]) > Math.PI / 2) fell = t[i];
    if (fell !== null) { s = [sign(s[0]) * Math.PI / 2, 0, s[2], 0]; continue; }
    const k1_ = f(s), k2_ = f(add(s, k1_, dt / 2)), k3_ = f(add(s, k2_, dt / 2)), k4_ = f(add(s, k3_, dt));
    s = s.map((v, j) => v + (dt / 6) * (k1_[j] + 2 * k2_[j] + 2 * k3_[j] + k4_[j]));
  }
  return { t, theta: th, u, xc, fell, L };
}

// ---------------------------------------------------------------------------
// Demo 12.8: model reference adaptive control
// ---------------------------------------------------------------------------

/** Square-wave reference with period T and amplitude 1. */
export const squareWave = (T) => (t) => (Math.floor(t / (T / 2)) % 2 === 0 ? 1 : -1);

/**
 * Plant x' = a x + b u with a unknown to the controller (b > 0 known).
 * Reference model xr' = -ar xr + ar r. Control u = kx x + kr r.
 * Update laws (from the Lyapunov function V = e^2/2 + ...): kx' = -gamma x e, kr' = -gamma r e, e = x - xr.
 * If jump is true, the plant's a increases by 2 at tJump.
 */
export function simMRAC({ a = 1, b = 1, ar = 2, gamma = 2, jump = true, tJump = 30, T = 10, tEnd = 60, dt = 0.002 } = {}) {
  const r = squareWave(T);
  const aOf = (t) => (jump && t >= tJump ? a + 2 : a);
  const f = (t, [x, xr, kx, kr]) => {
    const e = x - xr, u = kx * x + kr * r(t);
    return [aOf(t) * x + b * clamp(u, -50, 50), -ar * xr + ar * r(t), -gamma * x * e, -gamma * r(t) * e];
  };
  const res = rk4(f, [0, 0, 0, 0], { tEnd, dt, out: (t) => [r(t), (-ar - aOf(t)) / b, ar / b] });
  return { t: res.t, x: res.X[0], xr: res.X[1], kx: res.X[2], kr: res.X[3], r: res.Y[0], kxStar: res.Y[1], krStar: res.Y[2] };
}

// ---------------------------------------------------------------------------
// Demo 12.9: training one neuron with gradient descent
// ---------------------------------------------------------------------------

/** Twenty fixed data points (seeded noise) for a line or an S-shaped curve. */
export function neuronData(kind = "line") {
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const xs = Array.from({ length: 20 }, (_, i) => -1 + (2 * i) / 19);
  const ys = xs.map((x) => (kind === "line" ? 0.8 * x + 0.3 + 0.25 * rand() : 1 / (1 + Math.exp(-5 * x)) + 0.12 * rand()));
  return { xs, ys };
}

const sigmoid = (u) => 1 / (1 + Math.exp(-u));

/**
 * Gradient descent on the mean squared error of o = act(w x + b0), starting from w = b0 = 0.
 * Returns the weight path and the loss after every iteration.
 */
export function trainNeuron({ kind = "line", alpha = 0.3, iters = 50 } = {}) {
  const { xs, ys } = neuronData(kind);
  const act = kind === "line" ? (u) => u : sigmoid;
  const dact = kind === "line" ? () => 1 : (u) => { const s = sigmoid(u); return s * (1 - s); };
  let w = 0, b0 = 0;
  const loss = (w, b0) => xs.reduce((s, x, i) => s + (act(w * x + b0) - ys[i]) ** 2, 0) / xs.length;
  const L = [loss(w, b0)], W = [[w, b0]];
  for (let k = 0; k < iters; k++) {
    let gw = 0, gb = 0;
    xs.forEach((x, i) => {
      const u = w * x + b0, err = act(u) - ys[i], d = 2 * err * dact(u) / xs.length;
      gw += d * x; gb += d;
    });
    w -= alpha * gw; b0 -= alpha * gb;
    if (!isFinite(w) || !isFinite(b0) || Math.abs(w) > 1e6 || Math.abs(b0) > 1e6) { w = NaN; b0 = NaN; }
    W.push([w, b0]); L.push(loss(w, b0));
  }
  return { xs, ys, W, L, act, w, b0 };
}

// ===========================================================================
// Drawings
// ===========================================================================

const SW = LINE.schematic;

/** Three systems that need feedback: a landing rocket, a bicycle, and a walking humanoid robot. */
export function motivationGallery({ width = 660, height = 270 } = {}) {
  const svg = svgBox(width, height, "A rocket booster landing on its engine, a person riding a bicycle, and a humanoid robot walking; each one falls over unless a controller keeps adjusting its input");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("mg"));
  const headO = arrowMarker(svg, nextId("mgO"), C.orange);
  const panel = (i) => el("g", { transform: `translate(${i * 220},0)` }, svg);
  const caption = (g, a, b) => {
    sansText(g, 110, 236, a, { anchor: "middle", size: 13, weight: 700 });
    sansText(g, 110, 254, b, { anchor: "middle", size: 12 });
  };

  // Rocket booster tilted slightly; its engine gimbals so the thrust pushes the base back under the nose.
  const r = panel(0);
  hatch(r, 40, 200, 180, 200, "below");
  el("line", { x1: 110, x2: 110, y1: 14, y2: 196, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, r);
  const body = el("g", { transform: "translate(110,140) rotate(8)" }, r);
  el("path", { d: "M-6,26 L-11,46 L11,46 L6,26 Z", fill: C.gray_light, stroke: C.black, "stroke-width": 1.2, transform: "rotate(14 0 26)" }, body);
  el("path", { d: "M-13,24 L-13,-96 Q0,-118 13,-96 L13,24 Z", fill: C.gold_light, stroke: C.black, "stroke-width": SW }, body);
  el("line", { x1: -13, x2: 13, y1: -70, y2: -70, stroke: C.black, "stroke-width": 1.2 }, body);
  for (const s of [-1, 1]) el("path", { d: `M${13 * s},10 L${30 * s},34 M${13 * s},0 L${22 * s},22`, stroke: C.black, "stroke-width": 2, fill: "none" }, body);
  el("path", { d: "M110,14 A126,126 0 0 1 127.5,15.2", fill: "none", stroke: C.black, "stroke-width": 1.5, "marker-end": head }, r);
  mathText(r, 136, 12, "θ", { size: 17 });
  el("line", { x1: 66, x2: 88, y1: 194, y2: 182, stroke: C.orange, "stroke-width": 2.5, "marker-end": headO }, r);
  sansText(r, 62, 194, "thrust", { anchor: "end", size: 12, color: C.orange });
  caption(r, "landing rocket", "tilts its engine to stay upright");

  // Bicycle and rider, leaning; steering into the lean keeps it up.
  const b = panel(1);
  hatch(b, 20, 200, 200, 200, "below");
  for (const x of [62, 160]) {
    el("circle", { cx: x, cy: 172, r: 28, fill: "none", stroke: C.black, "stroke-width": SW }, b);
    el("circle", { cx: x, cy: 172, r: 3, fill: C.black }, b);
  }
  el("path", { d: "M62,172 L98,172 L132,128 L84,128 Z M98,172 L84,120 M132,128 L160,172 M132,128 L128,112 L142,108", fill: "none", stroke: C.navy, "stroke-width": 3, "stroke-linejoin": "round" }, b);
  el("line", { x1: 78, x2: 92, y1: 120, y2: 120, stroke: C.black, "stroke-width": 4, "stroke-linecap": "round" }, b);
  // Rider.
  el("path", { d: "M86,118 L106,72 L134,108 M86,118 L114,140 L100,168", fill: "none", stroke: C.black, "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round" }, b);
  el("circle", { cx: 110, cy: 58, r: 11, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, b);
  el("path", { d: "M150,96 A26,26 0 0 1 166,118", fill: "none", stroke: C.orange, "stroke-width": 2, "marker-end": headO }, b);
  sansText(b, 172, 98, "steer", { anchor: "start", size: 12, color: C.orange });
  caption(b, "bicycle", "the rider steers into the fall");

  // Humanoid robot on one foot.
  const h = panel(2);
  hatch(h, 40, 200, 180, 200, "below");
  const part = (d) => el("path", { d, fill: C.gold_light, stroke: C.black, "stroke-width": SW, "stroke-linejoin": "round" }, h);
  part("M96,40 h28 v24 h-28 Z");
  part("M90,70 h40 v56 h-40 Z");
  part("M94,126 h12 l4,40 l-6,30 h-12 l4,-30 Z");
  part("M84,194 h26 v6 h-26 Z");
  part("M116,126 h12 l16,30 l-6,8 l-20,-24 Z");
  part("M90,74 l-20,40 l8,4 l18,-34 Z");
  part("M130,74 l22,32 l-7,5 l-21,-28 Z");
  el("circle", { cx: 104, cy: 52, r: 3, fill: C.navy }, h);
  el("circle", { cx: 116, cy: 52, r: 3, fill: C.navy }, h);
  // Center of mass over the support foot.
  el("circle", { cx: 106, cy: 104, r: 6, fill: C.white, stroke: C.black, "stroke-width": 1.5 }, h);
  el("path", { d: "M106,98 a6,6 0 0 1 6,6 h-6 Z M106,110 a6,6 0 0 1 -6,-6 h6 Z", fill: C.black }, h);
  el("line", { x1: 106, x2: 106, y1: 112, y2: 190, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, h);
  caption(h, "humanoid robot", "keeps its weight over its foot");
  return svg;
}

/** Map of the control methods in this chapter, in three levels of model knowledge and computation. */
export function controlMap({ width = 660, height = 300 } = {}) {
  const svg = svgBox(width, height, "Control methods sorted into three levels: classical methods that need little model, model-based methods, and adaptive and learning methods");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("cm"));
  const cols = [
    { title: "Level 1", sub: "classical", items: ["on-off (bang-bang)", "PID", "Ziegler–Nichols tuning", "gain scheduling", "pole placement"], fill: C.gold_pale },
    { title: "Level 2", sub: "model-based", items: ["input shaping", "feedback linearization", "optimal control (LQR)"], fill: C.gold_light },
    { title: "Level 3", sub: "adaptive and learning", items: ["adaptive control (MRAC)", "sliding mode", "fuzzy logic", "neural networks", "reinforcement learning"], fill: C.gold },
  ];
  const cw = 200, gap = 20, x0 = (width - 3 * cw - 2 * gap) / 2;
  cols.forEach((c, i) => {
    const x = x0 + i * (cw + gap);
    el("rect", { x, y: 10, width: cw, height: 232, rx: 8, fill: c.fill, "fill-opacity": 0.45, stroke: C.navy, "stroke-width": 1.5 }, svg);
    sansText(svg, x + cw / 2, 30, c.title, { anchor: "middle", size: 15, weight: 700 });
    sansText(svg, x + cw / 2, 49, c.sub, { anchor: "middle", size: 13 });
    c.items.forEach((t, j) => {
      el("rect", { x: x + 14, y: 64 + j * 34, width: cw - 28, height: 26, rx: 13, fill: C.white, stroke: C.black, "stroke-width": 1.2 }, svg);
      sansText(svg, x + cw / 2, 77 + j * 34, t, { anchor: "middle", size: 13, color: C.black });
    });
  });
  el("line", { x1: x0, x2: x0 + 3 * cw + 2 * gap, y1: 262, y2: 262, stroke: C.black, "stroke-width": 1.75, "marker-end": head }, svg);
  sansText(svg, width / 2, 284, "more model knowledge, computation, and capability", { anchor: "middle", size: 13 });
  return svg;
}

/** One artificial neuron next to a small network built from many of them. */
export function neuronFigure({ width = 660, height = 230 } = {}) {
  const svg = svgBox(width, height, "Left: one neuron multiplies its inputs by weights, adds a bias, and passes the sum through an activation function. Right: a network of neurons in layers");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("nn"));
  const ins = [50, 110, 170];
  ins.forEach((y, i) => {
    mathText(svg, 30, y, `x${"₁₂₃"[i]}`, { size: 18 });
    el("line", { x1: 46, y1: y, x2: 186, y2: 110 + (y - 110) * 0.12, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, svg);
    mathText(svg, 110, y + (y - 110) * -0.46 - 10, `w${"₁₂₃"[i]}`, { size: 16, color: C.navy });
  });
  el("circle", { cx: 222, cy: 110, r: 34, fill: C.gold_light, stroke: C.black, "stroke-width": SW }, svg);
  el("line", { x1: 222, x2: 222, y1: 78, y2: 142, stroke: C.black, "stroke-width": 1 }, svg);
  mathText(svg, 206, 111, "Σ", { size: 20 });
  mathText(svg, 239, 111, "σ", { size: 20 });
  mathText(svg, 222, 166, "+ b", { size: 16, color: C.navy });
  el("line", { x1: 256, x2: 318, y1: 110, y2: 110, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, svg);
  mathText(svg, 326, 110, "o", { size: 18, anchor: "start" });
  sansText(svg, 180, 214, "o = σ(w₁x₁ + w₂x₂ + w₃x₃ + b)", { anchor: "middle", size: 13 });

  const layers = [3, 5, 5, 2], lx = (i) => 410 + i * 76;
  const ly = (n, j) => 110 + (j - (n - 1) / 2) * 38;
  layers.forEach((n, i) => {
    if (i < layers.length - 1) for (let j = 0; j < n; j++) for (let k = 0; k < layers[i + 1]; k++)
      el("line", { x1: lx(i), y1: ly(n, j), x2: lx(i + 1), y2: ly(layers[i + 1], k), stroke: C.gray, "stroke-width": 0.8 }, svg);
  });
  layers.forEach((n, i) => {
    for (let j = 0; j < n; j++) el("circle", { cx: lx(i), cy: ly(n, j), r: 11, fill: i === 0 ? C.white : C.gold_light, stroke: C.black, "stroke-width": 1.5 }, svg);
    sansText(svg, lx(i), 214, ["inputs", "hidden", "hidden", "outputs"][i], { anchor: "middle", size: 12 });
  });
  return svg;
}

/** The reinforcement-learning loop: an agent acts, and the environment returns a new state and a reward. */
export function mdpFigure({ width = 600, height = 200 } = {}) {
  const svg = svgBox(width, height, "An agent chooses an action; the environment returns the next state and a reward to the agent");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("mdp"));
  const box = (x, y, t, s) => {
    el("rect", { x: x - 80, y: y - 28, width: 160, height: 56, rx: 6, fill: C.gold_light, stroke: C.black, "stroke-width": SW }, svg);
    sansText(svg, x, y - 7, t, { anchor: "middle", size: 15, weight: 700, color: C.black });
    sansText(svg, x, y + 12, s, { anchor: "middle", size: 12 });
  };
  box(320, 40, "agent", "policy π(a | s)");
  box(320, 160, "environment", "the system being controlled");
  const wire = (d) => el("path", { d, fill: "none", stroke: C.black, "stroke-width": 1.75, "marker-end": head }, svg);
  wire("M400,40 H500 V160 H404");
  mathText(svg, 508, 100, "action aₜ", { anchor: "start", size: 17 });
  wire("M240,150 H160 V50 H236");
  wire("M240,170 H120 V30 H236");
  mathText(svg, 168, 100, "state sₜ₊₁", { anchor: "start", size: 17 });
  mathText(svg, 112, 100, "reward rₜ₊₁", { anchor: "end", size: 17 });
  return svg;
}

/** s-plane plot of closed-loop poles with .update(poles), poles as [re, im] pairs. */
export function polePlot({ width = 300, height = 260, xDomain = [-6, 2], yDomain = [-5, 5], title = "Closed-loop poles in the s-plane" } = {}) {
  const ax = planeAxes({ width, height, xDomain, yDomain, xlabel: "Re s", ylabel: "Im s", title });
  const [lo, hi] = xDomain;
  el("rect", { x: ax.sx(0), y: ax.sy(yDomain[1]), width: ax.sx(hi) - ax.sx(0), height: ax.sy(yDomain[0]) - ax.sy(yDomain[1]), fill: C.emphasis, "fill-opacity": 0.07 }, ax.layer);
  sansText(ax.layer, ax.sx(hi) - 4, ax.sy(yDomain[1]) + 10, "unstable", { anchor: "end", size: 11, color: C.emphasis });
  const marks = el("g", {}, ax.layer);
  ax.wrap.update = (poles) => {
    marks.replaceChildren();
    for (const [re, im] of poles) {
      const x = ax.sx(clamp(re, lo, hi)), y = ax.sy(clamp(im, yDomain[0], yDomain[1]));
      const col = re > 1e-9 ? C.emphasis : C.blue;
      el("path", { d: `M${x - 6},${y - 6}L${x + 6},${y + 6}M${x - 6},${y + 6}L${x + 6},${y - 6}`, stroke: col, "stroke-width": 3, "stroke-linecap": "round" }, marks);
    }
  };
  return ax.wrap;
}

// ---------------------------------------------------------------------------
// Animated scenes for the demos
// ---------------------------------------------------------------------------

/** Two spring-mass-dampers, one under open-loop control and one under feedback, with a target line. */
export function twoCartScene({ width = 640, height = 230, pxPerMeter = 170, a = 1 } = {}) {
  const svg = svgBox(width, height, "Two carts on springs: the top one is driven by a precomputed force (open loop), the bottom one by feedback from its measured position (closed loop); a dashed line marks the target position");
  svg.classList.add("me-panel");
  const wallX = 40, rest = 170, cw = 64, ch = 46;
  const headO = arrowMarker(svg, nextId("tcO"), C.orange);
  const xa = rest + a * pxPerMeter;
  el("line", { x1: xa + cw / 2, x2: xa + cw / 2, y1: 12, y2: height - 12, stroke: C.navy, "stroke-width": 1.5, "stroke-dasharray": "6,5" }, svg);
  sansText(svg, xa + cw / 2 + 6, 16, "target", { size: 12 });
  const rows = [{ y: 92, label: "open loop", col: C.blue }, { y: 200, label: "closed loop", col: C.orange }].map(({ y, label, col }) => {
    hatch(svg, wallX, y - 74, wallX, y, "left");
    hatch(svg, wallX, y, width - 20, y, "below");
    sansText(svg, wallX + 8, y - 66, label, { size: 13, weight: 700, color: col });
    const spring = el("path", { fill: "none", stroke: C.black, "stroke-width": 1.75 }, svg);
    const damper = el("g", {}, svg);
    const cart = el("g", {}, svg);
    el("rect", { x: 0, y: -ch, width: cw, height: ch - 8, fill: col, "fill-opacity": 0.3, stroke: C.black, "stroke-width": SW }, cart);
    for (const cx of [14, cw - 14]) el("circle", { cx, cy: -4, r: 4, fill: C.white, stroke: C.black, "stroke-width": 1.5 }, cart);
    mathText(cart, cw / 2, -ch / 2 - 4, "m", { size: 17 });
    const dist = el("line", { stroke: C.orange, "stroke-width": 2.5, "marker-end": headO }, svg);
    const distLabel = mathText(svg, 0, 0, "d", { size: 16, color: C.orange });
    return { y, spring, damper, cart, dist, distLabel };
  });
  svg.update = ({ xs = [0, 0], d = 0 } = {}) => {
    rows.forEach((r, i) => {
      const xc = rest + xs[i] * pxPerMeter, yS = r.y - 34, yD = r.y - 16;
      r.cart.setAttribute("transform", `translate(${xc},${r.y})`);
      r.spring.setAttribute("d", springPath(wallX, yS, xc, yS, { coils: 6, amp: 7, lead: 10 }));
      r.damper.replaceChildren();
      const mid = wallX + (xc - wallX) * 0.45;
      el("path", { d: `M${wallX},${yD}H${mid}M${mid},${yD - 7}V${yD + 7}M${mid - 16},${yD - 9}H${mid + 10}M${mid - 16},${yD + 9}H${mid + 10}M${mid + 10},${yD}H${xc}`, fill: "none", stroke: C.black, "stroke-width": 1.75 }, r.damper);
      const show = Math.abs(d) > 1e-9;
      const L = 18 + 30 * Math.min(1, Math.abs(d));
      const x0 = xc + cw + 6;
      r.dist.setAttribute("x1", d > 0 ? x0 : x0 + L); r.dist.setAttribute("x2", d > 0 ? x0 + L : x0);
      r.dist.setAttribute("y1", r.y - 26); r.dist.setAttribute("y2", r.y - 26);
      r.dist.style.display = show ? null : "none";
      r.distLabel.setAttribute("x", x0 + L / 2); r.distLabel.setAttribute("y", r.y - 40);
      r.distLabel.style.display = show ? null : "none";
    });
  };
  svg.update({});
  return svg;
}

/** A spacecraft that turns about one axis with a pair of on-off thrusters. */
export function spacecraftScene({ width = 640, height = 220 } = {}) {
  const svg = svgBox(width, height, "A spacecraft seen from above, turning to point its antenna at a target direction; thruster plumes show when the on-off thrusters fire");
  svg.classList.add("me-panel");
  const cx = 250, cy = 112;
  for (let i = 0; i < 40; i++) el("circle", { cx: (i * 151) % width, cy: (i * 67) % height, r: i % 3 ? 1 : 1.6, fill: C.gray_light }, svg);
  el("line", { x1: cx, y1: cy, x2: cx + 220, y2: cy, stroke: C.navy, "stroke-width": 1.5, "stroke-dasharray": "6,5" }, svg);
  sansText(svg, cx + 224, cy, "target direction", { size: 12 });
  const arc = el("path", { fill: "none", stroke: C.black, "stroke-width": 1.5 }, svg);
  const thLabel = mathText(svg, 0, 0, "θ", { size: 17 });
  const g = el("g", {}, svg);
  const plumes = [];
  // Panels, body, antenna.
  for (const s of [-1, 1]) {
    el("rect", { x: -14, y: s > 0 ? 26 : -86, width: 28, height: 60, fill: C.blue, "fill-opacity": 0.6, stroke: C.black, "stroke-width": 1.2 }, g);
    for (let k = 1; k < 4; k++) el("line", { x1: -14, x2: 14, y1: (s > 0 ? 26 : -86) + 15 * k, y2: (s > 0 ? 26 : -86) + 15 * k, stroke: C.gray_light, "stroke-width": 0.8 }, g);
    el("line", { x1: 0, x2: 0, y1: 18 * s, y2: 26 * s, stroke: C.black, "stroke-width": 2 }, g);
  }
  el("rect", { x: -24, y: -18, width: 48, height: 36, rx: 4, fill: C.gold_light, stroke: C.black, "stroke-width": SW }, g);
  el("path", { d: "M24,0 H44 M44,-16 Q60,0 44,16", fill: "none", stroke: C.black, "stroke-width": 2 }, g);
  // Thrusters at the body's corners. Counterclockwise torque: exhaust down at the right edge and up at the left edge.
  for (const [x, y, dy, sgn] of [[20, 18, 1, 1], [-20, -18, -1, 1], [20, -18, -1, -1], [-20, 18, 1, -1]]) {
    const p = el("path", { d: `M${x - 5},${y} L${x + 5},${y} L${x},${y + dy * 22} Z`, fill: C.orange, stroke: C.orange, "stroke-width": 1 }, g);
    p.dataset.sgn = String(sgn);
    plumes.push(p);
  }
  const msg = sansText(svg, width - 16, 20, "", { anchor: "end", size: 13, weight: 700 });
  svg.update = ({ theta = 0, u = 0 } = {}) => {
    // Positive theta is counterclockwise; the screen's y axis points down.
    g.setAttribute("transform", `translate(${cx},${cy}) rotate(${(-theta * 180) / Math.PI})`);
    const R = 130, a = -theta;
    const sweep = theta > 0 ? 0 : 1;
    arc.setAttribute("d", Math.abs(theta) < 0.02 ? "" : `M${cx + R},${cy} A${R},${R} 0 0 ${sweep} ${cx + R * Math.cos(a)},${cy + R * Math.sin(a)}`);
    thLabel.setAttribute("x", cx + (R + 16) * Math.cos(a / 2)); thLabel.setAttribute("y", cy + (R + 16) * Math.sin(a / 2));
    thLabel.style.display = Math.abs(theta) < 0.05 ? "none" : null;
    for (const p of plumes) p.style.display = u !== 0 && Math.sign(u) === Number(p.dataset.sgn) ? null : "none";
    msg.textContent = u > 0 ? "thrusters: counterclockwise" : u < 0 ? "thrusters: clockwise" : "thrusters off";
    msg.setAttribute("fill", u === 0 ? C.gray : C.orange);
  };
  svg.update({});
  return svg;
}

/** A quadcopter holding altitude under a target line, with its thrust and payload drawn. */
export function droneScene({ width = 260, height = 300, pxPerMeter = 62, yMax = 4 } = {}) {
  const svg = svgBox(width, height, "A quadcopter carrying a payload climbs toward a target altitude marked by a dashed line; an arrow shows its thrust");
  svg.classList.add("me-panel");
  const yG = height - 24, xC = 160;
  const py = (x) => yG - x * pxPerMeter;
  hatch(svg, 60, yG, width - 10, yG, "below");
  el("line", { x1: 52, x2: 52, y1: yG, y2: py(yMax), stroke: C.navy, "stroke-width": 1.2 }, svg);
  for (let v = 0; v <= yMax; v++) {
    el("line", { x1: 46, x2: 52, y1: py(v), y2: py(v), stroke: C.navy, "stroke-width": 1.2 }, svg);
    sansText(svg, 42, py(v), `${v} m`, { anchor: "end", size: 13, color: C.gray });
  }
  const target = el("line", { x1: 60, x2: width - 10, stroke: C.navy, "stroke-width": 1.5, "stroke-dasharray": "6,5" }, svg);
  const tLabel = sansText(svg, 64, 0, "target", { anchor: "start", size: 12 });
  const headO = arrowMarker(svg, nextId("drO"), C.orange);
  const thrust = el("line", { stroke: C.orange, "stroke-width": 3, "marker-end": headO }, svg);
  const g = el("g", {}, svg);
  const payload = el("rect", { fill: C.gray_light, stroke: C.black, "stroke-width": 1.5 }, g);
  const tether = el("line", { x1: 0, x2: 0, y1: 6, stroke: C.black, "stroke-width": 1.2 }, g);
  el("rect", { x: -26, y: -6, width: 52, height: 12, rx: 4, fill: C.gold_light, stroke: C.black, "stroke-width": SW }, g);
  for (const s of [-1, 1]) {
    el("line", { x1: 26 * s, x2: 44 * s, y1: 0, y2: -8, stroke: C.black, "stroke-width": 3 }, g);
    el("ellipse", { cx: 44 * s, cy: -11, rx: 20, ry: 3.5, fill: C.gray_light, stroke: C.black, "stroke-width": 1.2 }, g);
  }
  const msg = sansText(svg, width - 12, 16, "", { anchor: "end", size: 12, weight: 700 });
  svg.update = ({ x = 1, u = 0, r = 2, m = 1, uMax = 40 } = {}) => {
    const yy = py(Math.min(x, yMax + 0.3));
    const side = 10 + 8 * m;
    payload.setAttribute("x", -side / 2); payload.setAttribute("y", 14); payload.setAttribute("width", side); payload.setAttribute("height", side * 0.8);
    tether.setAttribute("y2", 14);
    const lift = 18 + side * 0.8;
    g.setAttribute("transform", `translate(${xC},${yy - lift})`);
    target.setAttribute("y1", py(r)); target.setAttribute("y2", py(r));
    tLabel.setAttribute("y", py(r) - 8);
    const L = 70 * (u / uMax);
    thrust.setAttribute("x1", xC); thrust.setAttribute("x2", xC);
    thrust.setAttribute("y1", yy - lift - 16); thrust.setAttribute("y2", yy - lift - 16 - L);
    thrust.style.display = L > 6 ? null : "none";
    msg.textContent = x > yMax + 0.2 ? "↑ above the view" : "";
    msg.setAttribute("fill", C.emphasis);
  };
  svg.update({});
  return svg;
}

/** A self-balancing scooter seen from the side. Positive lean is backward (to the left). The view follows the scooter. */
export function scooterScene({ width = 640, height = 210, pxPerUnit = 70 } = {}) {
  const svg = svgBox(width, height, "A rider on a self-balancing two-wheeled scooter, seen from the side; the controller drives the wheel to keep the rider upright and reach the desired speed");
  svg.classList.add("me-panel");
  const yG = height - 26, xC = width / 2, R = 22, Lp = 120;
  const ground = el("g", {}, svg);
  hatch(svg, 10, yG, width - 10, yG, "below");
  const g = el("g", {}, svg);
  const rider = el("g", {}, g);
  el("line", { x1: 0, y1: 0, x2: 0, y2: -Lp + 40, stroke: C.black, "stroke-width": 4 }, rider);
  el("line", { x1: -14, x2: 14, y1: -Lp + 40, y2: -Lp + 40, stroke: C.black, "stroke-width": 4, "stroke-linecap": "round" }, rider);
  el("path", { d: `M-6,-6 L-4,${-Lp + 50} L4,${-Lp + 50} L8,-6 Z`, fill: C.blue, "fill-opacity": 0.35, stroke: C.black, "stroke-width": 1.5 }, rider);
  el("path", { d: `M-10,${-Lp + 50} L-12,${-Lp - 4} L12,${-Lp - 4} L10,${-Lp + 50} Z`, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, rider);
  el("circle", { cx: 0, cy: -Lp - 16, r: 11, fill: C.gold_light, stroke: C.black, "stroke-width": 1.5 }, rider);
  el("path", { d: `M10,${-Lp + 46} L14,${-Lp + 42}`, stroke: C.black, "stroke-width": 3 }, rider);
  el("rect", { x: -20, y: -6, width: 40, height: 6, fill: C.navy, stroke: C.black, "stroke-width": 1 }, g);
  const wheel = el("g", {}, g);
  el("circle", { cx: 0, cy: 0, r: R, fill: C.gray_light, stroke: C.black, "stroke-width": SW }, wheel);
  el("line", { x1: -R, x2: R, y1: 0, y2: 0, stroke: C.black, "stroke-width": 1.5 }, wheel);
  el("line", { x1: 0, x2: 0, y1: -R, y2: R, stroke: C.black, "stroke-width": 1.5 }, wheel);
  el("line", { x1: 0, x2: 0, y1: -Lp - 30, y2: 6, stroke: C.gray, "stroke-width": 1.2, "stroke-dasharray": "5,4" }, svg).setAttribute("transform", `translate(${xC},${yG - R})`);
  const head = arrowMarker(svg, nextId("scB"), C.blue);
  const vArrow = el("line", { stroke: C.blue, "stroke-width": 3, "marker-end": head }, svg);
  const vLabel = mathText(svg, 0, 0, "v", { size: 17, color: C.blue });
  svg.update = ({ x = 0, theta = 0, v = 0 } = {}) => {
    ground.replaceChildren();
    const off = x * pxPerUnit;
    for (let k = Math.floor((off - xC) / 60) - 1; k <= Math.ceil((off + xC) / 60) + 1; k++) {
      const px = xC + k * 60 - off;
      el("line", { x1: px, x2: px, y1: yG, y2: yG - (k === 0 ? 30 : 8), stroke: k === 0 ? C.navy : C.gray, "stroke-width": k === 0 ? 2 : 1.2 }, ground);
      if (k === 0) sansText(ground, px + 4, yG - 34, "start", { size: 11 });
    }
    g.setAttribute("transform", `translate(${xC},${yG - R})`);
    rider.setAttribute("transform", `rotate(${(-theta * 180) / Math.PI})`);
    wheel.setAttribute("transform", `rotate(${((x * pxPerUnit) / R) * (180 / Math.PI)})`);
    const L = 60 * clamp(v, -1.5, 1.5);
    vArrow.setAttribute("x1", xC); vArrow.setAttribute("x2", xC + L);
    vArrow.setAttribute("y1", yG - R - 60 + 0); vArrow.setAttribute("y2", yG - R - 60);
    vArrow.setAttribute("transform", `translate(0,${-0})`);
    vArrow.style.display = Math.abs(L) > 4 ? null : "none";
    vLabel.setAttribute("x", xC + L + (L > 0 ? 12 : -12)); vLabel.setAttribute("y", yG - R - 60);
    vLabel.style.display = Math.abs(L) > 4 ? null : "none";
  };
  svg.update({});
  return svg;
}

/** Two overhead cranes moving a hanging load, one with the raw command and one with input shaping. */
export function craneScene({ width = 640, height = 330, pxPerMeter = 105, ropePx = 20 } = {}) {
  const svg = svgBox(width, height, "Two overhead cranes carry a load on a rope to a target; the top crane uses the operator's command and the bottom crane uses an input-shaped command");
  svg.classList.add("me-panel");
  const x0 = 90;
  const rows = [{ y: 30, label: "unshaped command", col: C.blue }, { y: 190, label: "shaped command", col: C.orange }].map(({ y, label, col }) => {
    el("line", { x1: 40, x2: width - 40, y1: y + 10, y2: y + 10, stroke: C.black, "stroke-width": 4 }, svg);
    sansText(svg, 40, y - 6, label, { size: 13, weight: 700, color: col });
    const tx = x0 + 4 * pxPerMeter;
    el("line", { x1: tx, x2: tx, y1: y + 16, y2: y + 140, stroke: C.navy, "stroke-width": 1.5, "stroke-dasharray": "6,5" }, svg);
    const trolley = el("g", {}, svg);
    el("rect", { x: -20, y: -2, width: 40, height: 14, fill: C.gold_light, stroke: C.black, "stroke-width": SW }, trolley);
    for (const s of [-1, 1]) el("circle", { cx: 12 * s, cy: -2, r: 4, fill: C.white, stroke: C.black, "stroke-width": 1.5 }, trolley);
    const rope = el("line", { stroke: C.black, "stroke-width": 1.5 }, svg);
    const load = el("rect", { width: 26, height: 20, fill: col, "fill-opacity": 0.4, stroke: C.black, "stroke-width": SW }, svg);
    return { y: y + 12, trolley, rope, load };
  });
  sansText(svg, x0 + 4 * pxPerMeter + 6, 28, "target", { size: 12 });
  svg.update = ({ xs = [0, 0], phis = [0, 0], L = 2 } = {}) => {
    rows.forEach((r, i) => {
      const tx = x0 + xs[i] * pxPerMeter;
      r.trolley.setAttribute("transform", `translate(${tx},${r.y})`);
      const lp = ropePx * L;
      const lx = tx + lp * Math.sin(phis[i]), ly = r.y + 12 + lp * Math.cos(phis[i]);
      r.rope.setAttribute("x1", tx); r.rope.setAttribute("y1", r.y + 12); r.rope.setAttribute("x2", lx); r.rope.setAttribute("y2", ly);
      r.load.setAttribute("x", lx - 13); r.load.setAttribute("y", ly);
      r.load.setAttribute("transform", `rotate(${(-phis[i] * 180) / Math.PI} ${lx} ${ly})`);
    });
  };
  svg.update({});
  return svg;
}

/** An inverted pendulum on a cart. The view follows the cart. */
export function cartPendulumScene({ width = 640, height = 230, rodPx = 120, pxPerMeter = 120 } = {}) {
  const svg = svgBox(width, height, "An inverted pendulum on a cart; the controller moves the cart to keep the pendulum upright");
  svg.classList.add("me-panel");
  const yG = height - 24, xC = width / 2;
  const track = el("g", {}, svg);
  hatch(svg, 10, yG, width - 10, yG, "below");
  el("line", { x1: xC, x2: xC, y1: yG - 30, y2: yG - 30 - rodPx - 20, stroke: C.gray, "stroke-width": 1.2, "stroke-dasharray": "5,4" }, svg);
  const g = el("g", {}, svg);
  el("rect", { x: -36, y: -30, width: 72, height: 24, fill: C.gold_light, stroke: C.black, "stroke-width": SW }, g);
  for (const s of [-1, 1]) el("circle", { cx: 22 * s, cy: -6, r: 6, fill: C.white, stroke: C.black, "stroke-width": 1.5 }, g);
  const pend = el("g", {}, g);
  el("line", { x1: 0, y1: -30, x2: 0, y2: -30 - rodPx, stroke: C.black, "stroke-width": 4, "stroke-linecap": "round" }, pend);
  el("circle", { cx: 0, cy: -30 - rodPx, r: 11, fill: C.blue, "fill-opacity": 0.5, stroke: C.black, "stroke-width": 1.5 }, pend);
  el("circle", { cx: 0, cy: -30, r: 4, fill: C.white, stroke: C.black, "stroke-width": 1.5 }, g);
  const headO = arrowMarker(svg, nextId("cpO"), C.orange);
  const uArrow = el("line", { stroke: C.orange, "stroke-width": 3, "marker-end": headO }, svg);
  const msg = sansText(svg, width - 16, 18, "", { anchor: "end", size: 13, weight: 700, color: C.emphasis });
  svg.update = ({ x = 0, theta = 0, u = 0, uMax = 30, fell = false } = {}) => {
    track.replaceChildren();
    const off = x * pxPerMeter;
    for (let k = Math.floor((off - xC) / 50) - 1; k <= Math.ceil((off + xC) / 50) + 1; k++) {
      const px = xC + k * 50 - off;
      el("line", { x1: px, x2: px, y1: yG, y2: yG - (k === 0 ? 26 : 7), stroke: k === 0 ? C.navy : C.gray, "stroke-width": k === 0 ? 2 : 1.2 }, track);
      if (k === 0) sansText(track, px + 4, yG - 30, "start", { size: 11 });
    }
    g.setAttribute("transform", `translate(${xC},${yG})`);
    // theta > 0 leans the pendulum to the left, matching the slides' figure.
    pend.setAttribute("transform", `rotate(${(-theta * 180) / Math.PI} 0 -30)`);
    const L = 80 * clamp(u / uMax, -1, 1);
    uArrow.setAttribute("x1", xC + (L > 0 ? 40 : -40)); uArrow.setAttribute("x2", xC + (L > 0 ? 40 : -40) + L);
    uArrow.setAttribute("y1", yG - 18); uArrow.setAttribute("y2", yG - 18);
    uArrow.style.display = Math.abs(L) > 4 ? null : "none";
    msg.textContent = fell ? "✕ the pendulum fell" : "";
  };
  svg.update({});
  return svg;
}

/** Scatter plot of data with the neuron's current fit. */
export function fitPlot({ width = 330, height = 260 } = {}) {
  const ax = planeAxes({ width, height, xDomain: [-1.2, 1.2], yDomain: [-1, 1.6], xlabel: "x", ylabel: "y", title: "Data points and the neuron's output" });
  const pts = el("g", {}, ax.layer);
  const curve = el("path", { fill: "none", stroke: C.orange, "stroke-width": LINE.curve }, ax.layer);
  ax.wrap.update = ({ xs, ys, f }) => {
    pts.replaceChildren();
    xs.forEach((x, i) => el("circle", { cx: ax.sx(x), cy: ax.sy(ys[i]), r: 4, fill: C.blue, stroke: C.white, "stroke-width": 1 }, pts));
    const d = [];
    for (let k = 0; k <= 80; k++) {
      const x = -1.2 + (2.4 * k) / 80, y = f(x);
      if (isFinite(y)) d.push(`${d.length ? "L" : "M"}${ax.sx(x).toFixed(1)},${ax.sy(clamp(y, -1, 1.6)).toFixed(1)}`);
    }
    curve.setAttribute("d", d.join(""));
  };
  return ax.wrap;
}
