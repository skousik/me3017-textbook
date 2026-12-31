// Chapter 11 (Thermal and Fluid Systems): simulations and drawings for the demos.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, mathText, sansText, arrowMarker, nextId, hatch, simulateODE } from "./me3017.js";
import { schematic, label } from "./ch06.js";

const G = 9.81;          // gravitational acceleration (m/s^2)
const RHO = 1000;        // density of water (kg/m^3)
const R_AIR = 287;       // gas constant of air (J/(kg K))
const INK = C.navy;
const WATER = C.blue;

function canvas(width, height, title) {
  const svg = el("svg", { viewBox: `0 0 ${width} ${height}`, width: "100%", role: "img", class: "me-panel" });
  svg.style.cssText = `display:block;max-width:${width}px;margin-left:auto;margin-right:auto`;
  el("title", {}, svg).textContent = title;
  return svg;
}

/** A valve symbol (two triangles meeting at a point) centered at (x, y), with a stem and handle. */
function valve(parent, x, y, { size = 12, color = INK } = {}) {
  const g = el("g", { stroke: color, "stroke-width": 1.6, fill: C.white, "stroke-linejoin": "round" }, parent);
  el("path", { d: `M${x - size},${y - size * 0.7}L${x},${y}L${x - size},${y + size * 0.7}Z` }, g);
  el("path", { d: `M${x + size},${y - size * 0.7}L${x},${y}L${x + size},${y + size * 0.7}Z` }, g);
  el("path", { d: `M${x},${y}V${y - size * 1.2}M${x - size * 0.6},${y - size * 1.2}H${x + size * 0.6}`, fill: "none" }, g);
  return g;
}

/** A filled arrow showing a flow, with a width that grows with the flow. */
function flowArrow(parent, color) {
  const head = arrowMarker(parent.ownerSVGElement || parent, nextId("fl"), color);
  return el("line", { stroke: color, "stroke-linecap": "round", "marker-end": head, "stroke-width": 2 }, parent);
}

function setLine(line, x1, y1, x2, y2, w) {
  line.setAttribute("x1", x1); line.setAttribute("y1", y1);
  line.setAttribute("x2", x2); line.setAttribute("y2", y2);
  line.setAttribute("stroke-width", w.toFixed(2));
  line.setAttribute("visibility", w > 0.4 ? "visible" : "hidden");
}

// ---------------------------------------------------------------------------
// Figures
// ---------------------------------------------------------------------------

/** The five lumped elements of this chapter: valve, tank, long pipe, wall, and block. */
export function figElements() {
  const svg = canvas(620, 455, "Lumped elements: a valve is a fluid resistance, a tank is a fluid capacitance, a long pipe is a fluid inertance, a wall is a thermal resistance, and a solid block is a thermal capacitance");
  const yLab = 214, ySub = 196;
  // (a) Valve in a pipe, with the head on each side.
  const pa = el("g", { transform: "translate(20,0)" }, svg);
  const y = 110;
  for (const [x0, x1] of [[20, 67], [93, 140]]) {
    el("rect", { x: x0, y: y - 8, width: x1 - x0, height: 16, fill: WATER, "fill-opacity": 0.35, stroke: INK, "stroke-width": 1.2 }, pa);
  }
  valve(pa, 80, y, { size: 13 });
  label(pa, 40, y - 34, "h_{1}", { size: 17 });
  label(pa, 120, y - 34, "h_{2}", { size: 17 });
  const fa = flowArrow(pa, C.orange);
  setLine(fa, 26, y + 28, 70, y + 28, 2);
  mathText(pa, 82, y + 29, "q", { size: 17, anchor: "start" });
  sansText(pa, 80, ySub, "valve or narrow tube", { anchor: "middle", size: 12.5 });
  sansText(pa, 80, yLab, "(a) fluid resistance", { anchor: "middle", size: 12.5, weight: 700 });

  // (b) Open tank with area A and level h.
  const pb = el("g", { transform: "translate(70,0)" }, svg);
  const tx = 185, tw = 110, tTop = 40, tBot = 160, lev = 85;
  el("rect", { x: tx, y: lev, width: tw, height: tBot - lev, fill: WATER, "fill-opacity": 0.35 }, pb);
  el("path", { d: `M${tx},${tTop}V${tBot}H${tx + tw}V${tTop}`, fill: "none", stroke: INK, "stroke-width": 2 }, pb);
  el("line", { x1: tx, x2: tx + tw, y1: lev, y2: lev, stroke: WATER, "stroke-width": 1.5 }, pb);
  const hd = arrowMarker(pb, nextId("dim"), INK);
  el("line", { x1: tx + tw + 14, y1: tBot, x2: tx + tw + 14, y2: lev + 2, stroke: INK, "stroke-width": 1.2, "marker-end": hd }, pb);
  mathText(pb, tx + tw + 22, (lev + tBot) / 2, "h", { size: 17, anchor: "start" });
  const yA = lev + 48;
  el("ellipse", { cx: tx + tw / 2, cy: yA, rx: tw / 2 - 4, ry: 7, fill: "none", stroke: INK, "stroke-width": 1, "stroke-dasharray": "3,3" }, pb);
  mathText(pb, tx + tw / 2, yA - 20, "A", { size: 17 });
  sansText(pb, tx + tw / 2, ySub, "tank of area A", { anchor: "middle", size: 12.5 });
  sansText(pb, tx + tw / 2, yLab, "(b) fluid capacitance", { anchor: "middle", size: 12.5, weight: 700 });

  // (c) Long pipe of length L and cross-section A_p.
  const pc = el("g", { transform: "translate(115,0)" }, svg);
  const px0 = 340, px1 = 470;
  el("rect", { x: px0, y: y - 9, width: px1 - px0, height: 18, fill: WATER, "fill-opacity": 0.35, stroke: INK, "stroke-width": 1.2 }, pc);
  el("ellipse", { cx: px0 + 30, cy: y, rx: 4, ry: 9, fill: "none", stroke: INK, "stroke-width": 1, "stroke-dasharray": "2,2" }, pc);
  label(pc, px0 + 30, y - 22, "A_{p}", { size: 16 });
  const dm = arrowMarker(pc, nextId("dim2"), INK);
  el("line", { x1: px0, y1: y + 26, x2: px1, y2: y + 26, stroke: INK, "stroke-width": 1.2, "marker-end": dm, "marker-start": dm }, pc);
  mathText(pc, (px0 + px1) / 2, y + 42, "L", { size: 17 });
  const fc = flowArrow(pc, C.orange);
  setLine(fc, px0 + 60, y, px0 + 104, y, 2.5);
  mathText(pc, px0 + 112, y - 20, "q", { size: 17 });
  sansText(pc, (px0 + px1) / 2, ySub, "long pipe", { anchor: "middle", size: 12.5 });
  sansText(pc, (px0 + px1) / 2, yLab, "(c) fluid inertance", { anchor: "middle", size: 12.5, weight: 700 });

  // (d) Wall of thickness L conducting heat from hot to cold.
  const pd = el("g", { transform: "translate(-367,225)" }, svg);
  const wx = 560, ww = 34;
  el("rect", { x: wx, y: 50, width: ww, height: 110, fill: C.gold_light, stroke: INK, "stroke-width": 1.5 }, pd);
  for (let k = 0; k < 6; k++) el("line", { x1: wx, y1: 60 + 18 * k, x2: wx + ww, y2: 50 + 18 * k, stroke: C.gold_dark, "stroke-width": 0.8 }, pd);
  label(pd, wx - 26, 70, "θ_{1}", { size: 17 });
  label(pd, wx + ww + 26, 70, "θ_{2}", { size: 17 });
  const fd = flowArrow(pd, C.orange);
  setLine(fd, wx - 30, 120, wx + ww + 30, 120, 3);
  mathText(pd, wx + ww + 22, 138, "q", { size: 17 });
  sansText(pd, wx + ww / 2, ySub, "wall or layer", { anchor: "middle", size: 12.5 });
  sansText(pd, wx + ww / 2, yLab, "(d) thermal resistance", { anchor: "middle", size: 12.5, weight: 700 });

  // (e) Solid block of mass m and specific heat c at a uniform temperature.
  const pe = el("g", { transform: "translate(-285,225)" }, svg);
  const bx = 670, bw = 90;
  el("rect", { x: bx, y: 70, width: bw, height: 70, rx: 4, fill: C.orange, "fill-opacity": 0.25, stroke: INK, "stroke-width": 1.5 }, pe);
  mathText(pe, bx + bw / 2, 96, "m, c", { size: 17 });
  mathText(pe, bx + bw / 2, 120, "θ", { size: 17 });
  const fe = flowArrow(pe, C.orange);
  setLine(fe, bx + bw / 2, 30, bx + bw / 2, 64, 2.5);
  mathText(pe, bx + bw / 2 + 10, 40, "q", { size: 17, anchor: "start" });
  sansText(pe, bx + bw / 2, ySub, "block at one temperature", { anchor: "middle", size: 12.5 });
  sansText(pe, bx + bw / 2, yLab, "(e) thermal capacitance", { anchor: "middle", size: 12.5, weight: 700 });
  return svg;
}

/**
 * A tank on legs, filled by a pipe that ends over its left wall, as in the tank of Chapter 2.
 * It drains through a valve at its base (pipe = false) or through a long pipe and a valve (pipe = true).
 * update({ h, qi, qo }) redraws the level (m) and the streams of water (m^3/s), scaled by hMax and qMax.
 */
export function tankScene({ width = 560, pipe = false, hMax = 2, qMax = 0.01 } = {}) {
  const height = 250;
  const svg = canvas(width, height, pipe
    ? "A tank on legs, filled by a pipe over its left wall, that drains through a long horizontal pipe ending in a valve"
    : "A tank on legs, filled by a pipe over its left wall, that drains through a valve at its base");
  const tx = 170, tw = 150, tTop = 66, tBot = 214, yG = tBot + 12;
  const Y = (h) => tBot - ((tBot - tTop - 6) * Math.max(0, Math.min(h, hMax))) / hMax;
  const water = el("rect", { x: tx, width: tw, fill: WATER, "fill-opacity": 0.35 }, svg);
  const surf = el("line", { x1: tx, x2: tx + tw, stroke: WATER, "stroke-width": 2 }, svg);
  const inStream = el("rect", { fill: WATER, "fill-opacity": 0.6 }, svg);
  const outStream = el("path", { fill: "none", stroke: WATER, "stroke-opacity": 0.6, "stroke-linecap": "butt" }, svg);
  // Tank walls and floor, on two legs over the ground.
  el("path", { d: `M${tx},${tTop - 16}V${tBot}H${tx + tw}V${tTop - 16}`, fill: "none", stroke: INK, "stroke-width": 2.2 }, svg);
  for (const x of [tx + 20, tx + tw - 20]) el("line", { x1: x, x2: x, y1: tBot, y2: yG, stroke: INK, "stroke-width": 3 }, svg);
  const g = el("g", {}, svg);
  hatch(g, tx - 40, yG, width - 20, yG, "below");
  for (const ln of g.querySelectorAll("line")) ln.setAttribute("stroke", INK);
  // Inflow pipe, ending over the left wall.
  const yP = 26, xP = tx + 28;
  el("rect", { x: 40, y: yP, width: xP - 40, height: 14, fill: WATER, "fill-opacity": 0.35, stroke: INK, "stroke-width": 1.2 }, svg);
  const inArrow = flowArrow(svg, C.orange);
  setLine(inArrow, 50, yP - 10, 96, yP - 10, 2);
  const inLab = sansText(svg, 104, yP - 6, "", { size: 12.5 });
  // Outlet pipe, valve, and a short spout.
  const yO = tBot - 14;
  const x1 = pipe ? width - 140 : tx + tw + 50;
  el("rect", { x: tx + tw, y: yO - 6, width: x1 - tx - tw, height: 12, fill: WATER, "fill-opacity": 0.35, stroke: INK, "stroke-width": 1.2 }, svg);
  valve(svg, x1 + 12, yO, { size: 11 });
  const xS = x1 + 44;
  el("rect", { x: x1 + 23, y: yO - 6, width: xS - x1 - 23, height: 12, fill: WATER, "fill-opacity": 0.35, stroke: INK, "stroke-width": 1.2 }, svg);
  const outLab = sansText(svg, xS + 12, yO - 22, "", { size: 12.5 });
  const hLab = sansText(svg, tx - 12, 0, "", { anchor: "end", size: 12.5 });
  if (pipe) sansText(svg, (tx + tw + x1) / 2, yO - 14, "long pipe", { anchor: "middle", size: 12.5 });
  const qW = (q) => (q > qMax * 1e-3 ? 2 + 10 * Math.min(1, q / qMax) : 0);
  svg.update = ({ h = 0, qi = 0, qo = 0 } = {}) => {
    const ys = Y(h);
    water.setAttribute("y", ys); water.setAttribute("height", Math.max(0, tBot - ys));
    surf.setAttribute("y1", ys); surf.setAttribute("y2", ys);
    surf.setAttribute("visibility", h > 1e-4 ? "visible" : "hidden");
    hLab.setAttribute("y", ys + 4); hLab.textContent = `h = ${h.toFixed(2)} m`;
    const wIn = qW(qi);
    inStream.setAttribute("x", xP - 10 - wIn / 2); inStream.setAttribute("width", wIn);
    inStream.setAttribute("y", yP + 14); inStream.setAttribute("height", Math.max(0, ys - yP - 14));
    inLab.textContent = `in ${(qi * 1000).toFixed(1)} L/s`;
    outStream.setAttribute("d", `M${xS},${yO} Q${xS + 20},${yO} ${xS + 26},${yG}`);
    outStream.setAttribute("stroke-width", qW(qo));
    outLab.textContent = `out ${(qo * 1000).toFixed(1)} L/s`;
  };
  svg.update({});
  return svg;
}

/** An air tank filled through a valve (left) and its analogous RC circuit (right). */
export function figPneumatic() {
  const wrap = document.createElement("div");
  wrap.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center";
  const svg = canvas(360, 200, "An air supply at pressure p_i fills a rigid vessel of capacitance C through a valve of resistance R, with mass flow q, and the vessel pressure is p_o");
  const y = 100;
  el("path", { d: `M20,${y - 6}H130M20,${y + 6}H130`, stroke: INK, "stroke-width": 1.5 }, svg);
  valve(svg, 140, y, { size: 13 });
  el("path", { d: `M153,${y - 6}H200M153,${y + 6}H200`, stroke: INK, "stroke-width": 1.5 }, svg);
  el("rect", { x: 200, y: 40, width: 130, height: 120, rx: 18, fill: C.gold_pale, stroke: INK, "stroke-width": 2 }, svg);
  label(svg, 44, y - 24, "p_{i}", { size: 18 });
  mathText(svg, 140, y - 34, "R", { size: 18 });
  const fa = flowArrow(svg, C.orange);
  setLine(fa, 60, y + 24, 110, y + 24, 2);
  mathText(svg, 120, y + 26, "q", { size: 18, anchor: "start" });
  label(svg, 265, 84, "p_{o}", { size: 18 });
  mathText(svg, 265, 116, "C", { size: 18 });
  sansText(svg, 175, 188, "air supply, valve, and vessel", { anchor: "middle", size: 12.5 });
  const circ = schematic([
    ["V", 50, 50, 150, "p_{i}"], ["R", 50, 50, 190, 50, "R"], ["C", 190, 50, 190, 150, "C", "left"],
    ["W", 50, 150, 240, 150], ["W", 190, 50, 240, 50], ["term", 240, 50], ["term", 240, 150], ["dot", 190, 50], ["dot", 190, 150],
    ["varrow", 254, 64, 136, "p_{o}", "right"], ["iarrow", 98, 72, 142, 72, "q", 0, 14],
    ["sans", 150, 188, "analogous RC circuit", "middle", 12.5],
  ], { width: 300, height: 200, title: "The analogous circuit: a voltage source p_i drives current q through resistor R into capacitor C, whose voltage is p_o" });
  wrap.append(svg, circ);
  return wrap;
}

/** Thermal circuits of the house: one node (left) and two nodes, air and walls (right). */
export function figHouseCircuit() {
  const wrap = document.createElement("div");
  wrap.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center";
  const one = schematic([
    ["I", 50, 50, 160, "q_{h}"], ["W", 50, 50, 140, 50], ["C", 140, 50, 140, 160, "C", "left"], ["R", 140, 50, 260, 50, "R"],
    ["V", 260, 50, 160, "θ_{a}"], ["W", 50, 160, 260, 160], ["dot", 140, 50], ["dot", 140, 160],
    ["text", 140, 30, "θ"], ["sans", 155, 192, "one node: the whole house", "middle", 12.5],
  ], { width: 320, height: 205, title: "One-node thermal circuit: heater heat flow q_h into capacitance C at temperature theta, which loses heat through R to the outdoor temperature theta_a" });
  const two = schematic([
    ["I", 50, 50, 160, "q_{h}"], ["W", 50, 50, 120, 50], ["C", 120, 50, 120, 160, "C_{a}", "left"], ["R", 120, 50, 240, 50, "R_{1}"],
    ["C", 240, 50, 240, 160, "C_{w}", "right"], ["R", 240, 50, 360, 50, "R_{2}"], ["V", 360, 50, 160, "θ_{a}"], ["W", 50, 160, 360, 160],
    ["dot", 120, 50], ["dot", 120, 160], ["dot", 240, 50], ["dot", 240, 160],
    ["text", 120, 30, "θ"], ["text", 240, 30, "θ_{w}"], ["sans", 205, 192, "two nodes: the air and the walls", "middle", 12.5],
  ], { width: 420, height: 205, title: "Two-node thermal circuit: the heater warms the air capacitance C_a, which passes heat through R_1 to the wall capacitance C_w, which loses heat through R_2 to the outdoors" });
  wrap.append(one, two);
  return wrap;
}

/** The orifice law h = (q/k)^2, its tangent at an operating point, and the secant from the origin. */
export function figOrifice({ k = 0.002, qBar = 0.002 } = {}) {
  const width = 520, height = 300;
  const svg = canvas(width, height, "The curve of level h against outflow q for an orifice, with its tangent line at the operating point and the line from the origin to that point");
  svg.classList.remove("me-panel");   // a plot, so it stays on the page background
  const x0 = 60, x1 = width - 120, y0 = height - 50, y1 = 24;
  const qMax = 2 * qBar, hMax = (qMax / k) ** 2;
  const X = (q) => x0 + ((x1 - x0) * q) / qMax, Y = (h) => y0 - ((y0 - y1) * h) / hMax;
  const head = arrowMarker(svg, nextId("ax"), INK);
  el("line", { x1: x0, y1: y0, x2: x1 + 10, y2: y0, stroke: INK, "stroke-width": 1.5, "marker-end": head }, svg);
  el("line", { x1: x0, y1: y0, x2: x0, y2: y1 - 10, stroke: INK, "stroke-width": 1.5, "marker-end": head }, svg);
  label(svg, x1 + 8, y0 + 20, "q", { size: 18 });
  label(svg, x0 - 22, y1, "h", { size: 18 });
  let d = "";
  for (let i = 0; i <= 80; i++) { const q = (qMax * i) / 80; d += `${i ? "L" : "M"}${X(q).toFixed(1)},${Y((q / k) ** 2).toFixed(1)}`; }
  el("path", { d, fill: "none", stroke: C.blue, "stroke-width": 2.5 }, svg);
  const hBar = (qBar / k) ** 2, R = (2 * hBar) / qBar;
  const qa = 0.45 * qBar, qb = 1.55 * qBar;
  el("line", { x1: X(qa), y1: Y(hBar + R * (qa - qBar)), x2: X(qb), y2: Y(hBar + R * (qb - qBar)), stroke: C.orange, "stroke-width": 2 }, svg);
  el("line", { x1: X(0), y1: Y(0), x2: X(1.5 * qBar), y2: Y(1.5 * hBar), stroke: C.gray, "stroke-width": 1.5, "stroke-dasharray": "5,4" }, svg);
  el("line", { x1: X(qBar), y1: y0, x2: X(qBar), y2: Y(hBar), stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "2,3" }, svg);
  el("line", { x1: x0, y1: Y(hBar), x2: X(qBar), y2: Y(hBar), stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "2,3" }, svg);
  el("circle", { cx: X(qBar), cy: Y(hBar), r: 5, fill: C.orange, stroke: C.white, "stroke-width": 1.5 }, svg);
  label(svg, X(qBar), y0 + 20, "q̄", { size: 17 });
  label(svg, x0 - 16, Y(hBar), "h̄", { size: 17 });
  sansText(svg, X(qb) + 6, Y(hBar + R * (qb - qBar)) + 2, "tangent, slope R = 2h̄/q̄", { anchor: "start", size: 12.5, color: C.orange });
  sansText(svg, X(1.5 * qBar) + 6, Y(1.5 * hBar) + 14, "secant, slope h̄/q̄", { anchor: "start", size: 12.5, color: C.gray });
  sansText(svg, X(1.75 * qBar) - 12, Y(((1.75 * qBar) / k) ** 2), "h = (q/k)²", { anchor: "end", size: 12.5, color: C.blue });
  return svg;
}

// ---------------------------------------------------------------------------
// Simulations
// ---------------------------------------------------------------------------

/**
 * A tank of area A (m^2) with an orifice outlet q_o = k sqrt(h), at steady state with inflow qBar (m^3/s).
 * At t = 0 the inflow steps by dq. Returns the nonlinear level, the linearized level, and the outflows.
 * Times are in seconds.
 */
export function simTank({ A = 1, k = 0.002, qBar = 0.002, dq = 0.001, tEnd = 7200, dt = 2 } = {}) {
  const hBar = (qBar / k) ** 2;
  const R = (2 * hBar) / qBar;            // slope of h versus q at the operating point
  const qi = qBar + dq;
  const sim = simulateODE((t, [h]) => [(qi - k * Math.sqrt(Math.max(h, 0))) / A], [hBar], { tEnd, dt });
  const t = sim.t, h = sim.X[0];
  const tau = R * A;
  const hLin = t.map((tk) => hBar + R * dq * (1 - Math.exp(-tk / tau)));
  const qo = h.map((x) => k * Math.sqrt(Math.max(x, 0)));
  const qoLin = hLin.map((x) => qBar + (x - hBar) / R);
  return { t, h, hLin, qo, qoLin, qi, hBar, R, tau, hEnd: (qi / k) ** 2, hEndLin: hBar + R * dq };
}

/**
 * A tank (capacitance Cap, m^2) drains through a pipe of length L (m) and diameter D (m), then a valve of resistance R (s/m^2).
 * Head units: Cap dh/dt = q_i - q_o and I dq_o/dt = h - R q_o, with I = L / (g A_p).
 * The tank starts empty with no flow, and the inflow steps to qi at t = 0.
 */
export function simTankPipe({ L = 50, R = 40, Cap = 0.5, D = 0.05, qi = 0.01, tEnd = null, dt = null } = {}) {
  const Ap = (Math.PI * D * D) / 4;
  const I = L / (G * Ap);
  if (tEnd === null) {
    // Five times the slowest time constant of I C s^2 + R C s + 1, between 2 and 25 minutes.
    let slow;
    if (I < 1e-9) slow = R * Cap;
    else {
      const disc = (R * Cap) ** 2 - 4 * I * Cap;
      slow = disc >= 0 ? (2 * I * Cap) / (R * Cap - Math.sqrt(disc)) : (2 * I) / R;
    }
    tEnd = Math.min(1500, Math.max(120, 5 * slow));
  }
  if (dt === null) dt = tEnd / 2400;
  let t, h, qo;
  if (L < 1e-6) {
    // No inertance: first order, q_o = h / R.
    const sim = simulateODE((tt, [x]) => [(qi - x / R) / Cap], [0], { tEnd, dt });
    t = sim.t; h = sim.X[0]; qo = h.map((x) => x / R);
  } else {
    const sim = simulateODE((tt, [x, q]) => [(qi - q) / Cap, (x - R * q) / I], [0, 0], { tEnd, dt });
    t = sim.t; h = sim.X[0]; qo = sim.X[1];
  }
  const wn = I > 0 ? 1 / Math.sqrt(I * Cap) : Infinity;
  const zeta = I > 0 ? (R / 2) * Math.sqrt(Cap / I) : Infinity;
  let peak = 0;
  for (const q of qo) peak = Math.max(peak, q);
  return { t, h, qo, I, wn, zeta, Ap, overshoot: Math.max(0, peak / qi - 1), hEnd: R * qi };
}

/**
 * Pressure in a rigid vessel of volume V (m^3) fed through a valve of resistance R (Pa s/kg).
 * C = V / (n R_air T). The supply pressure rises by dp (Pa) at t = 0 from a steady state.
 * Returns the change in vessel pressure and the mass flow (kg/s).
 */
export function simVessel({ V = 0.02, R = 2e7, T = 293, n = 1, dp = 5e4, tEnd = 20, N = 801 } = {}) {
  const Cg = V / (n * R_AIR * T);
  const tau = R * Cg;
  const t = Array.from({ length: N }, (_, i) => (i * tEnd) / (N - 1));
  const p = t.map((tk) => dp * (1 - Math.exp(-tk / tau)));
  const q = p.map((x) => (dp - x) / R);
  return { t, p, q, C: Cg, tau };
}

/**
 * A house heated from the outdoor temperature thA (deg C) by a heater of power qh (W), starting at thA.
 * Total thermal resistance R (K/W) and capacitance Cap (J/K).
 * twoNode = false: one node, Cap dth/dt = qh - (th - thA)/R.
 * twoNode = true: the air holds a fraction airShare of Cap and the walls hold the rest, with
 * R1 = r1Share R between the air and the walls and R2 = (1 - r1Share) R between the walls and the outdoors.
 * Times are in hours.
 */
export function simHouse({ R = 0.005, Cap = 1e7, qh = 8000, thA = 0, twoNode = false, airShare = 0.1, r1Share = 0.2, tEndH = 48 } = {}) {
  const dt = tEndH * 3600 / 1200;
  let t, th, tw = null, poles;
  if (!twoNode) {
    const sim = simulateODE((tt, [x]) => [(qh - (x - thA) / R) / Cap], [thA], { tEnd: tEndH * 3600, dt });
    t = sim.t; th = sim.X[0];
    poles = [-1 / (R * Cap)];
  } else {
    const Ca = airShare * Cap, Cw = (1 - airShare) * Cap, R1 = r1Share * R, R2 = (1 - r1Share) * R;
    const sim = simulateODE((tt, [x, w]) => [
      (qh - (x - w) / R1) / Ca,
      ((x - w) / R1 - (w - thA) / R2) / Cw,
    ], [thA, thA], { tEnd: tEndH * 3600, dt });
    t = sim.t; th = sim.X[0]; tw = sim.X[1];
    // Eigenvalues of A = [[-1/(R1 Ca), 1/(R1 Ca)], [1/(R1 Cw), -1/(R1 Cw) - 1/(R2 Cw)]].
    const a = -1 / (R1 * Ca), b = 1 / (R1 * Ca), c = 1 / (R1 * Cw), d = -1 / (R1 * Cw) - 1 / (R2 * Cw);
    const tr = a + d, det = a * d - b * c, disc = Math.sqrt(tr * tr / 4 - det);
    poles = [tr / 2 + disc, tr / 2 - disc];
  }
  const hours = Array.from(t, (x) => x / 3600);
  return { t: hours, th, tw, poles, thEnd: thA + R * qh, tauH: (R * Cap) / 3600 };
}
