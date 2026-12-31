// Chapter 2 (Solving Linear Differential Equations): drawings and helpers for the demos.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, el, mathText, sansText, arrowMarker, nextId, hatch, fmt, planeAxes } from "./me3017.js";

function svgBox(width, height, title) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = title;
  return svg;
}

/**
 * A tank that fills from a pipe at the top and drains through a pipe at the
 * bottom. Returns an <svg> with .update({ q, r, out, qMax }), where q is the
 * volume (L), r the inflow rate (L/s), out the outflow rate (L/s), and qMax
 * the volume of a full tank.
 */
export function tankSchematic({ width = 640, height = 270 } = {}) {
  const svg = svgBox(width, height, "A tank of water filled by an inflow pipe at the top and drained by an outflow pipe at the bottom");
  svg.classList.add("me-panel");
  const x0 = 220, x1 = 440, yTop = 70, yBot = 236, fullH = yBot - yTop - 8;
  const water = el("rect", { x: x0, width: x1 - x0, fill: C.blue, "fill-opacity": 0.28 }, svg);
  const surface = el("line", { x1: x0, x2: x1, stroke: C.blue, "stroke-width": 2 }, svg);
  const inStream = el("rect", { fill: C.blue, "fill-opacity": 0.6 }, svg);
  const outStream = el("path", { fill: "none", stroke: C.blue, "stroke-opacity": 0.6, "stroke-linecap": "butt" }, svg);
  // Tank walls and floor.
  el("path", { d: `M${x0},${yTop - 16} L${x0},${yBot} L${x1},${yBot} L${x1},${yTop - 16}`, fill: "none", stroke: C.black, "stroke-width": LINE.schematic + 0.5 }, svg);
  hatch(svg, x0 - 30, yBot + 12, x1 + 120, yBot + 12, "below");
  for (const x of [x0 + 20, x1 - 20]) el("line", { x1: x, x2: x, y1: yBot, y2: yBot + 12, stroke: C.black, "stroke-width": 3 }, svg);
  // Inflow pipe, entering over the left wall.
  el("rect", { x: 70, y: 30, width: x0 + 26 - 70, height: 16, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  // Outflow pipe, leaving through the right wall near the floor.
  el("rect", { x: x1, y: yBot - 22, width: 70, height: 14, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  const head = arrowMarker(svg, nextId("tank"));
  el("line", { x1: 92, x2: 150, y1: 22, y2: 22, stroke: C.black, "stroke-width": 1.5, "marker-end": head }, svg);
  mathText(svg, 82, 22, "r", { size: 20, anchor: "end" });
  const outLabel = mathText(svg, x1 + 100, yBot - 34, "cq", { size: 20, anchor: "start" });
  const qLabel = mathText(svg, (x0 + x1) / 2, 0, "q", { size: 24 });
  const qValue = sansText(svg, x1 + 22, 0, "", { size: 13 });

  svg.update = ({ q = 0, r = 0, out = 0, qMax = 1 } = {}) => {
    const level = yBot - fullH * Math.max(0, Math.min(1, q / qMax));
    water.setAttribute("y", level); water.setAttribute("height", yBot - level);
    surface.setAttribute("y1", level); surface.setAttribute("y2", level);
    surface.setAttribute("visibility", q > 1e-3 ? "visible" : "hidden");
    const wIn = r > 1e-3 ? 2 + 10 * Math.min(1, r / 10) : 0;
    inStream.setAttribute("x", x0 + 18 - wIn / 2); inStream.setAttribute("width", wIn);
    inStream.setAttribute("y", 46); inStream.setAttribute("height", Math.max(0, level - 46));
    const wOut = out > 1e-3 ? 2 + 10 * Math.min(1, out / 15) : 0;
    const xo = x1 + 70, yo = yBot - 15;
    outStream.setAttribute("d", `M${xo},${yo} Q${xo + 18},${yo} ${xo + 22},${yBot + 10}`);
    outStream.setAttribute("stroke-width", wOut);
    outLabel.setAttribute("visibility", wOut ? "visible" : "hidden");
    qLabel.setAttribute("y", Math.min(yBot - 18, (level + yBot) / 2));
    qLabel.setAttribute("visibility", yBot - level > 30 ? "visible" : "hidden");
    qValue.setAttribute("y", level);
    qValue.textContent = `q = ${fmt(q)} L`;
  };
  svg.update({});
  return svg;
}

/** Signals for the Laplace integral explorer, with their transforms. */
export const laplaceSignals = {
  step: { label: "unit step 1(t)", f: () => 1, F: (s) => 1 / s, formula: "1/s" },
  exp: { label: "exponential e^(−t)", f: (t) => Math.exp(-t), F: (s) => 1 / (s + 1), formula: "1/(s + 1)" },
  ramp: { label: "ramp t", f: (t) => t, F: (s) => 1 / (s * s), formula: "1/s²" },
  sin: { label: "sine sin 2t", f: (t) => Math.sin(2 * t), F: (s) => 2 / (s * s + 4), formula: "2/(s² + 4)" },
  cos: { label: "cosine cos 2t", f: (t) => Math.cos(2 * t), F: (s) => s / (s * s + 4), formula: "s/(s² + 4)" },
  pulse: { label: "pulse 1(t) − 1(t − 1)", f: (t) => (t < 1 ? 1 : 0), F: (s) => (1 - Math.exp(-s)) / s, formula: "(1 − e^(−s))/s" },
};

/** The Laplace integral of f at a real s, by the trapezoid rule on [0, T]. */
export function laplaceNumeric(f, s, { T = 60, dt = 0.002 } = {}) {
  const n = Math.round(T / dt);
  let sum = 0.5 * f(0);
  for (let i = 1; i < n; i++) { const t = i * dt; sum += f(t) * Math.exp(-s * t); }
  sum += 0.5 * f(T) * Math.exp(-s * T);
  return sum * dt;
}

/** Samples of g(t) on [0, tEnd]. */
export function sample(g, { tEnd = 10, n = 1001 } = {}) {
  const t = new Float64Array(n), y = new Float64Array(n);
  for (let i = 0; i < n; i++) { t[i] = (i * tEnd) / (n - 1); y[i] = g(t[i]); }
  return { t, y };
}

/**
 * The s-plane with poles drawn as crosses and zeros as circles.
 * poles and zeros are arrays of [re, im]. Returns the wrapping <div>.
 */
export function sPlaneFigure({ poles = [], zeros = [], xDomain = [-5, 2], yDomain = [-6, 6], width = 340, height = 340, color = C.blue } = {}) {
  const ax = planeAxes({ width, height, xDomain, yDomain, xlabel: "Re s", ylabel: "Im s", title: "Pole-zero plot in the s-plane" });
  const { layer, sx, sy } = ax;
  // Shade the left half-plane, where poles give decaying responses.
  el("rect", { x: sx(xDomain[0]), y: sy(yDomain[1]), width: sx(0) - sx(xDomain[0]), height: sy(yDomain[0]) - sy(yDomain[1]), fill: C.gold_pale, "fill-opacity": 0.7 }, layer);
  layer.parentNode.insertBefore(layer, layer.parentNode.querySelector("line"));
  const marks = el("g", {}, ax.svg);
  for (const [re, im] of zeros) {
    el("circle", { cx: sx(re), cy: sy(im), r: 7, fill: C.white, stroke: color, "stroke-width": 2.5 }, marks);
  }
  for (const [re, im] of poles) {
    const x = sx(re), y = sy(im), d = 7;
    el("path", { d: `M${x - d},${y - d} L${x + d},${y + d} M${x - d},${y + d} L${x + d},${y - d}`, stroke: color, "stroke-width": 3, "stroke-linecap": "round" }, marks);
  }
  sansText(ax.svg, sx(xDomain[0]) + 8, sy(yDomain[0]) - 10, "decaying", { size: 11, color: C.gray });
  sansText(ax.svg, sx(xDomain[1]) - 8, sy(yDomain[0]) - 10, "growing", { size: 11, color: C.gray, anchor: "end" });
  return ax.wrap;
}

/**
 * A snail cam that turns once every T seconds and lifts a follower.
 * The follower's lift is f(t mod T) for the signal f.
 * Returns an <svg> with .update({ t }).
 * The reader can also drag the cam to turn it by hand.
 * While they do, svg.manual is true and svg.onDrag(t), if set, receives the time t in [0, T) that matches the cam's angle.
 */
export function camSchematic({ f, T = 4, cMax = 1, width = 640, height = 320 } = {}) {
  const svg = svgBox(width, height, "A snail-shaped cam turning under a follower rod; the follower's lift traces the signal f(t)");
  svg.classList.add("me-panel");
  const cx = 250, cy = 205, R0 = 54, scale = 52 / cMax, w = (2 * Math.PI) / T, rr = 9;
  const head = arrowMarker(svg, nextId("cam"));
  // Cam profile in body coordinates. The body point under the follower at time t has angle pi/2 + w t.
  const pts = [];
  const N = 480;
  for (let i = 0; i < N; i++) {
    const t = (i * T) / N, psi = Math.PI / 2 + w * t, r = R0 + scale * f(t);
    pts.push(`${(cx + r * Math.cos(psi)).toFixed(1)},${(cy - r * Math.sin(psi)).toFixed(1)}`);
  }
  const body = el("g", {}, svg);
  el("polygon", { points: pts.join(" "), fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, body);
  el("line", { x1: cx, y1: cy, x2: cx + R0 * 0.6, y2: cy, stroke: C.black, "stroke-width": 1.5 }, body);
  el("circle", { cx, cy, r: 6, fill: C.white, stroke: C.black, "stroke-width": 1.75, "pointer-events": "none" }, svg);
  // Rotation arrow (clockwise).
  const ra = 26;
  el("path", { d: `M${cx - ra},${cy} A${ra},${ra} 0 0 1 ${cx},${cy - ra}`, fill: "none", stroke: C.blue, "stroke-width": 2, "pointer-events": "none", "marker-end": arrowMarker(svg, nextId("camW"), C.blue) }, svg);
  // Follower guide.
  const yGuide = 36;
  for (const dx of [-36, 14]) {
    el("rect", { x: cx + dx, y: yGuide, width: 22, height: 30, fill: C.gold_pale, stroke: C.black, "stroke-width": 1.5 }, svg);
  }
  hatch(svg, cx - 50, yGuide, cx + 50, yGuide, "above");
  const rod = el("line", { x1: cx, x2: cx, stroke: C.black, "stroke-width": 8, "stroke-linecap": "butt" }, svg);
  const rodFill = el("line", { x1: cx, x2: cx, stroke: C.gold_light, "stroke-width": 5, "stroke-linecap": "butt" }, svg);
  const roller = el("circle", { cx, r: rr, fill: C.white, stroke: C.black, "stroke-width": 2 }, svg);
  // Rest position and lift dimension.
  const yRest = cy - R0 - rr;
  el("line", { x1: cx + 16, x2: cx + 110, y1: yRest, y2: yRest, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
  sansText(svg, cx + 114, yRest, "rest", { size: 12, color: C.gray });
  const dim = el("line", { x1: cx + 70, x2: cx + 70, y1: yRest, stroke: C.orange, "stroke-width": 2, "marker-end": arrowMarker(svg, nextId("camF"), C.orange) }, svg);
  const dimLabel = mathText(svg, cx + 80, 0, "f(t)", { size: 20, anchor: "start" });

  const draw = (t) => {
    const tm = ((t % T) + T) % T;
    tNow = tm;
    body.setAttribute("transform", `rotate(${(w * tm * 180) / Math.PI} ${cx} ${cy})`);
    const lift = scale * f(tm), yc = cy - R0 - lift - rr;
    for (const ln of [rod, rodFill]) { ln.setAttribute("y1", yGuide - 10); ln.setAttribute("y2", yc); }
    roller.setAttribute("cy", yc);
    dim.setAttribute("y2", yc + 2);
    dim.setAttribute("visibility", lift > 6 ? "visible" : "hidden");
    dimLabel.setAttribute("y", (yRest + yc) / 2);
    dimLabel.setAttribute("visibility", lift > 6 ? "visible" : "hidden");
    return tm;
  };
  let tNow = 0;
  svg.manual = false;
  svg.update = ({ t = 0 } = {}) => draw(t);

  // Drag the cam to turn it. The pointer's change in angle about the shaft sets the change in time.
  let grab = null;
  body.style.cursor = "grab";
  body.style.touchAction = "none";
  const angleOf = (ev) => {
    const p = svg.createSVGPoint();
    p.x = ev.clientX;
    p.y = ev.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    return Math.atan2(q.y - cy, q.x - cx);   // clockwise on screen, like the cam's rotation
  };
  body.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    body.setPointerCapture(ev.pointerId);
    grab = { a: angleOf(ev), t: tNow };
    svg.manual = true;
    body.style.cursor = "grabbing";
  });
  body.addEventListener("pointermove", (ev) => {
    if (!grab) return;
    const a = angleOf(ev);
    let da = a - grab.a;
    da = ((da + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    grab.a = a;
    grab.t += da / w;
    const tm = draw(grab.t);
    if (svg.onDrag) svg.onDrag(tm);
  });
  const release = () => { grab = null; body.style.cursor = "grab"; };
  body.addEventListener("pointerup", release);
  body.addEventListener("pointercancel", release);

  svg.update({});
  return svg;
}
