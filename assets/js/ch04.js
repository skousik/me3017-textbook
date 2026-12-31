// Chapter 4 (Transfer Functions and Block Diagrams): drawings for the demos.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, el, mathText, sansText, arrowMarker, nextId, hatch, cartoonHand, fmt } from "./me3017.js";

function svgBox(width, height, title) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = title;
  return svg;
}

// ---------------------------------------------------------------------------
// Block diagrams from a small description
// ---------------------------------------------------------------------------

/**
 * Draw a block diagram described by plain data, in the slide style.
 *   blocks: [{ x, y, w, h, text, math }]       x, y is the block's center
 *   sums:   [{ x, y, signs: { left, top, bottom, right } }]
 *   wires:  [{ pts: [[x, y], ...], arrow = true }]
 *   dots:   [[x, y]]                            branch points
 *   labels: [{ x, y, text, math, anchor, size, color }]
 * Returns the <svg>.
 */
export function drawDiagram({ width = 640, height = 200, title = "Block diagram", blocks = [], sums = [], wires = [], dots = [], labels = [] }) {
  const svg = svgBox(width, height, title);
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("bd"));
  for (const w of wires) {
    el("path", {
      d: w.pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(""),
      fill: "none", stroke: w.color || C.black, "stroke-width": 1.75, "stroke-linejoin": "round",
      "marker-end": w.arrow === false ? null : head,
    }, svg);
  }
  for (const b of blocks) {
    const w = b.w || 70, h = b.h || 44;
    el("rect", { x: b.x - w / 2, y: b.y - h / 2, width: w, height: h, fill: b.fill || C.gold_light, stroke: C.black, "stroke-width": 1.75 }, svg);
    if (b.text) (b.math === false ? sansText : mathText)(svg, b.x, b.y + 1, b.text, { anchor: "middle", size: b.size || (b.math === false ? 14 : 19) });
    if (b.html) {
      const fo = el("foreignObject", { x: b.x - w / 2, y: b.y - h / 2, width: w, height: h }, svg);
      const div = document.createElement("div");
      div.style.cssText = `width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;font:italic ${b.size || 16}px "Latin Modern Math","STIX Two Math","Times New Roman",serif;color:${C.black}`;
      // One wrapper span keeps the content a single flex item, so <br> still breaks lines.
      div.innerHTML = `<span style="text-align:center;line-height:1.2">${b.html}</span>`;
      fo.appendChild(div);
    }
  }
  for (const s of sums) {
    el("circle", { cx: s.x, cy: s.y, r: 10, fill: C.summer, stroke: C.black, "stroke-width": 1.75 }, svg);
    const off = { left: [-16, -11], top: [11, -16], bottom: [11, 20], right: [16, -11] };
    for (const [side, sign] of Object.entries(s.signs || {})) {
      const [dx, dy] = off[side];
      sansText(svg, s.x + dx, s.y + dy, sign, { anchor: "middle", size: 15, color: C.black, weight: 700 });
    }
  }
  for (const [x, y] of dots) el("circle", { cx: x, cy: y, r: 3.5, fill: C.black }, svg);
  for (const l of labels) {
    (l.math === false ? sansText : mathText)(svg, l.x, l.y, l.text, { anchor: l.anchor || "middle", size: l.size || (l.math === false ? 13 : 18), color: l.color || (l.math === false ? C.navy : C.black) });
  }
  return svg;
}

// ---------------------------------------------------------------------------
// Physical systems
// ---------------------------------------------------------------------------

/**
 * Three systems that engineers model with transfer functions, each drawn
 * with its input and output: an airplane in a gust, a hand on a haptic
 * stylus, and a car steering to change lanes.
 */
export function tfGallery({ width = 660, height = 280 } = {}) {
  const svg = svgBox(width, height, "An airplane whose pitch responds to a gust, a haptic stylus whose tip moves when the device pushes on it, and a car whose lateral position responds to steering, each with a block G(s) from input to output");
  svg.classList.add("me-panel");
  const head = arrowMarker(svg, nextId("tfg"));
  const headB = arrowMarker(svg, nextId("tfgB"), C.blue);
  const headO = arrowMarker(svg, nextId("tfgO"), C.orange);
  const panel = (i) => el("g", { transform: `translate(${i * 220},0)` }, svg);
  const tfBlock = (g, input, output) => {
    const y = 226;
    el("line", { x1: 20, x2: 72, y1: y, y2: y, stroke: C.blue, "stroke-width": 2, "marker-end": headB }, g);
    el("rect", { x: 74, y: y - 17, width: 62, height: 34, fill: C.gold_light, stroke: C.black, "stroke-width": 1.75 }, g);
    mathText(g, 105, y + 1, "G(s)", { size: 17 });
    el("line", { x1: 136, x2: 190, y1: y, y2: y, stroke: C.orange, "stroke-width": 2, "marker-end": headO }, g);
    mathText(g, 30, y - 18, input, { size: 17 });
    mathText(g, 180, y - 18, output, { size: 17 });
  };

  // Airplane, side view, pitched up by a gust.
  const a = panel(0);
  const plane = el("g", { transform: "translate(112,112) rotate(-12)" }, a);
  el("path", { d: "M-70,0 Q-62,-12 -40,-12 L46,-12 Q70,-10 76,0 Q70,8 46,10 L-40,10 Q-62,10 -70,0 Z", fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, plane);
  el("path", { d: "M-56,-10 L-72,-40 L-58,-40 L-38,-11 Z", fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, plane);
  el("path", { d: "M-6,2 L-24,30 L-8,30 L14,4 Z", fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, plane);
  for (const x of [20, 34, 48]) el("circle", { cx: x, cy: -3, r: 3, fill: C.glass, stroke: C.black, "stroke-width": 1 }, plane);
  el("line", { x1: 10, x2: 200, y1: 112, y2: 112, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, a);
  el("path", { d: "M180,112 A70,70 0 0 0 176,92", fill: "none", stroke: C.black, "stroke-width": 1.5, "marker-end": head }, a);
  mathText(a, 196, 98, "θ", { size: 18 });
  for (const dy of [0, 14, 28]) el("path", { d: `M26,${168 + dy - 14} q12,-8 24,0 t24,0`, fill: "none", stroke: C.blue, "stroke-width": 1.75 }, a);
  el("line", { x1: 50, x2: 64, y1: 150, y2: 140, stroke: C.blue, "stroke-width": 1.75, "marker-end": headB }, a);
  sansText(a, 82, 170, "gust", { size: 12, color: C.navy });
  tfBlock(a, "w", "θ");
  sansText(a, 105, 268, "airplane in a gust", { anchor: "middle", size: 13 });

  // Haptic stylus: a two-link device arm holding a pen that a hand grips.
  const h = panel(1);
  hatch(h, 20, 172, 110, 172, "below");
  el("rect", { x: 36, y: 146, width: 50, height: 26, rx: 3, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, h);
  const link = (x1, y1, x2, y2) => {
    el("line", { x1, y1, x2, y2, stroke: C.black, "stroke-width": 12, "stroke-linecap": "round" }, h);
    el("line", { x1, y1, x2, y2, stroke: C.gold_light, "stroke-width": 8, "stroke-linecap": "round" }, h);
  };
  link(61, 146, 84, 84);
  link(84, 84, 140, 70);
  for (const [x, y] of [[61, 146], [84, 84]]) el("circle", { cx: x, cy: y, r: 5, fill: C.joint, stroke: C.black, "stroke-width": 1.5 }, h);
  // The hand reaches in from the upper right and grips the stylus between its thumb and fingers.
  const grip = { transform: "translate(153,107) rotate(-122) scale(0.72)" };
  const thumb = el("g", grip, h);
  // Stylus.
  el("line", { x1: 140, y1: 70, x2: 176, y2: 128, stroke: C.black, "stroke-width": 7, "stroke-linecap": "round" }, h);
  el("line", { x1: 140, y1: 70, x2: 176, y2: 128, stroke: C.white, "stroke-width": 3.5, "stroke-linecap": "round" }, h);
  cartoonHand(el("g", grip, h), { thumbParent: thumb, outline: 2 });
  el("line", { x1: 120, x2: 150, y1: 40, y2: 54, stroke: C.blue, "stroke-width": 2, "marker-end": headB }, h);
  mathText(h, 112, 36, "f", { size: 18 });
  el("line", { x1: 182, x2: 204, y1: 134, y2: 134, stroke: C.orange, "stroke-width": 2, "marker-end": headO }, h);
  mathText(h, 192, 150, "x", { size: 18 });
  tfBlock(h, "f", "x");
  sansText(h, 110, 268, "haptic stylus and hand", { anchor: "middle", size: 13 });

  // Car changing lanes, seen from above.
  const c = panel(2);
  for (const y of [40, 160]) el("line", { x1: 10, x2: 210, y1: y, y2: y, stroke: C.black, "stroke-width": 2 }, c);
  el("line", { x1: 10, x2: 210, y1: 100, y2: 100, stroke: C.gray, "stroke-width": 2, "stroke-dasharray": "12,10" }, c);
  el("path", { d: "M40,130 C110,130 110,70 200,70", fill: "none", stroke: C.gray, "stroke-width": 1.5, "stroke-dasharray": "4,4" }, c);
  const car = el("g", { transform: "translate(78,128) rotate(-14)" }, c);
  for (const [x, y, r] of [[-16, -13, 0], [-16, 13, 0], [16, -13, -18], [16, 13, -18]]) el("rect", { x: x - 6, y: y - 3, width: 12, height: 6, rx: 1.5, fill: C.black, transform: `rotate(${r} ${x} ${y})` }, car);
  el("rect", { x: -28, y: -12, width: 56, height: 24, rx: 8, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, car);
  el("path", { d: "M4,-9 Q12,0 4,9 L-2,8 Q4,0 -2,-8 Z", fill: C.glass, stroke: C.black, "stroke-width": 1.25 }, car);
  mathText(c, 112, 150, "δ", { size: 18 });
  el("line", { x1: 196, x2: 196, y1: 140, y2: 82, stroke: C.orange, "stroke-width": 2, "marker-end": headO }, c);
  mathText(c, 182, 118, "y", { size: 18 });
  tfBlock(c, "δ", "y");
  sansText(c, 110, 268, "car changing lanes", { anchor: "middle", size: 13 });
  return svg;
}

/**
 * A rotor on a shaft with bearing damping, driven by a torque. Returns an
 * <svg> with .update({ angle, omega, tau }) where angle is in radians.
 */
export function rotorSchematic({ width = 640, height = 210, tauMax = 2 } = {}) {
  const svg = svgBox(width, height, "A rotor on a shaft supported by a damped bearing, driven by an input torque");
  svg.classList.add("me-panel");
  const cx = 330, cy = 105, R = 70;
  const head = arrowMarker(svg, nextId("rot"));
  // Shaft and bearing.
  el("rect", { x: 130, y: cy - 7, width: cx - 130, height: 14, fill: C.gold_pale, stroke: C.black, "stroke-width": 1.5 }, svg);
  el("rect", { x: 150, y: cy - 30, width: 40, height: 60, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("path", { d: `M156,${cy - 22} l28,0 M156,${cy + 22} l28,0`, stroke: C.black, "stroke-width": 1.25, "stroke-dasharray": "3,3" }, svg);
  hatch(svg, 140, cy + 30, 200, cy + 30, "below");
  mathText(svg, 170, cy + 58, "b", { size: 20 });
  sansText(svg, 170, cy - 44, "bearing", { anchor: "middle", size: 12 });
  // Rotor disk seen face-on is an ellipse in this oblique view; keep it simple: a disk with a marked spoke.
  const disk = el("g", {}, svg);
  el("circle", { cx, cy, r: R, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, disk);
  el("circle", { cx, cy, r: 9, fill: C.white, stroke: C.black, "stroke-width": 1.5 }, disk);
  const spoke = el("g", {}, disk);
  el("line", { x1: cx, y1: cy, x2: cx + R - 10, y2: cy, stroke: C.black, "stroke-width": 2 }, spoke);
  el("circle", { cx: cx + R - 16, cy, r: 6, fill: C.orange_fill, stroke: C.black, "stroke-width": 1.25 }, spoke);
  mathText(svg, cx, cy + R + 22, "J", { size: 20 });
  // Torque arrow and speed readout.
  const tauArc = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2.5, "marker-end": arrowMarker(svg, nextId("rotT"), C.blue) }, svg);
  const tauLabel = mathText(svg, cx + R + 34, cy - R + 4, "τ", { size: 20, color: C.blue });
  el("path", { d: `M${cx + R + 52},${cy + 30} A${R + 52},${R + 52} 0 0 0 ${cx + R + 52 - 6},${cy - 30}`, fill: "none", stroke: C.black, "stroke-width": 1.5, "marker-end": head }, svg);
  mathText(svg, cx + R + 70, cy, "ω", { size: 20, anchor: "start" });
  const omegaText = sansText(svg, cx + R + 88, cy + 26, "", { size: 12 });
  svg.update = ({ angle = 0, omega = 0, tau = 0 } = {}) => {
    spoke.setAttribute("transform", `rotate(${(-angle * 180) / Math.PI} ${cx} ${cy})`);
    const r = R + 18, span = 30 + 120 * Math.min(1, Math.abs(tau) / tauMax);
    const a0 = -20, a1 = tau >= 0 ? a0 - span : a0 + span;
    const pt = (deg) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
    const [xs, ys] = pt(a0), [xe, ye] = pt(a1);
    tauArc.setAttribute("d", `M${xs},${ys} A${r},${r} 0 0 ${tau >= 0 ? 0 : 1} ${xe},${ye}`);
    const on = Math.abs(tau) > 1e-3 ? "visible" : "hidden";
    tauArc.setAttribute("visibility", on); tauLabel.setAttribute("visibility", on);
    omegaText.textContent = `ω = ${fmt(omega)} rad/s`;
  };
  svg.update({});
  return svg;
}

/**
 * A car on a flat road, pushed by a drive force against linear drag.
 * Returns an <svg> with .update({ x, v, u, c, xMax }); arrows have length
 * proportional to u and c v, in units where 2 fills the full arrow.
 */
export function dragCarScene({ width = 640, height = 150 } = {}) {
  const svg = svgBox(width, height, "A car driving along a flat road, with its drive acceleration and the opposing drag marked");
  svg.classList.add("me-panel");
  const x0 = 40, x1 = width - 30, yRoad = 112;
  hatch(svg, 10, yRoad, width - 10, yRoad, "below");
  const ticks = el("g", {}, svg);
  const car = el("g", {}, svg);
  el("path", { d: "M30,-8 L30,-22 L14,-22 L6,-36 L-16,-36 L-22,-22 L-30,-20 L-30,-8 Z", fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, car);
  for (const x of [-17, 17]) el("circle", { cx: x, cy: -7, r: 7, fill: C.black }, car);
  const headB = arrowMarker(svg, nextId("dcB"), C.blue), headO = arrowMarker(svg, nextId("dcO"), C.orange);
  const drive = el("line", { y1: -24, y2: -24, stroke: C.blue, "stroke-width": 2.5, "marker-end": headB }, car);
  const driveLabel = mathText(car, 0, -46, "u", { size: 18, color: C.blue, anchor: "start" });
  const drag = el("line", { y1: -14, y2: -14, stroke: C.orange, "stroke-width": 2.5, "marker-end": headO }, car);
  const dragLabel = mathText(car, 0, -46, "cẋ", { size: 18, color: C.orange, anchor: "end" });
  const xLabel = sansText(svg, x0, 20, "", { size: 12 });
  svg.update = ({ x = 0, v = 0, u = 1, c = 1, xMax = 100 } = {}) => {
    const px = x0 + 30 + (Math.min(x, xMax) / xMax) * (x1 - x0 - 60);
    car.setAttribute("transform", `translate(${px},${yRoad})`);
    const L = 34;
    drive.setAttribute("x1", 32); drive.setAttribute("x2", 32 + L * Math.min(1.4, u / 2));
    driveLabel.setAttribute("x", 36);
    const dl = L * Math.min(1.4, (c * v) / 2);
    drag.setAttribute("x1", -32); drag.setAttribute("x2", -32 - dl);
    drag.setAttribute("visibility", dl > 3 ? "visible" : "hidden");
    dragLabel.setAttribute("x", -36); dragLabel.setAttribute("visibility", dl > 3 ? "visible" : "hidden");
    xLabel.textContent = `x = ${fmt(x)} m · ẋ = ${fmt(v)} m/s`;
    ticks.replaceChildren();
    const raw = xMax / 6, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map((f) => f * mag).find((v) => v >= raw);
    for (let m = 0; m <= xMax + 1e-9; m += step) {
      const tx = x0 + 30 + (m / xMax) * (x1 - x0 - 60);
      el("line", { x1: tx, x2: tx, y1: yRoad, y2: yRoad + 6, stroke: C.navy }, ticks);
      sansText(ticks, tx, yRoad + 28, `${m} m`, { anchor: "middle", size: 11, color: C.gray });
    }
  };
  svg.update({});
  return svg;
}

/**
 * A ball on a curved surface: a bowl when the curvature k > 0 and a hilltop
 * when k < 0. Returns an <svg> with .update({ x }) for the ball's position.
 */
export function ballSurface({ k = 1, width = 640, height = 230, xMax = 3 } = {}) {
  const svg = svgBox(width, height, k >= 0 ? "A ball resting in a bowl" : "A ball balanced on a hilltop");
  svg.classList.add("me-panel");
  const cx = width / 2, sxScale = (width / 2 - 40) / xMax;
  const yBase = k >= 0 ? 190 : 120, depth = 70;
  // Depth grows with |k| but stays visible for small curvatures.
  const frac = k === 0 ? 0 : 0.35 + 0.65 * Math.min(1, Math.abs(k) / 2);
  const h = (x) => Math.sign(k) * frac * depth * Math.min(1, (x * x) / (xMax * xMax));
  const surf = (x) => yBase - h(x);
  const pts = [];
  for (let i = 0; i <= 200; i++) {
    const x = -xMax + (2 * xMax * i) / 200;
    pts.push([cx + x * sxScale, surf(x)]);
  }
  el("path", { d: `M${pts[0][0]},${height} ` + pts.map((p) => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ") + ` L${pts[pts.length - 1][0]},${height} Z`, fill: C.gold_pale }, svg);
  el("path", { d: pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" "), fill: "none", stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("line", { x1: cx, x2: cx, y1: surf(0) - 70, y2: surf(0) + 8, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "4,4" }, svg);
  const r = 13;
  const ball = el("circle", { r, fill: C.gold_light, stroke: C.blue, "stroke-width": 2.5 }, svg);
  const off = sansText(svg, cx, 20, "", { anchor: "middle", size: 12, color: C.gray });
  svg.update = ({ x = 0 } = {}) => {
    const inView = Math.abs(x) <= xMax;
    const xc = Math.max(-xMax, Math.min(xMax, x));
    const px = cx + xc * sxScale;
    // Place the ball on the surface, offset along the normal.
    const e = 1e-3, slope = (surf(xc + e) - surf(xc - e)) / (2 * e * sxScale);
    const nrm = Math.hypot(1, slope);
    ball.setAttribute("cx", px + (r * slope) / nrm);
    ball.setAttribute("cy", surf(xc) - r / nrm);
    ball.setAttribute("visibility", inView ? "visible" : "hidden");
    off.textContent = inView ? "" : "the ball has rolled out of view";
  };
  svg.update({});
  return svg;
}

// ---------------------------------------------------------------------------
// Block diagrams used in the chapter
// ---------------------------------------------------------------------------

/** HTML for a stacked fraction inside a block. */
export const frac = (n, d) =>
  `<span style="display:inline-flex;flex-direction:column;align-items:center;line-height:1.15"><span style="padding:0 3px">${n}</span><span style="border-top:1.3px solid currentColor;padding:0 3px">${d}</span></span>`;

const sub = (s) => s.replace(/(\d)/g, "<sub>$1</sub>");
const G = (...ks) => ks.map((k) => `G${sub(String(k))}`).join("");

/** Two blocks in series: X -> G1 -> A -> G2 -> Y. */
export function seriesDiagram() {
  return drawDiagram({
    width: 640, height: 100, title: "Two blocks in series: X enters G1, whose output A enters G2, whose output is Y",
    blocks: [{ x: 210, y: 50, w: 90, h: 44, html: `system 1<br>${G(1)}(<i>s</i>)`, size: 15 }, { x: 430, y: 50, w: 90, h: 44, html: `system 2<br>${G(2)}(<i>s</i>)`, size: 15 }],
    wires: [{ pts: [[80, 50], [163, 50]] }, { pts: [[255, 50], [383, 50]] }, { pts: [[475, 50], [570, 50]] }],
    labels: [{ x: 70, y: 50, text: "X(s)", anchor: "end" }, { x: 320, y: 32, text: "A(s)" }, { x: 580, y: 50, text: "Y(s)", anchor: "start" }],
  });
}

/** A single negative feedback loop with intermediate signals A and B. */
export function loopDiagram() {
  return drawDiagram({
    width: 640, height: 160, title: "A feedback loop: X minus B gives A, A enters G1 to give Y, and Y enters G2 to give B",
    sums: [{ x: 160, y: 55, signs: { left: "+", bottom: "−" } }],
    blocks: [{ x: 320, y: 55, w: 76, html: `${G(1)}(<i>s</i>)` }, { x: 320, y: 125, w: 76, html: `${G(2)}(<i>s</i>)` }],
    wires: [
      { pts: [[80, 55], [148, 55]] }, { pts: [[170, 55], [280, 55]] }, { pts: [[358, 55], [540, 55]] },
      { pts: [[460, 55], [460, 125], [360, 125]] }, { pts: [[282, 125], [160, 125], [160, 67]] },
    ],
    dots: [[460, 55]],
    labels: [
      { x: 70, y: 55, text: "X(s)", anchor: "end" }, { x: 225, y: 36, text: "A(s)", color: C.blue },
      { x: 550, y: 55, text: "Y(s)", anchor: "start", color: C.orange }, { x: 215, y: 145, text: "B(s)", color: C.purple },
    ],
  });
}

/**
 * The spring-mass-damper m x'' = u - b x' - k x as a block diagram, with the
 * acceleration, velocity, and position wires labeled in the plot colors.
 */
export function smdBlockDiagram() {
  return drawDiagram({
    width: 640, height: 190, title: "Block diagram of m x-double-dot = u minus b x-dot minus k x: the sum is divided by m and integrated twice, with feedback through b and k",
    sums: [{ x: 100, y: 95, signs: { left: "+", top: "−", bottom: "−" } }],
    blocks: [
      { x: 180, y: 95, w: 50, html: frac("1", "<i>m</i>"), size: 17 },
      { x: 300, y: 95, w: 50, html: frac("1", "<i>s</i>"), size: 17 },
      { x: 430, y: 95, w: 50, html: frac("1", "<i>s</i>"), size: 17 },
      { x: 265, y: 30, w: 46, h: 36, text: "b" },
      { x: 300, y: 160, w: 46, h: 36, text: "k" },
    ],
    wires: [
      { pts: [[40, 95], [88, 95]] }, { pts: [[110, 95], [153, 95]] }, { pts: [[205, 95], [273, 95]] },
      { pts: [[325, 95], [403, 95]] }, { pts: [[455, 95], [590, 95]] },
      { pts: [[370, 95], [370, 30], [290, 30]] }, { pts: [[242, 30], [100, 30], [100, 83]] },
      { pts: [[530, 95], [530, 160], [325, 160]] }, { pts: [[277, 160], [100, 160], [100, 107]] },
    ],
    dots: [[370, 95], [530, 95]],
    labels: [
      { x: 30, y: 95, text: "U(s)", anchor: "end" },
      { x: 240, y: 78, text: "ẍ", color: C.blue, size: 20 },
      { x: 350, y: 78, text: "ẋ", color: C.orange, size: 20 },
      { x: 600, y: 95, text: "X(s)", anchor: "start", color: C.purple },
    ],
  });
}

/** Pairs of equivalent block diagrams, one per rule. Returns a <div>. */
export function rulesFigure() {
  const wrap = document.createElement("div");
  wrap.style.cssText = "display:grid;grid-template-columns:auto 1fr auto 1fr;gap:6px 10px;align-items:center;max-width:720px";
  const W = 300;
  const rule = (name, left, right) => {
    const label = document.createElement("div");
    label.style.cssText = `font:600 13px Roboto,Arial,sans-serif;color:${C.navy};max-width:90px`;
    label.textContent = name;
    const eq = document.createElement("div");
    eq.style.cssText = `font:20px serif;color:${C.navy}`;
    eq.textContent = "⇔";
    wrap.append(label, left, eq, right);
  };
  const io = (yl, yr = yl, xr = 280) => [{ x: 18, y: yl, text: "A", anchor: "end" }, { x: xr, y: yr, text: "B", anchor: "start" }];
  const H = 110;
  rule("series",
    drawDiagram({ width: W, height: 70, title: "G1 then G2", blocks: [{ x: 95, y: 35, w: 50, html: G(1) }, { x: 190, y: 35, w: 50, html: G(2) }], wires: [{ pts: [[22, 35], [68, 35]] }, { pts: [[120, 35], [163, 35]] }, { pts: [[215, 35], [270, 35]] }], labels: io(35) }),
    drawDiagram({ width: W, height: 70, title: "G1 G2", blocks: [{ x: 145, y: 35, w: 80, html: G(1, 2) }], wires: [{ pts: [[22, 35], [103, 35]] }, { pts: [[185, 35], [270, 35]] }], labels: io(35) }));
  rule("parallel",
    drawDiagram({ width: W, height: H, title: "G1 and G2 in parallel, summed", blocks: [{ x: 130, y: 30, w: 50, html: G(1) }, { x: 130, y: 85, w: 50, html: G(2) }], sums: [{ x: 220, y: 30, signs: { left: "+", bottom: "+" } }],
      wires: [{ pts: [[22, 30], [103, 30]] }, { pts: [[60, 30], [60, 85], [103, 85]] }, { pts: [[155, 30], [208, 30]] }, { pts: [[155, 85], [220, 85], [220, 42]] }, { pts: [[230, 30], [270, 30]] }], dots: [[60, 30]], labels: io(30) }),
    drawDiagram({ width: W, height: H, title: "G1 plus G2", blocks: [{ x: 145, y: 55, w: 90, html: `${G(1)} + ${G(2)}` }], wires: [{ pts: [[22, 55], [98, 55]] }, { pts: [[190, 55], [270, 55]] }], labels: io(55) }));
  rule("feedback",
    drawDiagram({ width: W, height: H, title: "Negative feedback loop with G forward and H back", sums: [{ x: 60, y: 35, signs: { left: "+", bottom: "−" } }], blocks: [{ x: 150, y: 35, w: 50, text: "G" }, { x: 150, y: 88, w: 50, h: 42, text: "H" }],
      wires: [{ pts: [[22, 35], [48, 35]] }, { pts: [[70, 35], [123, 35]] }, { pts: [[175, 35], [270, 35]] }, { pts: [[235, 35], [235, 88], [177, 88]] }, { pts: [[125, 88], [60, 88], [60, 47]] }], dots: [[235, 35]], labels: io(35) }),
    drawDiagram({ width: W, height: H, title: "G over 1 plus G H", blocks: [{ x: 145, y: 55, w: 96, h: 54, html: frac("<i>G</i>", "1 + <i>GH</i>") }], wires: [{ pts: [[22, 55], [95, 55]] }, { pts: [[193, 55], [270, 55]] }], labels: io(55) }));
  rule("move a branch point past a block",
    drawDiagram({ width: W, height: H, title: "A branch taken before G", blocks: [{ x: 160, y: 35, w: 50, text: "G" }], wires: [{ pts: [[22, 35], [133, 35]] }, { pts: [[185, 35], [270, 35]] }, { pts: [[80, 35], [80, 88], [270, 88]] }], dots: [[80, 35]], labels: [...io(35), { x: 280, y: 88, text: "A", anchor: "start" }] }),
    drawDiagram({ width: W, height: H, title: "The branch taken after G, through 1 over G", blocks: [{ x: 110, y: 35, w: 50, text: "G" }, { x: 200, y: 88, w: 50, h: 42, html: frac("1", "<i>G</i>") }], wires: [{ pts: [[22, 35], [83, 35]] }, { pts: [[135, 35], [270, 35]] }, { pts: [[160, 35], [160, 88], [173, 88]] }, { pts: [[225, 88], [270, 88]] }], dots: [[160, 35]], labels: [...io(35), { x: 280, y: 88, text: "A", anchor: "start" }] }));
  rule("move a summer before a block",
    drawDiagram({ width: W, height: H, title: "G then a summer that subtracts C", blocks: [{ x: 90, y: 35, w: 50, text: "G" }], sums: [{ x: 190, y: 35, signs: { left: "+", bottom: "−" } }], wires: [{ pts: [[22, 35], [63, 35]] }, { pts: [[115, 35], [178, 35]] }, { pts: [[200, 35], [270, 35]] }, { pts: [[190, 95], [190, 47]] }], labels: [...io(35), { x: 202, y: 98, text: "C", anchor: "start" }] }),
    drawDiagram({ width: W, height: H, title: "A summer that subtracts C over G, then G", blocks: [{ x: 190, y: 35, w: 50, text: "G" }, { x: 80, y: 80, w: 44, h: 42, html: frac("1", "<i>G</i>") }], sums: [{ x: 80, y: 35, signs: { left: "+", bottom: "−" } }], wires: [{ pts: [[22, 35], [68, 35]] }, { pts: [[90, 35], [163, 35]] }, { pts: [[215, 35], [270, 35]] }, { pts: [[130, 98], [102, 98]] }, { pts: [[80, 59], [80, 47]] }], labels: [...io(35), { x: 138, y: 98, text: "C", anchor: "start" }] }));
  return wrap;
}

/** Stages of the reduction of the chapter's Example 1, with a caption for each. */
export function example1Stages({ labels = false } = {}) {
  const W = 640, H = 175, y = 100;
  const A = { x: 30, y, text: "A", anchor: "end" }, B = { x: 600, y, text: "B", anchor: "start" };
  const sum1 = { x: 80, y, signs: { left: "+", top: "−" } };
  const outerTop = 38;
  const sig = labels ? [
    { x: 112, y: y + 22, text: "C", color: C.blue }, { x: 205, y: y + 22, text: "D", color: C.blue },
    { x: 285, y: y + 22, text: "E", color: C.blue }, { x: 378, y: y - 18, text: "F", color: C.blue },
  ] : [];
  const original = {
    sums: [sum1, { x: 250, y, signs: { left: "+", bottom: "−" } }],
    blocks: [{ x: 160, y, w: 50, html: G(1) }, { x: 330, y, w: 50, html: G(2) }, { x: 470, y, w: 50, html: G(3) }],
    wires: [{ pts: [[36, y], [68, y]] }, { pts: [[90, y], [133, y]] }, { pts: [[185, y], [238, y]] }, { pts: [[260, y], [303, y]] },
      { pts: [[355, y], [443, y]] }, { pts: [[495, y], [590, y]] },
      { pts: [[400, y], [400, outerTop], [80, outerTop], [80, y - 12]] }, { pts: [[550, y], [550, 155], [250, 155], [250, y + 12]] }],
    dots: [[400, y], [550, y]], labels: [A, B, ...sig],
  };
  const movedOuter = [{ pts: [[570, y], [570, outerTop], [358, outerTop]] }, { pts: [[302, outerTop], [80, outerTop], [80, y - 12]] }];
  const invG3 = { x: 330, y: outerTop, w: 56, h: 46, html: frac("1", G(3)), size: 15 };
  const stages = [
    {
      text: "The original diagram. The outer loop branches off between G₂ and G₃, so the two loops overlap and neither can be reduced on its own.",
      d: original,
    },
    {
      text: "Move the outer loop's branch point past G₃. The branch now carries B instead of G₂'s output, so it needs a block 1/G₃ to keep the same signal.",
      d: { ...original, blocks: [...original.blocks, invG3], wires: [...original.wires.slice(0, 6), movedOuter[0], movedOuter[1], original.wires[7]], dots: [[570, y], [550, y]] },
    },
    {
      text: "Combine G₂ and G₃ in series. The inner loop is now a block G₂G₃ with unity feedback.",
      d: {
        sums: original.sums, dots: [[570, y], [550, y]], labels: [A, B],
        blocks: [{ x: 160, y, w: 50, html: G(1) }, { x: 400, y, w: 80, html: G(2, 3) }, invG3, { x: 400, y: 155, w: 40, h: 30, text: "1", math: false }],
        wires: [...original.wires.slice(0, 3), { pts: [[260, y], [358, y]] }, { pts: [[440, y], [590, y]] }, ...movedOuter,
          { pts: [[550, y], [550, 155], [422, 155]] }, { pts: [[378, 155], [250, 155], [250, y + 12]] }],
      },
    },
    {
      text: "Reduce the inner loop with the feedback rule, which gives G₂G₃/(1 + G₂G₃).",
      d: {
        sums: [sum1], dots: [[570, y]], labels: [A, B],
        blocks: [{ x: 160, y, w: 50, html: G(1) }, { x: 400, y, w: 120, h: 52, html: frac(G(2, 3), `1 + ${G(2, 3)}`), size: 15 }, invG3],
        wires: [...original.wires.slice(0, 2), { pts: [[185, y], [338, y]] }, { pts: [[460, y], [590, y]] }, ...movedOuter],
      },
    },
    {
      text: "Combine G₁ with the reduced inner loop in series.",
      d: {
        sums: [sum1], dots: [[570, y]], labels: [A, B],
        blocks: [{ x: 280, y, w: 140, h: 52, html: frac(G(1, 2, 3), `1 + ${G(2, 3)}`), size: 15 }, invG3],
        wires: [original.wires[0], { pts: [[90, y], [208, y]] }, { pts: [[350, y], [590, y]] }, ...movedOuter],
      },
    },
    {
      text: "Reduce the outer loop with the feedback rule. Multiplying the numerator and denominator by 1 + G₂G₃ gives the transfer function B/A = G₁G₂G₃/(1 + G₁G₂ + G₂G₃).",
      d: {
        labels: [A, B],
        blocks: [{ x: 310, y, w: 190, h: 56, html: frac(G(1, 2, 3), `1 + ${G(1, 2)} + ${G(2, 3)}`), size: 16 }],
        wires: [{ pts: [[36, y], [213, y]] }, { pts: [[407, y], [590, y]] }],
      },
    },
  ];
  return stages.map((s) => ({ text: s.text, d: { width: W, height: H, title: s.text, ...s.d } }));
}

/** Stages of the reduction of Example 2, which has numbers in its blocks. */
export function example2Stages() {
  const W = 640, H = 200, y = 100, X = { x: 30, y, text: "X", anchor: "end" }, Y = { x: 600, y, text: "Y", anchor: "start" };
  const s1 = { x: 80, y, signs: { left: "+", bottom: "−" } }, s2 = { x: 220, y, signs: { left: "+", top: "−" } };
  const integ = { x: 420, y, w: 46, h: 46, html: frac("1", "<i>s</i>"), size: 17 };
  const three = { x: 330, y: 38, w: 40, h: 32, text: "3", math: false, size: 16 };
  const upper = [{ pts: [[510, y], [510, 38], [350, 38]] }, { pts: [[310, 38], [220, 38], [220, y - 12]] }];
  const stages = [
    {
      text: "The original diagram. The lower loop branches off before the integrator 1/s, inside the upper loop, so the loops overlap.",
      d: {
        sums: [s1, s2], dots: [[300, y], [510, y]], labels: [X, Y],
        blocks: [integ, three, { x: 190, y: 165, w: 64, h: 34, html: "<i>s</i> + 1" }],
        wires: [{ pts: [[36, y], [68, y]] }, { pts: [[92, y], [208, y]] }, { pts: [[232, y], [397, y]] }, { pts: [[443, y], [590, y]] }, ...upper,
          { pts: [[300, y], [300, 165], [222, 165]] }, { pts: [[158, 165], [80, 165], [80, y + 12]] }],
      },
    },
    {
      text: "Move the lower loop's branch point past 1/s. The branch now carries Y, so it needs a block s, the inverse of 1/s.",
      d: {
        sums: [s1, s2], dots: [[510, y], [550, y]], labels: [X, Y],
        blocks: [integ, three, { x: 400, y: 165, w: 40, h: 34, html: "<i>s</i>" }, { x: 220, y: 165, w: 64, h: 34, html: "<i>s</i> + 1" }],
        wires: [{ pts: [[36, y], [68, y]] }, { pts: [[92, y], [208, y]] }, { pts: [[232, y], [397, y]] }, { pts: [[443, y], [590, y]] }, ...upper,
          { pts: [[550, y], [550, 165], [420, 165]] }, { pts: [[380, 165], [252, 165]] }, { pts: [[188, 165], [80, 165], [80, y + 12]] }],
      },
    },
    {
      text: "Combine s and s + 1 in series, giving s(s + 1) in the lower loop.",
      d: {
        sums: [s1, s2], dots: [[510, y], [550, y]], labels: [X, Y],
        blocks: [integ, three, { x: 300, y: 165, w: 90, h: 34, html: "<i>s</i>(<i>s</i> + 1)" }],
        wires: [{ pts: [[36, y], [68, y]] }, { pts: [[92, y], [208, y]] }, { pts: [[232, y], [397, y]] }, { pts: [[443, y], [590, y]] }, ...upper,
          { pts: [[550, y], [550, 165], [345, 165]] }, { pts: [[255, 165], [80, 165], [80, y + 12]] }],
      },
    },
    {
      text: "Reduce the upper loop with the feedback rule, which gives (1/s)/(1 + 3/s) = 1/(s + 3).",
      d: {
        sums: [s1], dots: [[550, y]], labels: [X, Y],
        blocks: [{ x: 320, y, w: 64, h: 50, html: frac("1", "<i>s</i> + 3"), size: 16 }, { x: 300, y: 165, w: 90, h: 34, html: "<i>s</i>(<i>s</i> + 1)" }],
        wires: [{ pts: [[36, y], [68, y]] }, { pts: [[92, y], [287, y]] }, { pts: [[352, y], [590, y]] },
          { pts: [[550, y], [550, 165], [345, 165]] }, { pts: [[255, 165], [80, 165], [80, y + 12]] }],
      },
    },
    {
      text: "Reduce the remaining loop, which gives [1/(s + 3)]/[1 + s(s + 1)/(s + 3)] = 1/(s² + 2s + 3).",
      d: {
        labels: [X, Y],
        blocks: [{ x: 310, y, w: 130, h: 54, html: frac("1", "<i>s</i><sup>2</sup> + 2<i>s</i> + 3"), size: 17 }],
        wires: [{ pts: [[36, y], [244, y]] }, { pts: [[376, y], [590, y]] }],
      },
    },
  ];
  return stages.map((s) => ({ text: s.text, d: { width: W, height: H, title: s.text, ...s.d } }));
}

/**
 * Step through a list of diagram stages with Previous and Next buttons.
 * Returns a <div>.
 */
export function diagramStepper(stages) {
  const wrap = document.createElement("div");
  const bar = document.createElement("div");
  bar.style.cssText = "display:flex;gap:10px;align-items:center;margin:4px 0 6px";
  const mk = (label) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label; b.className = "btn btn-outline-primary btn-sm"; return b; };
  const prev = mk("◀ Previous step"), next = mk("Next step ▶");
  const count = document.createElement("span");
  count.style.cssText = `font:13px Roboto,Arial,sans-serif;color:${C.gray}`;
  bar.append(prev, next, count);
  const fig = document.createElement("div");
  const cap = document.createElement("div");
  cap.className = "me-readout";
  cap.style.minHeight = "3em";
  wrap.append(bar, fig, cap);
  let i = 0;
  const show = () => {
    fig.replaceChildren(drawDiagram(stages[i].d));
    cap.textContent = stages[i].text;
    count.textContent = `step ${i} of ${stages.length - 1}`;
    prev.disabled = i === 0; next.disabled = i === stages.length - 1;
  };
  prev.onclick = () => { if (i > 0) { i--; show(); } };
  next.onclick = () => { if (i < stages.length - 1) { i++; show(); } };
  show();
  return wrap;
}
