// Chapter 1 (Introduction): drawings and models for the demos.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, el, mathText, sansText, arrowMarker, nextId, hatch, fmt, planeAxes } from "./me3017.js";
import { droneShape, carShape, armShape, armPoints, pedestalShape } from "./ch01-play.js";

function svgBox(width, height, title) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img", class: "me-panel" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = title;
  return svg;
}

/** Curved arrow on a circle of radius r about (cx, cy), from angle a0 to a1 (degrees, screen frame). */
function arcArrow(parent, cx, cy, r, a0, a1, head, color = C.black) {
  const p = (a) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const [xs, ys] = p(a0), [xe, ye] = p(a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0, sweep = a1 > a0 ? 1 : 0;
  return el("path", { d: `M${xs},${ys} A${r},${r} 0 ${large} ${sweep} ${xe},${ye}`, fill: "none", stroke: color, "stroke-width": 1.75, "marker-end": head }, parent);
}

/**
 * The three robots of Demos 1.1 to 1.3, drawn with the demos' own shapes and
 * labeled with their inputs: the drone seen from the side, the car seen from
 * above, and the two-link arm holding the box.
 */
export function systemsGallery({ width = 660, height = 250 } = {}) {
  const svg = svgBox(width, height, "A quadrotor drone with rotor thrusts, a car with steering angle and speed, and a two-link robot arm with joint torques");
  const head = arrowMarker(svg, nextId("gal"));
  const navyHead = arrowMarker(svg, nextId("gal"), C.navy);
  const panel = (i) => el("g", { transform: `translate(${i * 220},0)` }, svg);

  // Drone, side view, with its rotor thrusts and weight.
  const d = panel(0);
  const k = 2.6, rotors = droneShape(el("g", { transform: "translate(110,118)" }, d), k);
  for (const [i, x] of rotors.entries()) {
    el("line", { x1: 110 + x, y1: 118 - 12 * k - 4, x2: 110 + x, y2: 40, stroke: C.navy, "stroke-width": 2.5, "marker-end": navyHead }, d);
    mathText(d, 110 + x + (i ? 16 : -16), 50, i ? "f₂" : "f₁", { size: 20, color: C.navy });
  }
  el("line", { x1: 110, y1: 118 + 7 * k + 4, x2: 110, y2: 172, stroke: C.black, "stroke-width": 2, "marker-end": head }, d);
  mathText(d, 122, 162, "mg", { size: 18, anchor: "start" });
  el("line", { x1: 24, y1: 208, x2: 64, y2: 208, stroke: C.navy, "stroke-width": 1.5, "marker-end": navyHead }, d);
  el("line", { x1: 24, y1: 208, x2: 24, y2: 172, stroke: C.navy, "stroke-width": 1.5, "marker-end": navyHead }, d);
  mathText(d, 70, 208, "x", { size: 17, anchor: "start", color: C.navy });
  mathText(d, 24, 162, "y", { size: 17, color: C.navy });
  sansText(d, 110, 238, "quadrotor drone", { anchor: "middle", size: 13 });

  // Car, top view, pointing up, with its front wheels steered left.
  const c = panel(1), delta = 0.35, cs = 27;
  el("path", { d: "M110,78 C110,42 86,22 40,18", fill: "none", stroke: C.gray, "stroke-width": 1.5, "stroke-dasharray": "5,4" }, c);
  sansText(c, 40, 34, "planned path", { size: 11, color: C.gray, anchor: "middle" });
  carShape(el("g", { transform: "translate(110,138) rotate(-90)" }, c), cs, { wheels: { delta } });
  const [wx, wy] = [110 + 0.8 * cs, 138 - 1.35 * cs];
  // The steering angle, between the car's axis and the front wheel's.
  const ray = (a, r0, r1) => el("line", { x1: wx + r0 * Math.sin(a), y1: wy - r0 * Math.cos(a), x2: wx + r1 * Math.sin(a), y2: wy - r1 * Math.cos(a), stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "3,3" }, c);
  ray(0, 16, 54); ray(-delta, 16, 54);
  arcArrow(c, wx, wy, 46, -90 - (delta * 180) / Math.PI, -90, null, C.gray);
  mathText(c, wx + 10, wy - 50, "δ", { size: 18, anchor: "start" });
  el("line", { x1: 60, y1: 165, x2: 60, y2: 115, stroke: C.black, "stroke-width": 2, "marker-end": head }, c);
  mathText(c, 50, 137, "v", { size: 18, anchor: "end" });
  sansText(c, 110, 238, "car, seen from above", { anchor: "middle", size: 13 });

  // Two-link robot arm holding the box, with its joint torques.
  const r = panel(2), s = 150, X = (x) => 66 + s * x, Y = (y) => 206 - s * y;
  hatch(r, 36, 206, 196, 206, "below");
  el("line", { x1: 36, y1: 206, x2: 196, y2: 206, stroke: C.black, "stroke-width": 2 }, r);
  pedestalShape(r, X, Y);
  const [base, elbow, wrist] = armPoints([(70 * Math.PI) / 180, (-100 * Math.PI) / 180]).map(([x, y]) => [X(x), Y(y)]);
  const box = 0.08 * s;
  el("rect", { x: wrist[0] - box / 2, y: wrist[1] + 0.1 * s - box / 2, width: box, height: box, rx: 2, fill: C.orange_fill, stroke: C.black, "stroke-width": 1.5 }, r);
  armShape(r, base, elbow, wrist, s, box / 2 + 2);
  arcArrow(r, base[0], base[1], 26, 190, 290, head);
  arcArrow(r, elbow[0], elbow[1], 26, 110, 220, head);
  mathText(r, base[0] - 34, base[1] - 24, "τ₁", { size: 18 });
  mathText(r, elbow[0] - 36, elbow[1] - 14, "τ₂", { size: 18 });
  sansText(r, 110, 238, "robot arm", { anchor: "middle", size: 13 });
  return svg;
}

/**
 * Block diagrams in the slide style. kind is "system", "open", "closed",
 * or "integrator" (the loop x' = f(x) + u).
 */
export function blockDiagram(kind = "system", { width = 640 } = {}) {
  const heights = { system: 90, open: 120, closed: 170, integrator: 160 };
  const height = heights[kind];
  const names = {
    system: "Block diagram: an input enters a system, which produces an output",
    open: "Open-loop block diagram: a reference input enters the controller, the controller's output and a disturbance enter the plant, and the plant produces the output",
    closed: "Closed-loop block diagram: the output is fed back and subtracted from the reference to form an error, which enters the controller",
    integrator: "Block diagram of x-dot equals f of x plus u: the sum of u and f(x) is integrated to give x, which is fed back through f",
  };
  const svg = svgBox(width, height, names[kind]);
  const head = arrowMarker(svg, nextId("blk"));
  const arrow = (x1, y1, x2, y2) => el("line", { x1, y1, x2, y2, stroke: C.black, "stroke-width": 1.75, "marker-end": head }, svg);
  const line = (pts) => el("path", { d: pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(""), fill: "none", stroke: C.black, "stroke-width": 1.75 }, svg);
  const block = (x, y, w, h, text, math = false) => {
    el("rect", { x, y: y - h / 2, width: w, height: h, fill: C.gold_light, stroke: C.black, "stroke-width": 1.75 }, svg);
    const t = (math ? mathText : sansText)(svg, x + w / 2, y + (math ? 1 : 0), text, { anchor: "middle", size: math ? 22 : 15 });
    if (text === "∫") { t.setAttribute("font-style", "normal"); t.setAttribute("font-size", 28); }
  };
  // A summer, with the sign of each input beside its arrow: signs = { left, top, bottom }.
  const sum = (x, y, signs) => {
    el("circle", { cx: x, cy: y, r: 9, fill: C.summer, stroke: C.black, "stroke-width": 1.75 }, svg);
    const off = { left: [-16, -11], top: [11, -16], bottom: [11, 20] };
    for (const [side, sign] of Object.entries(signs)) sansText(svg, x + off[side][0], y + off[side][1], sign, { anchor: "middle", size: 15, color: C.black, weight: 700 });
  };
  const label = (x, y, text, anchor = "middle") => sansText(svg, x, y, text, { anchor, size: 14 });

  if (kind === "system") {
    const y = 48;
    label(110, y, "input", "end");
    arrow(120, y, 250, y);
    block(252, y, 136, 46, "system");
    arrow(388, y, 518, y);
    label(528, y, "output", "start");
  } else if (kind === "open") {
    const y = 72;
    label(84, y - 9, "reference"); label(84, y + 9, "input");
    arrow(140, y, 196, y);
    block(198, y, 130, 46, "controller");
    arrow(328, y, 369, y);
    sum(378, y, { left: "+", top: "+" });
    label(378, 20, "disturbance");
    arrow(378, 30, 378, y - 10);
    arrow(387, y, 436, y);
    block(438, y, 110, 46, "plant");
    arrow(548, y, 588, y);
    label(594, y, "output", "start");
  } else if (kind === "closed") {
    const y = 66;
    label(48, y, "reference");
    arrow(96, y, 132, y);
    sum(141, y, { left: "+", bottom: "−" });
    label(174, y - 16, "error");
    arrow(150, y, 196, y);
    block(198, y, 130, 46, "controller");
    arrow(328, y, 369, y);
    sum(378, y, { left: "+", top: "+" });
    label(378, 16, "disturbance");
    arrow(378, 26, 378, y - 10);
    arrow(387, y, 436, y);
    block(438, y, 110, 46, "plant");
    arrow(548, y, 588, y);
    label(594, y, "output", "start");
    line([[570, y], [570, 136], [141, 136]]);
    arrow(141, 136, 141, y + 10);
    label(356, 156, "measured output, fed back");
  } else if (kind === "integrator") {
    const y = 56;
    mathText(svg, 120, y, "u", { size: 22, anchor: "end" });
    arrow(128, y, 200, y);
    sum(209, y, { left: "+", bottom: "+" });
    arrow(218, y, 318, y);
    mathText(svg, 268, y - 18, "ẋ", { size: 22 });
    block(320, y, 62, 46, "∫", true);
    arrow(382, y, 520, y);
    mathText(svg, 530, y, "x", { size: 22, anchor: "start" });
    line([[460, y], [460, 126], [352, 126]]);
    block(290, 126, 62, 40, "f", true);
    line([[290, 126], [209, 126]]);
    arrow(209, 126, 209, y + 10);
  }
  return svg;
}

/**
 * The static-versus-dynamic example from the slides: a bar on a pin, turned
 * by an input angular velocity u. The dot's speed depends only on u now; its
 * height depends on how u has varied. Returns an <svg> with .update({ theta, u }).
 */
export function crankSchematic({ width = 640, height = 250, rPx = 110 } = {}) {
  const svg = svgBox(width, height, "A bar turning on a pin, with a dot at one end and its height above the pin marked");
  const head = arrowMarker(svg, nextId("crk"));
  const px = 300, py = 120;
  el("path", { d: `M${px},${py} L${px - 34},${py + 100} L${px + 34},${py + 100} Z`, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  hatch(svg, px - 70, py + 100, px + 70, py + 100, "below");
  el("line", { x1: px - rPx - 50, x2: px + rPx + 60, y1: py, y2: py, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
  const bar = el("g", {}, svg);
  el("rect", { x: px - rPx - 22, y: py - 9, width: 2 * rPx + 44, height: 18, rx: 2, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, bar);
  el("circle", { cx: px + rPx, cy: py, r: 7, fill: C.orange_fill, stroke: C.black, "stroke-width": 1.5 }, bar);
  el("circle", { cx: px, cy: py, r: 5, fill: C.white, stroke: C.black, "stroke-width": 1.75 }, svg);
  const hLine = el("line", { stroke: C.black, "stroke-width": 1.5, "marker-end": head }, svg);
  const hLabel = mathText(svg, 0, 0, "h", { size: 22, anchor: "start" });
  const spin = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2.25, "marker-end": arrowMarker(svg, nextId("crkU"), C.blue) }, svg);
  const uLabel = mathText(svg, px - 72, py + 52, "u", { size: 22, color: C.blue, anchor: "end" });

  svg.update = ({ theta = 0, u = 0 } = {}) => {
    // theta is counterclockwise on screen, so the dot rises for positive theta.
    bar.setAttribute("transform", `rotate(${(-theta * 180) / Math.PI} ${px} ${py})`);
    const dx = px + rPx * Math.cos(theta), dy = py - rPx * Math.sin(theta);
    const show = Math.abs(dy - py) > 20;
    // The arrow runs from the pin's level to the edge of the dot, and its label sits on the side away from the pin.
    const side = dx >= px ? 1 : -1;
    hLine.setAttribute("x1", dx); hLine.setAttribute("x2", dx);
    hLine.setAttribute("y1", py); hLine.setAttribute("y2", dy + (dy < py ? 9 : -9));
    hLine.setAttribute("visibility", show ? "visible" : "hidden");
    hLabel.setAttribute("x", dx + 16 * side); hLabel.setAttribute("text-anchor", side > 0 ? "start" : "end"); hLabel.setAttribute("y", (py + dy) / 2);
    hLabel.setAttribute("visibility", Math.abs(dy - py) > 40 ? "visible" : "hidden");
    const r = 44, mag = Math.min(1, Math.abs(u) / 2), span = 40 + 200 * mag;
    const a0 = 150, a1 = u >= 0 ? a0 - span : a0 + span;
    const pt = (a) => [px + r * Math.cos((a * Math.PI) / 180), py + r * Math.sin((a * Math.PI) / 180)];
    const [xs, ys] = pt(a0), [xe, ye] = pt(a1);
    spin.setAttribute("d", `M${xs},${ys} A${r},${r} 0 ${span > 180 ? 1 : 0} ${u >= 0 ? 0 : 1} ${xe},${ye}`);
    spin.setAttribute("visibility", Math.abs(u) > 0.02 ? "visible" : "hidden");
    uLabel.setAttribute("visibility", Math.abs(u) > 0.02 ? "visible" : "hidden");
  };
  svg.update({});
  return svg;
}

/**
 * A ball rolling off a cliff of height h, with the path a no-drag model
 * predicts and the path the ball takes with drag. World units are meters.
 * Returns an <svg> with .setPaths(model, actual) and .update({ model, actual }),
 * where each path is { x, y } arrays and each position is [x, y].
 */
export function cliffScene({ width = 640, height = 300, h = 20, xMax = 42 } = {}) {
  const svg = svgBox(width, height, "A ball leaves the top of a cliff; a dashed path shows the model's prediction and a solid path the motion with drag");
  const s = 12, ox = 8 * s + 10, oy = height - 30;
  const X = (x) => ox + x * s, Y = (y) => oy - y * s;
  el("rect", { x: X(-8), y: Y(h), width: 8 * s, height: h * s, fill: C.gold_pale }, svg);
  hatch(svg, X(-8), Y(h), X(0), Y(h), "below");
  hatch(svg, X(0), Y(h), X(0), Y(0), "left");
  hatch(svg, X(0), Y(0), X(xMax), Y(0), "below");
  const head = arrowMarker(svg, nextId("clf"));
  el("line", { x1: X(-5.5), x2: X(-5.5), y1: Y(h) + 6, y2: Y(0) - 2, stroke: C.black, "stroke-width": 1.25, "marker-start": head, "marker-end": head }, svg);
  mathText(svg, X(-6.2), Y(h / 2), "h", { size: 20, anchor: "end" });
  const modelPath = el("path", { fill: "none", stroke: C.orange, "stroke-width": LINE.curve, "stroke-dasharray": "6,5" }, svg);
  const actualPath = el("path", { fill: "none", stroke: C.blue, "stroke-width": LINE.curve }, svg);
  const modelMark = el("g", {}, svg), actualMark = el("g", {}, svg);
  const ghost = el("circle", { r: 9, fill: C.white, stroke: C.orange, "stroke-width": 2, "stroke-dasharray": "3,2" }, svg);
  const ball = el("circle", { r: 9, fill: C.gold_light, stroke: C.blue, "stroke-width": 2.5 }, svg);
  const toD = (p) => Array.from(p.x, (x, i) => `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(p.y[i]).toFixed(1)}`).join("");
  const landing = (g, x, color, text, beside = false) => {
    g.replaceChildren();
    el("line", { x1: X(x), x2: X(x), y1: Y(0) - 6, y2: Y(0) + 6, stroke: color, "stroke-width": 2 }, g);
    if (beside) sansText(g, X(x) + 15, Y(0) - 10, text, { anchor: "start", size: 12, color: C.navy });
    else sansText(g, X(x), Y(0) + 20, text, { anchor: "middle", size: 12, color: C.navy });
  };
  svg.setPaths = (model, actual) => {
    modelPath.setAttribute("d", toD(model));
    actualPath.setAttribute("d", toD(actual));
    const xm = model.x[model.x.length - 1], xa = actual.x[actual.x.length - 1];
    const near = Math.abs(xm - xa) < 4.5;
    landing(modelMark, xm, C.orange, `model ${fmt(xm)} m`, near);
    landing(actualMark, xa, C.blue, `with drag ${fmt(xa)} m`);
  };
  svg.update = ({ model = [0, h], actual = [0, h] } = {}) => {
    ghost.setAttribute("cx", X(model[0])); ghost.setAttribute("cy", Y(model[1]) - 9);
    ball.setAttribute("cx", X(actual[0])); ball.setAttribute("cy", Y(actual[1]) - 9);
  };
  svg.update({});
  return svg;
}

/** Ball off a cliff with linear drag c (1/s): x'' = -c x', y'' = -g - c y'. */
export function simulateCliff({ v0, c, h = 20, g = 9.81, dt = 0.002 }) {
  const t = [], x = [], y = [];
  let px = 0, py = h, vx = v0, vy = 0, tt = 0;
  while (py >= 0 && tt < 20) {
    t.push(tt); x.push(px); y.push(py);
    // Exact update over one step for linear drag.
    const e = Math.exp(-c * dt), k = c > 1e-9 ? (1 - e) / c : dt;
    const vyInf = c > 1e-9 ? -g / c : null;
    px += vx * k;
    if (c > 1e-9) { py += vyInf * dt + (vy - vyInf) * k; vy = vyInf + (vy - vyInf) * e; }
    else { py += vy * dt - 0.5 * g * dt * dt; vy -= g * dt; }
    vx *= e;
    tt += dt;
  }
  // Land exactly on y = 0.
  const n = y.length;
  if (n > 1 && py < 0) {
    const f = y[n - 1] / (y[n - 1] - py);
    t.push(t[n - 1] + f * dt); x.push(x[n - 1] + f * (px - x[n - 1])); y.push(0);
  }
  return { t, x, y };
}

/**
 * Side view of a road with a hill and two cars, one under open-loop and one
 * under closed-loop speed control. Positions are in meters along the road.
 * Returns an <svg> with .update({ pOpen, pClosed }).
 */
export function roadScene({ grade = 0.05, hillStart = 500, hillEnd = 800, xMax = 1300, width = 640, height = 170 } = {}) {
  const svg = svgBox(width, height, "Side view of a road that climbs a hill partway along, with two cars driving on it");
  const x0 = 20, x1 = width - 20, base = height - 34, vex = 2.0;
  const elev = (p) => grade * (Math.min(Math.max(p, hillStart), hillEnd) - hillStart);
  const X = (p) => x0 + (p / xMax) * (x1 - x0);
  const Y = (p) => base - vex * elev(p);
  const pts = [0, hillStart, hillEnd, xMax].map((p) => [X(p), Y(p)]);
  el("path", { d: `M${x0},${height} ` + pts.map((p) => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ") + ` L${x1},${height} Z`, fill: C.gold_pale }, svg);
  el("path", { d: pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" "), fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  sansText(svg, X((hillStart + hillEnd) / 2), Y(hillEnd) - 34, `hill: ${fmt(100 * grade, 2)}% grade`, { anchor: "middle", size: 12, color: C.gray });
  for (const p of [0, 400, 800, 1200]) {
    el("line", { x1: X(p), x2: X(p), y1: height - 10, y2: height - 4, stroke: C.navy }, svg);
    sansText(svg, X(p), height - 18, `${p} m`, { anchor: "middle", size: 11, color: C.gray });
  }
  const car = (color) => {
    const g = el("g", {}, svg);
    el("path", { d: "M16,-6 L16,-13 L8,-13 L4,-21 L-8,-21 L-11,-13 L-16,-12 L-16,-6 Z", fill: C.gold_light, stroke: color, "stroke-width": 2.5, "stroke-linejoin": "round" }, g);
    for (const x of [-9, 9]) el("circle", { cx: x, cy: -5, r: 4.5, fill: C.black }, g);
    return g;
  };
  const openCar = car(C.blue), closedCar = car(C.orange);
  const place = (g, p, lift) => {
    const xa = X(p), ya = Y(p);
    const ang = (Math.atan2(Y(p + 5) - Y(p - 5), X(p + 5) - X(p - 5)) * 180) / Math.PI;
    g.setAttribute("transform", `translate(${xa},${ya - lift}) rotate(${ang})`);
  };
  svg.update = ({ pOpen = 0, pClosed = 0 } = {}) => {
    place(openCar, pOpen, 0);
    place(closedCar, pClosed, 0);
  };
  svg.update({});
  return svg;
}

/**
 * Cruise control on a road with a hill. Speed v obeys
 *   v' = u - c v^2 - g sin(phi(p)),
 * where u is the throttle acceleration. The open-loop controller holds the
 * throttle that the model says gives vDes on flat ground; the closed-loop
 * controller adds k (vDes - v). cModel is the drag the controllers assume.
 */
export function simulateCruise({ k, grade, cTrue, cModel = 6e-4, vDes = 20, tEnd = 70, hillStart = 500, hillEnd = 800, uMax = 3, uMin = -5, dt = 0.01 }) {
  const g = 9.81, phi = Math.atan(grade);
  const slope = (p) => (p >= hillStart && p <= hillEnd ? g * Math.sin(phi) : 0);
  const n = Math.round(tEnd / dt) + 1;
  const out = { t: new Float64Array(n) };
  for (const mode of ["open", "closed"]) {
    const P = new Float64Array(n), V = new Float64Array(n), U = new Float64Array(n);
    let p = 0, v = vDes;
    for (let i = 0; i < n; i++) {
      let u = cModel * vDes * vDes;
      if (mode === "closed") u = cModel * v * v + k * (vDes - v);
      u = Math.max(uMin, Math.min(uMax, u));
      out.t[i] = i * dt; P[i] = p; V[i] = v; U[i] = u;
      const a = u - cTrue * v * Math.abs(v) - slope(p);
      v = Math.max(0, v + a * dt);
      p += v * dt;
    }
    out[mode] = { p: P, v: V, u: U };
  }
  return out;
}

/**
 * Four first-order models for testing linearity and time invariance.
 * Each f(t, x, u) returns x'.
 */
export const testModels = {
  lti: { label: "ẋ = −x + u  (linear, time-invariant)", f: (t, x, u) => -x + u },
  affine: { label: "ẋ = −x + u + 0.5  (constant term)", f: (t, x, u) => -x + u + 0.5 },
  ltv: { label: "ẋ = −(1 + 0.8 cos t) x + u  (linear, time-varying)", f: (t, x, u) => -(1 + 0.8 * Math.cos(t)) * x + u },
  nonlinear: { label: "ẋ = −x − 2x³ + u  (nonlinear)", f: (t, x, u) => -x - 2 * x * x * x + u },
};

/**
 * Response of a first-order model to input u(t), by RK4. The experiment
 * starts at time t0 with x(t0) = 0, and x is zero before t0.
 */
export function respond(f, u, { tEnd = 12, dt = 0.01, t0 = 0 } = {}) {
  const n = Math.round(tEnd / dt) + 1, t = new Float64Array(n), x = new Float64Array(n);
  let xi = 0;
  for (let i = 0; i < n; i++) {
    const ti = i * dt;
    t[i] = ti; x[i] = xi;
    if (ti + dt <= t0 + 1e-9) continue;
    const k1 = f(ti, xi, u(ti)), k2 = f(ti + dt / 2, xi + (dt / 2) * k1, u(ti + dt / 2));
    const k3 = f(ti + dt / 2, xi + (dt / 2) * k2, u(ti + dt / 2)), k4 = f(ti + dt, xi + dt * k3, u(ti + dt));
    xi += (dt / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
  }
  return { t, x };
}

/**
 * Two complex numbers z1 and z2, the conjugate of z1, and the product z1 z2,
 * drawn as arrows from the origin in the complex plane.
 */
export function complexFigure({ z1, z2, width = 400, R = 4.5 }) {
  const mul = [z1[0] * z2[0] - z1[1] * z2[1], z1[0] * z2[1] + z1[1] * z2[0]];
  const ax = planeAxes({ width, height: width, xDomain: [-R, R], yDomain: [-R, R], title: "Complex plane with z1, z2, the conjugate of z1, and the product z1 z2" });
  const { layer, sx, sy, svg } = ax;
  const vec = (z, color, name, dash = null) => {
    const mk = arrowMarker(svg, nextId("cz"), color);
    el("line", { x1: sx(0), y1: sy(0), x2: sx(z[0]), y2: sy(z[1]), stroke: color, "stroke-width": 2.5, "stroke-dasharray": dash, "marker-end": mk }, layer);
    const nx = z[0] >= 0 ? 8 : -8;
    mathText(layer, sx(z[0]) + nx, sy(z[1]) + (z[1] >= 0 ? -10 : 14), name, { size: 17, anchor: z[0] >= 0 ? "start" : "end", color: C.navy });
  };
  vec([z1[0], -z1[1]], C.blue, "z̄₁", "5,4");
  vec(z1, C.blue, "z₁");
  vec(z2, C.orange, "z₂");
  vec(mul, C.purple, "z₁z₂");
  return ax.wrap;
}
