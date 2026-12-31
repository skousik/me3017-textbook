// Chapter 10 (Stability): drawings, simulations, and analysis helpers for the demos.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, el, mathText, sansText, arrowMarker, nextId, hatch, fmt, niceTicks, planeAxes } from "./me3017.js";
import { roots, polyEval, polyAdd, polyMul } from "./tf.js";
import { drawDiagram } from "./ch04.js";

const SANS_FONT = '"Roboto", "Helvetica Neue", Arial, sans-serif';
const DEG = 180 / Math.PI;
/** fmt with a typographic minus sign. */
const fmtm = (v, d) => fmt(v, d).replace(/^-/, "−");

function svgBox(width, height, title) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  el("title", {}, svg).textContent = title;
  return svg;
}

const pathD = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");

// ---------------------------------------------------------------------------
// Figures
// ---------------------------------------------------------------------------

/**
 * A hanging pendulum (stable) next to an inverted pendulum (unstable), each
 * nudged a little from its equilibrium, with an arrow showing where it goes next.
 */
export function motivationFigure({ width = 640, height = 250 } = {}) {
  const svg = svgBox(width, height, "Left: a hanging pendulum nudged to the side swings back toward the bottom. Right: an inverted pendulum nudged to the side falls away from the top.");
  svg.classList.add("me-panel");
  const R = 118, th = 0.32;
  const headB = arrowMarker(svg, nextId("mf"), C.blue);
  const headO = arrowMarker(svg, nextId("mf"), C.emphasis);

  // Hanging pendulum.
  const cx1 = width * 0.27, py = 36;
  hatch(svg, cx1 - 40, py - 8, cx1 + 40, py - 8, "above");
  el("line", { x1: cx1, x2: cx1, y1: py - 8, y2: py, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("line", { x1: cx1, x2: cx1, y1: py, y2: py + R + 26, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
  const b1 = [cx1 + R * Math.sin(th), py + R * Math.cos(th)];
  el("line", { x1: cx1, y1: py, x2: b1[0], y2: b1[1], stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("circle", { cx: b1[0], cy: b1[1], r: 15, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("circle", { cx: cx1, cy: py, r: 4, fill: C.white, stroke: C.black, "stroke-width": 1.75 }, svg);
  const arc1 = [];
  for (let a = th + 0.06; a >= -0.06; a -= 0.02) arc1.push([cx1 + (R + 28) * Math.sin(a), py + (R + 28) * Math.cos(a)]);
  el("path", { d: pathD(arc1), fill: "none", stroke: C.blue, "stroke-width": 2.5, "marker-end": headB }, svg);
  sansText(svg, cx1, height - 34, "hanging: a small nudge dies out", { anchor: "middle", size: 14, color: C.navy });
  sansText(svg, cx1, height - 14, "stable", { anchor: "middle", size: 14, color: C.blue, weight: 700 });

  // Inverted pendulum on a pivot at the floor.
  const cx2 = width * 0.73, gy = py + R + 22;
  hatch(svg, cx2 - 40, gy + 8, cx2 + 40, gy + 8, "below");
  el("line", { x1: cx2, x2: cx2, y1: gy, y2: gy + 8, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("line", { x1: cx2, x2: cx2, y1: gy, y2: gy - R - 26, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
  const b2 = [cx2 + R * Math.sin(th), gy - R * Math.cos(th)];
  el("line", { x1: cx2, y1: gy, x2: b2[0], y2: b2[1], stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("circle", { cx: b2[0], cy: b2[1], r: 15, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, svg);
  el("circle", { cx: cx2, cy: gy, r: 4, fill: C.white, stroke: C.black, "stroke-width": 1.75 }, svg);
  const arc2 = [];
  for (let a = th + 0.16; a <= th + 0.62; a += 0.02) arc2.push([cx2 + (R + 4) * Math.sin(a), gy - (R + 4) * Math.cos(a)]);
  el("path", { d: pathD(arc2), fill: "none", stroke: C.emphasis, "stroke-width": 2.5, "marker-end": headO }, svg);
  sansText(svg, cx2, height - 34, "inverted: a small nudge grows", { anchor: "middle", size: 14, color: C.navy });
  sansText(svg, cx2, height - 14, "unstable", { anchor: "middle", size: 14, color: C.emphasis, weight: 700 });
  return svg;
}

/** Unity negative feedback around a loop transfer function L(s). */
export function unityLoop({ label = "L(s)" } = {}) {
  return drawDiagram({
    width: 640, height: 140, title: "Unity negative feedback: the error E is the reference R minus the output Y, and E drives L(s) to give Y",
    sums: [{ x: 170, y: 50, signs: { left: "+", bottom: "−" } }],
    blocks: [{ x: 330, y: 50, w: 84, html: label.replace("(s)", "(<i>s</i>)") }],
    wires: [
      { pts: [[80, 50], [158, 50]] }, { pts: [[180, 50], [286, 50]] }, { pts: [[372, 50], [540, 50]] },
      { pts: [[470, 50], [470, 112], [170, 112], [170, 62]] },
    ],
    dots: [[470, 50]],
    labels: [
      { x: 70, y: 50, text: "R(s)", anchor: "end" }, { x: 232, y: 32, text: "E(s)", color: C.purple },
      { x: 550, y: 50, text: "Y(s)", anchor: "start", color: C.orange },
    ],
  });
}

// ---------------------------------------------------------------------------
// Demo 10.1: a rocket balanced on its thrust
// ---------------------------------------------------------------------------

/**
 * Pitch of a rocket balanced on a gimbaled engine, linearized about vertical:
 *   theta'' = a theta + b delta,  delta(t) = -(kp theta(t - T) + kd theta'(t - T)).
 * The rocket sat at theta0 before t = 0. Semi-implicit Euler with a delay buffer.
 * Returns { t, theta, delta } in seconds and degrees, and the time `lost` at
 * which |theta| passed lostAt (null if it never did).
 */
export function simulateRocket({ a = 4, b = 10, kp = 1, kd = 0.3, T = 0.05, theta0 = 5 / DEG, tEnd = 6, dt = 0.0005, every = 20, lostAt = 60 / DEG } = {}) {
  const n = Math.round(tEnd / dt), lag = Math.round(T / dt);
  const th = new Float64Array(n + 1), om = new Float64Array(n + 1);
  th[0] = theta0;
  const t = [], theta = [], delta = [];
  let lost = null;
  for (let k = 0; k <= n; k++) {
    const j = k - lag;
    const thd = j >= 0 ? th[j] : theta0, omd = j >= 0 ? om[j] : 0;
    const d = -(kp * thd + kd * omd);
    if (k % every === 0 || k === n) { t.push(k * dt); theta.push(th[k] * DEG); delta.push(d * DEG); }
    if (k === n) break;
    om[k + 1] = om[k] + dt * (a * th[k] + b * d);
    th[k + 1] = th[k] + dt * om[k + 1];
    if (Math.abs(th[k + 1]) > lostAt) {
      lost = (k + 1) * dt;
      t.push(lost); theta.push(th[k + 1] * DEG); delta.push(d * DEG);
      break;
    }
  }
  return { t, theta, delta, lost };
}

/**
 * Closed-loop poles of the rocket without delay, and the smallest delay T*
 * that puts a pair of closed-loop poles on the imaginary axis, at s = ±j w*.
 */
export function rocketDelayMargin({ a = 4, b = 10, kp = 1, kd = 0.3 } = {}) {
  const poles = roots([1, b * kd, b * kp - a]);
  const stable0 = b * kp > a && kd > 0;
  if (!stable0) return { poles, stable0, Tstar: 0, wstar: NaN };
  // |b (kp + j kd w)| = w^2 + a gives a quadratic in W = w^2.
  const B = 2 * a - b * b * kd * kd, Cq = a * a - b * b * kp * kp;
  const W = (-B + Math.sqrt(B * B - 4 * Cq)) / 2;
  const w = Math.sqrt(W);
  return { poles, stable0, wstar: w, Tstar: Math.atan2(kd * w, kp) / w };
}

/**
 * A rocket seen from the side, tilted by theta from vertical, with its engine
 * nozzle swiveled by delta. Angles in degrees; positive theta tilts right.
 * Returns an <svg> with .update({ theta, delta, lost }).
 */
export function rocketScene({ width = 300, height = 360 } = {}) {
  const svg = svgBox(width, height, "A rocket balancing on the thrust of a swiveling engine nozzle, tilted by the angle theta from vertical");
  svg.classList.add("me-panel");
  const cx = width / 2, cy = 172;
  el("line", { x1: cx, x2: cx, y1: 16, y2: height - 52, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
  const arc = el("path", { fill: "none", stroke: C.navy, "stroke-width": 1.5 }, svg);
  const thLabel = mathText(svg, 0, 0, "θ", { size: 19, color: C.navy });
  const body = el("g", {}, svg);
  // Body drawn upright, centered on the center of mass at (cx, cy).
  const half = 15, top = cy - 118, bot = cy + 62;
  const nozzle = el("g", {}, body);
  const flame = el("path", { fill: C.buzz_gold, stroke: C.orange, "stroke-width": 1.5, "stroke-linejoin": "round" }, nozzle);
  el("path", { d: `M${cx - 7},${bot} L${cx + 7},${bot} L${cx + 12},${bot + 18} L${cx - 12},${bot + 18} Z`, fill: C.gray_light, stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, nozzle);
  el("path", { d: `M${cx - half},${bot - 34} L${cx - half - 15},${bot + 6} L${cx - half},${bot} Z`, fill: C.gold, stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, body);
  el("path", { d: `M${cx + half},${bot - 34} L${cx + half + 15},${bot + 6} L${cx + half},${bot} Z`, fill: C.gold, stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, body);
  el("path", { d: `M${cx - half},${bot} L${cx - half},${top + 30} Q${cx - half},${top} ${cx},${top - 8} Q${cx + half},${top} ${cx + half},${top + 30} L${cx + half},${bot} Z`, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic, "stroke-linejoin": "round" }, body);
  el("line", { x1: cx - half, x2: cx + half, y1: top + 34, y2: top + 34, stroke: C.black, "stroke-width": 1.25 }, body);
  el("circle", { cx, cy, r: 5, fill: C.white, stroke: C.black, "stroke-width": 1.75 }, body);
  el("path", { d: `M${cx},${cy - 5} A5,5 0 0 1 ${cx + 5},${cy} L${cx},${cy} Z M${cx},${cy + 5} A5,5 0 0 1 ${cx - 5},${cy} L${cx},${cy} Z`, fill: C.black }, body);
  const read1 = sansText(svg, 12, height - 34, "", { size: 13, color: C.navy });
  const read2 = sansText(svg, 12, height - 14, "", { size: 13, color: C.navy });
  const lostText = sansText(svg, width - 12, 22, "", { size: 14, anchor: "end", color: C.emphasis, weight: 700 });

  svg.update = ({ theta = 0, delta = 0, lost = false } = {}) => {
    body.setAttribute("transform", `rotate(${theta} ${cx} ${cy})`);
    // Exhaust swings opposite to delta so that the thrust pushes the tail the right way.
    const psi = -Math.max(-25, Math.min(25, delta));
    nozzle.setAttribute("transform", `rotate(${psi} ${cx} ${bot})`);
    const L = lost ? 0 : 46;
    flame.setAttribute("d", `M${cx - 10},${bot + 18} Q${cx - 12},${bot + 18 + L * 0.6} ${cx},${bot + 18 + L} Q${cx + 12},${bot + 18 + L * 0.6} ${cx + 10},${bot + 18} Z`);
    const r = 70, a = theta / DEG, show = Math.abs(theta) > 2;
    const ax = cx + r * Math.sin(a), ay = cy - r * Math.cos(a);
    arc.setAttribute("d", `M${cx},${cy - r} A${r},${r} 0 0 ${theta > 0 ? 1 : 0} ${ax},${ay}`);
    thLabel.setAttribute("x", cx + (r + 14) * Math.sin(a / 2) + (theta > 0 ? 4 : -4));
    thLabel.setAttribute("y", cy - (r + 14) * Math.cos(a / 2));
    arc.setAttribute("visibility", show ? "visible" : "hidden");
    thLabel.setAttribute("visibility", show ? "visible" : "hidden");
    read1.textContent = `tilt θ = ${theta.toFixed(1)}°`;
    read2.textContent = `nozzle angle δ = ${delta.toFixed(1)}°`;
    lostText.textContent = lost ? "lost control" : "";
  };
  svg.update({});
  return svg;
}

// ---------------------------------------------------------------------------
// Demo 10.2: Routh's table
// ---------------------------------------------------------------------------

/**
 * Parse comma-separated coefficients, highest power first, that may use a
 * gain K, such as "1, 4, 16, 32 + 32*K". Returns { coeffs } or { error }.
 */
export function parseCoeffs(text, K = 0) {
  const parts = String(text).replace(/−/g, "-").split(",").map((s) => s.trim()).filter((s) => s.length);
  if (parts.length < 2) return { error: "Enter at least two coefficients, separated by commas." };
  const out = [];
  for (const p of parts) {
    if (!/^[0-9K+\-*/().\s^e]*$/.test(p)) return { error: `“${p}” can use only numbers, K, and + − * / ^ ( ).` };
    let v;
    try {
      v = new Function("K", `"use strict"; return (${p.replace(/\^/g, "**")});`)(K);
    } catch (e) {
      return { error: `Could not read “${p}”.` };
    }
    if (typeof v !== "number" || !isFinite(v)) return { error: `“${p}” is not a finite number.` };
    out.push(v);
  }
  let i = 0;
  while (i < out.length - 1 && out[i] === 0) i++;
  const coeffs = out.slice(i);
  if (coeffs.length < 2) return { error: "The polynomial needs degree 1 or more." };
  return { coeffs };
}

function routhRun(a, eps) {
  const n = a.length - 1, m = Math.floor(n / 2) + 1;
  const scale = Math.max(...a.map(Math.abs));
  const tol = 1e-10 * scale;
  const pad = (r) => Array.from({ length: m + 1 }, (_, j) => r[j] ?? 0);
  const rows = [pad(a.filter((_, i) => i % 2 === 0)), pad(a.filter((_, i) => i % 2 === 1))];
  const kinds = ["coef", "coef"], aux = [];
  if (Math.abs(rows[1][0]) < tol && rows[1].every((v) => Math.abs(v) < tol) && n >= 1) {
    // The s^(n-1) row is all zeros: use the derivative of the s^n row's polynomial.
    const r0 = rows[0];
    aux.push({ row: 1, power: n, coeffs: r0 });
    rows[1] = pad(r0.map((v, k) => v * (n - 2 * k)));
    kinds[1] = "aux";
  } else if (Math.abs(rows[1][0]) < tol) { rows[1][0] = eps; kinds[1] = "eps"; }
  for (let i = 2; i <= n; i++) {
    const r1 = rows[i - 1], r2 = rows[i - 2];
    let row = Array.from({ length: m + 1 }, (_, j) => (j < m ? (r1[0] * r2[j + 1] - r2[0] * r1[j + 1]) / r1[0] : 0));
    row = row.map((v) => (Math.abs(v) < tol ? 0 : v));
    let kind = "calc";
    if (row.every((v) => v === 0)) {
      const p = n - i + 1;              // power of the row above
      aux.push({ row: i, power: p, coeffs: r1.slice() });
      row = pad(r1.map((v, k) => v * (p - 2 * k)).map((v) => (Math.abs(v) < tol ? 0 : v)));
      kind = "aux";
    } else if (row[0] === 0) {
      row[0] = eps;
      kind = "eps";
    }
    rows.push(row);
    kinds.push(kind);
  }
  return { rows, kinds, aux, m };
}

/**
 * Routh's table for the polynomial with coefficients `a` (highest power first).
 * A zero in the first column is replaced by a small epsilon > 0, and a row of
 * zeros by the derivative of the auxiliary polynomial from the row above.
 * Entries are classified by building the table for two values of epsilon.
 */
export function routhTable(a) {
  const e1 = 1e-4, e2 = 1e-7;
  const A = routhRun(a, e1), B = routhRun(a, e2);
  const n = a.length - 1, m = A.m;
  const rows = B.rows.map((row, i) => {
    const cells = [];
    for (let j = 0; j < m; j++) {
      const v1 = A.rows[i][j], v2 = row[j];
      let text, sign = Math.sign(v2), approx = false;
      if (j === 0 && B.kinds[i] === "eps") { text = "ε"; sign = 1; }
      else if (v2 === 0 && v1 === 0) text = "0";
      else {
        const ratio = v2 / v1;
        if (ratio > 100) { text = `${fmtm(v1 * e1)}/ε`; approx = true; }
        else if (ratio < 0.01 && ratio > 0) { text = `${fmtm(v1 / e1)}ε`; approx = true; }
        else text = fmtm(v2, 4);
      }
      const name = `R${i + 1},${j + 1}`;
      let title;
      if (i < 2 && B.kinds[i] === "coef") title = `${name} is the coefficient of s^${n - 2 * j - i}`;
      else if (B.kinds[i] === "aux") title = `${name} comes from the derivative of the auxiliary polynomial from the row above`;
      else if (j === 0 && B.kinds[i] === "eps") title = `${name} was 0, so it is replaced by a small number ε > 0`;
      else title = `${name} = (R${i},1 · R${i - 1},${j + 2} − R${i - 1},1 · R${i},${j + 2}) / R${i},1`;
      cells.push({ text, value: v2, sign, approx, title });
    }
    return { power: n - i, kind: B.kinds[i], cells };
  });
  const signs = rows.map((r) => r.cells[0].sign);
  let changes = 0;
  const changeAt = signs.map((s, i) => {
    if (i === 0) return false;
    const c = s !== 0 && signs[i - 1] !== 0 && s !== signs[i - 1];
    if (c) changes++;
    return c;
  });
  // Roots on the imaginary axis come from the auxiliary polynomials.
  let jw = 0;
  const auxPolys = B.aux.map(({ row, power, coeffs }) => {
    const full = [];
    for (let k = 0; k <= power; k++) full.push(k % 2 === 0 ? coeffs[k / 2] ?? 0 : 0);
    const r = roots(full);
    const onAxis = r.filter(([re]) => Math.abs(re) < 1e-5 * (1 + Math.hypot(...r[0]))).length;
    jw += onAxis;
    return { row, power, coeffs: full, onAxis };
  });
  return {
    n, rows, changes, changeAt, auxPolys, jw,
    hasEps: B.kinds.includes("eps"), hasAux: B.kinds.includes("aux"),
    allSameSign: a.every((v) => Math.sign(v) === Math.sign(a[0]) && v !== 0),
  };
}

const sup = (k) => String(k).split("").map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d]).join("");

/** Text of a polynomial with superscript powers, such as "2s³ + s − 4". */
export function polyUnicode(p, v = "s") {
  const n = p.length - 1, terms = [];
  p.forEach((c, i) => {
    if (Math.abs(c) < 1e-12) return;
    const k = n - i, mag = Math.abs(c);
    const coef = k === 0 || Math.abs(mag - 1) > 1e-12 ? fmt(mag, 4) : "";
    const pow = k === 0 ? "" : k === 1 ? v : `${v}${sup(k)}`;
    terms.push({ neg: c < 0, s: coef + pow });
  });
  if (!terms.length) return "0";
  return terms.map((t, i) => (i === 0 ? (t.neg ? "−" : "") + t.s : (t.neg ? " − " : " + ") + t.s)).join("");
}

/** HTML table for a routhTable result, with the first column highlighted. */
export function routhHTML(res) {
  const cellCss = `padding:4px 12px;border-bottom:1px solid ${C.gray_light};text-align:center;white-space:nowrap`;
  const head = `<tr><th style="${cellCss};border-right:2px solid ${C.navy}">row</th>` +
    res.rows[0].cells.map((_, j) => `<th style="${cellCss}${j === 0 ? `;background:${C.gold_pale}` : ""}">${j === 0 ? "first column" : `column ${j + 1}`}</th>`).join("") +
    `<th style="${cellCss};text-align:left">sign</th></tr>`;
  const body = res.rows.map((r, i) => {
    const note = r.kind === "aux" ? " (from A′(s))" : "";
    const first = r.cells[0];
    const signTxt = first.sign > 0 ? "+" : first.sign < 0 ? "−" : "0";
    const change = res.changeAt[i] ? ` <span style="color:${C.emphasis};font-weight:700">← sign change</span>` : "";
    return `<tr><td style="${cellCss};border-right:2px solid ${C.navy};font-style:italic">s${sup(r.power)}<span style="font-style:normal;font-size:0.8em;color:${C.gray}">${note}</span></td>` +
      r.cells.map((c, j) => `<td title="${c.title}" style="${cellCss}${j === 0 ? `;background:${C.gold_pale};font-weight:700${c.sign < 0 ? `;color:${C.emphasis}` : ""}` : ""}">${c.text}</td>`).join("") +
      `<td style="${cellCss};text-align:left;font-weight:700">${signTxt}${change}</td></tr>`;
  }).join("");
  return `<table style="border-collapse:collapse;font:14px ${SANS_FONT};color:${C.navy};margin:6px 0;font-variant-numeric:tabular-nums">${head}${body}</table>`;
}

/**
 * Roots in the s-plane with the right half-plane shaded.
 * Left-half-plane roots are blue, imaginary-axis roots purple, and right-half-plane roots orange.
 */
export function rootsPlot(rs, { width = 360, height = 320, R = null, title = "Roots in the s-plane" } = {}) {
  const big = Math.max(1, ...rs.map(([re, im]) => Math.max(Math.abs(re), Math.abs(im))));
  const lim = R || niceTicks(0, big * 1.25, 4).find((v) => v >= big * 1.15) || big * 1.3;
  const ax = planeAxes({ width, height, xDomain: [-lim, lim], yDomain: [-lim, lim], xlabel: "Re s", ylabel: "Im s", title });
  const { svg, layer, sx, sy } = ax;
  const shade = el("rect", { x: sx(0), y: sy(lim), width: sx(lim) - sx(0), height: sy(-lim) - sy(lim), fill: C.gold_pale, opacity: 0.9 });
  svg.insertBefore(shade, svg.querySelector("line"));
  sansText(svg, sx(lim) - 6, sy(lim) + 12, "unstable", { anchor: "end", size: 12, color: C.gold_dark, weight: 700 });
  sansText(svg, sx(-lim) + 6, sy(lim) + 12, "stable", { anchor: "start", size: 12, color: C.gray, weight: 700 });
  for (const [re, im] of rs) {
    const tol = 1e-6 * (1 + Math.hypot(re, im));
    const col = Math.abs(re) <= tol ? C.purple : re > 0 ? C.emphasis : C.blue;
    const x = sx(re), y = sy(im), d = 7;
    el("path", { d: `M${x - d},${y - d}L${x + d},${y + d}M${x - d},${y + d}L${x + d},${y - d}`, stroke: col, "stroke-width": 3, "stroke-linecap": "round" }, layer);
  }
  return ax.wrap;
}

// ---------------------------------------------------------------------------
// Demo 10.3: state plane with several trajectories and marked equilibria
// ---------------------------------------------------------------------------

/**
 * State plane like ch05's statePlane, but with several paths and marked equilibria.
 *   marks: [{ x, y, label, filled }]
 * Returns a <div> with .update({ paths: [{ x, y, color, dash }], point }) and an
 * .onpick([x, y]) hook for clicks.
 */
export function phasePlane({ width = 400, height = 340, xDomain = [-2, 2], yDomain = [-2, 2], field = null,
  xlabel = "x", ylabel = "ẋ", title = "State plane", nx = 17, ny = 13, marks = [] } = {}) {
  const ax = planeAxes({ width, height, xDomain, yDomain, xlabel, ylabel, title });
  const { svg, layer, sx, sy, wrap } = ax;
  const id = nextId("clip");
  const defs = svg.querySelector("defs") || el("defs", {}, svg);
  const [x0, x1] = xDomain, [y0, y1] = yDomain;
  el("rect", { x: sx(x0), y: sy(y1), width: sx(x1) - sx(x0), height: sy(y0) - sy(y1) }, el("clipPath", { id }, defs));
  const clip = el("g", { "clip-path": `url(#${id})` }, layer);
  if (field) {
    const headF = arrowMarker(svg, nextId("fld"), C.gray);
    const g = el("g", { opacity: 0.5 }, clip);
    const kx = sx(1) - sx(0), ky = sy(1) - sy(0);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const x = x0 + ((i + 0.5) * (x1 - x0)) / nx, y = y0 + ((j + 0.5) * (y1 - y0)) / ny;
        const [dx, dy] = field(x, y);
        const px = dx * kx, py = dy * ky, L = Math.hypot(px, py);
        if (L < 1e-9) continue;
        const len = 11, cx = sx(x), cy = sy(y), ux = (px / L) * len, uy = (py / L) * len;
        el("line", { x1: cx - ux / 2, y1: cy - uy / 2, x2: cx + ux / 2, y2: cy + uy / 2, stroke: C.gray, "stroke-width": 1.1, "marker-end": headF }, g);
      }
    }
  }
  const pathLayer = el("g", {}, clip);
  for (const mk of marks) {
    el("circle", { cx: sx(mk.x), cy: sy(mk.y), r: 6.5, fill: mk.filled ? C.navy : C.white, stroke: C.navy, "stroke-width": 2.5 }, layer);
    if (mk.label) sansText(layer, sx(mk.x) + 9, sy(mk.y) - 13, mk.label, { size: 12, color: C.navy, weight: 700 });
  }
  const dotLayer = el("g", {}, clip);
  wrap.update = ({ paths = [], point = null } = {}) => {
    pathLayer.replaceChildren();
    dotLayer.replaceChildren();
    for (const p of paths) {
      el("path", {
        d: Array.from(p.x, (xv, i) => `${i ? "L" : "M"}${sx(xv).toFixed(1)},${sy(p.y[i]).toFixed(1)}`).join(""),
        fill: "none", stroke: p.color, "stroke-width": p.width || LINE.curve, "stroke-dasharray": p.dash || null, "stroke-linejoin": "round",
      }, pathLayer);
    }
    if (paths.length) el("circle", { cx: sx(paths[0].x[0]), cy: sy(paths[0].y[0]), r: 5, fill: C.white, stroke: paths[0].color, "stroke-width": 2 }, dotLayer);
    if (point) el("circle", { cx: sx(point[0]), cy: sy(point[1]), r: 6, fill: C.blue, stroke: C.white, "stroke-width": 2 }, dotLayer);
  };
  svg.style.cursor = "crosshair";
  svg.addEventListener("click", (e) => {
    if (!wrap.onpick) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(svg.getScreenCTM().inverse());
    const x = x0 + ((q.x - sx(x0)) / (sx(x1) - sx(x0))) * (x1 - x0);
    const y = y0 + ((q.y - sy(y0)) / (sy(y1) - sy(y0))) * (y1 - y0);
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) wrap.onpick([x, y]);
  });
  return wrap;
}

// ---------------------------------------------------------------------------
// Frequency response: Bode plots and stability margins
// ---------------------------------------------------------------------------

/** n log-spaced frequencies from wMin to wMax (rad/s). */
export const logspace = (wMin, wMax, n = 600) =>
  Array.from({ length: n }, (_, i) => wMin * Math.pow(wMax / wMin, i / (n - 1)));

/**
 * Frequency response of L(s) = num(s)/den(s) e^(-sT). The phase is
 * continuous (unwrapped): it is the sum of the angles from each zero and pole,
 * which change smoothly with w unless a root sits on the imaginary axis.
 * Returns a function w -> { mag (dB), phase (deg) }.
 */
export function freqResponse(num, den, T = 0) {
  const zs = roots(num), ps = roots(den);
  const k0 = num.find((v) => v !== 0) / den.find((v) => v !== 0);
  const ang = (w, [re, im]) => Math.atan2(w - im, -re);
  return (w) => {
    const N = polyEval(num, [0, w]), D = polyEval(den, [0, w]);
    const mag = 20 * Math.log10(Math.hypot(...N) / Math.hypot(...D));
    let ph = (k0 < 0 ? Math.PI : 0) - w * T;
    for (const z of zs) ph += ang(w, z);
    for (const p of ps) ph -= ang(w, p);
    return { mag, phase: ph * DEG };
  };
}

function bisect(f, a, b, it = 60) {
  let fa = f(a);
  for (let i = 0; i < it; i++) {
    const m = Math.sqrt(a * b), fm = f(m);
    if (Math.sign(fm) === Math.sign(fa)) { a = m; fa = fm; } else b = m;
  }
  return Math.sqrt(a * b);
}

/**
 * Gain and phase margins of the loop L, given as freqResponse's function, on
 * [wMin, wMax]. Uses the first gain crossover and the first phase crossover.
 * Returns { wc, pm (deg), w180, gm (dB) }; a missing crossover gives Infinity.
 */
export function margins(L, wMin = 1e-2, wMax = 1e3) {
  const ws = logspace(wMin, wMax, 1500);
  const F = ws.map(L);
  let wc = null, w180 = null;
  for (let i = 1; i < ws.length && wc === null; i++) {
    if (F[i - 1].mag >= 0 && F[i].mag < 0) wc = bisect((w) => L(w).mag, ws[i - 1], ws[i]);
  }
  for (let i = 1; i < ws.length && w180 === null; i++) {
    for (let k = 0; k < 6; k++) {
      const g = (w) => L(w).phase + 180 + 360 * k;
      if (g(ws[i - 1]) > 0 && g(ws[i]) <= 0) { w180 = bisect(g, ws[i - 1], ws[i]); break; }
    }
  }
  let pm = Infinity, gm = Infinity;
  if (wc !== null) {
    pm = 180 + L(wc).phase;
    pm = ((pm + 180) % 360 + 360) % 360 - 180;
  }
  if (w180 !== null) gm = -L(w180).mag;
  // Snap round-off to zero so that a loop exactly at the boundary reads 0.
  if (Math.abs(pm) < 1e-7) pm = 0;
  if (Math.abs(gm) < 1e-9) gm = 0;
  return { wc, pm, w180, gm };
}

/** Wrap a phase in degrees into (-180, 180]. */
export const wrapPhase = (p) => { const q = ((p + 180) % 360 + 360) % 360 - 180; return q === -180 ? 180 : q; };

/**
 * Bode plot (magnitude in dB over phase in degrees) on a log frequency axis.
 *   w, mag, phase: arrays; a NaN in phase breaks the curve.
 *   m: margins() result to mark, or null.
 * Returns a <div> with a hover readout.
 */
export function bodePlot({ w, mag, phase, width = 420, height = 380, magDomain = null, phaseDomain = null,
  m = null, color = C.blue, wrapped = false } = {}) {
  const wrap = document.createElement("div");
  wrap.style.position = "relative";
  wrap.style.maxWidth = `${width}px`;
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  wrap.appendChild(svg);
  el("title", {}, svg).textContent = "Bode plot: magnitude in decibels above, phase in degrees below, against frequency on a log scale";
  const ml = 76, mr = 24, gap = 34, top = 14, bottom = 50;
  const ih = (height - top - bottom - gap) / 2, iw = width - ml - mr;
  const lw0 = Math.log10(w[0]), lw1 = Math.log10(w[w.length - 1]);
  const sx = (v) => ml + ((Math.log10(v) - lw0) / (lw1 - lw0)) * iw;
  const finite = (a) => a.filter((v) => isFinite(v));
  const [g0, g1] = magDomain || [Math.min(...finite(mag)), Math.max(...finite(mag))];
  const [p0, p1] = phaseDomain || [Math.min(...finite(phase)), Math.max(...finite(phase))];
  const panels = [
    { y0: top, lo: g0, hi: g1, label: "magnitude (dB)", data: mag, ref: 0, step: null },
    { y0: top + ih + gap, lo: p0, hi: p1, label: "phase (deg)", data: phase, ref: -180, step: p1 - p0 > 400 ? 180 : 90 },
  ];
  const head = arrowMarker(svg, nextId("bd"), C.navy);
  for (const P of panels) {
    P.sy = (v) => P.y0 + (1 - (v - P.lo) / (P.hi - P.lo)) * ih;
    const ticks = P.step ? (() => { const t = []; for (let v = Math.ceil(P.lo / P.step) * P.step; v <= P.hi + 1e-9; v += P.step) t.push(v); return t; })() : niceTicks(P.lo, P.hi, 4);
    for (const v of ticks) {
      el("line", { x1: ml, x2: ml + iw, y1: P.sy(v), y2: P.sy(v), stroke: C.gray_light, "stroke-width": 1 }, svg);
      sansText(svg, ml - 7, P.sy(v), fmtm(v), { anchor: "end", size: 11, color: C.gray });
    }
    for (let k = Math.ceil(lw0); k <= Math.floor(lw1); k++) {
      el("line", { x1: sx(10 ** k), x2: sx(10 ** k), y1: P.y0, y2: P.y0 + ih, stroke: C.gray_light, "stroke-width": 1 }, svg);
    }
    el("line", { x1: ml, x2: ml + iw, y1: P.sy(P.ref), y2: P.sy(P.ref), stroke: C.navy, "stroke-width": 1.25, "stroke-dasharray": "6,4" }, svg);
    el("rect", { x: ml, y: P.y0, width: iw, height: ih, fill: "none", stroke: C.navy, "stroke-width": 1 }, svg);
    const yl = sansText(svg, 13, P.y0 + ih / 2, P.label, { anchor: "middle", size: 12 });
    yl.setAttribute("transform", `rotate(-90 13 ${P.y0 + ih / 2})`);
    const cid = nextId("bclip");
    el("rect", { x: ml, y: P.y0, width: iw, height: ih }, el("clipPath", { id: cid }, svg.querySelector("defs")));
    P.g = el("g", { "clip-path": `url(#${cid})` }, svg);
    let d = "", pen = false;
    P.data.forEach((v, i) => {
      if (!isFinite(v)) { pen = false; return; }
      d += `${pen ? "L" : "M"}${sx(w[i]).toFixed(1)},${P.sy(v).toFixed(1)}`;
      pen = true;
    });
    el("path", { d, fill: "none", stroke: color, "stroke-width": LINE.curve, "stroke-linejoin": "round" }, P.g);
  }
  for (let k = Math.ceil(lw0); k <= Math.floor(lw1); k++) {
    sansText(svg, sx(10 ** k), height - bottom + 16, fmt(10 ** k), { anchor: "middle", size: 11, color: C.gray });
  }
  sansText(svg, ml + iw / 2, height - 8, "frequency ω (rad/s, log scale)", { anchor: "middle", size: 12 });
  const [M, Ph] = panels;
  if (m) {
    if (m.wc !== null && isFinite(m.pm)) {
      const x = sx(m.wc), phc = m.pm - 180;
      el("line", { x1: x, x2: x, y1: M.y0, y2: Ph.y0 + ih, stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "3,3" }, svg);
      el("circle", { cx: x, cy: M.sy(0), r: 4.5, fill: C.emphasis, stroke: C.white, "stroke-width": 1.5 }, M.g);
      const yA = Ph.sy(-180), yB = Ph.sy(wrapped ? wrapPhase(phc) : phc);
      if (!wrapped || Math.abs(wrapPhase(phc) - phc) < 1e-6) {
        el("line", { x1: x, x2: x, y1: yA, y2: yB, stroke: C.emphasis, "stroke-width": 3, "marker-end": Math.abs(yB - yA) > 12 ? head : null }, Ph.g);
      }
      sansText(svg, x + 6, Math.min(Ph.y0 + ih - 10, Math.max(Ph.y0 + 10, (yA + yB) / 2)), `PM = ${fmtm(m.pm)}°`, { size: 12, color: C.emphasis, weight: 700 });
    }
    if (m.w180 !== null && isFinite(m.gm)) {
      const x = sx(m.w180), magAt = -m.gm;
      el("line", { x1: x, x2: x, y1: M.y0, y2: Ph.y0 + ih, stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "3,3" }, svg);
      el("circle", { cx: x, cy: Ph.sy(wrapped ? 180 : -180), r: 4.5, fill: C.purple, stroke: C.white, "stroke-width": 1.5 }, Ph.g);
      const yA = M.sy(0), yB = M.sy(Math.max(M.lo, Math.min(M.hi, magAt)));
      el("line", { x1: x, x2: x, y1: yB, y2: yA, stroke: C.purple, "stroke-width": 3, "marker-end": Math.abs(yB - yA) > 12 ? head : null }, M.g);
      sansText(svg, x > ml + 0.6 * iw ? x - 8 : x + 6, Math.min(M.y0 + ih - 10, Math.max(M.y0 + 9, Math.abs(yB - yA) > 24 ? (yA + yB) / 2 : Math.min(yA, yB) - 9)), `GM = ${fmtm(m.gm)} dB`, { size: 12, anchor: x > ml + 0.6 * iw ? "end" : "start", color: C.purple, weight: 700 });
    }
  }
  // Hover readout.
  const hover = el("line", { y1: M.y0, y2: Ph.y0 + ih, stroke: C.navy, "stroke-width": 1, visibility: "hidden" }, svg);
  const tip = document.createElement("div");
  tip.className = "me-tooltip";
  tip.style.display = "none";
  wrap.appendChild(tip);
  const overlay = el("rect", { x: ml, y: M.y0, width: iw, height: Ph.y0 + ih - M.y0, fill: "transparent" }, svg);
  overlay.addEventListener("pointermove", (ev) => {
    const box = svg.getBoundingClientRect();
    const xv = ((ev.clientX - box.left) / box.width) * width;
    const wq = 10 ** (lw0 + ((xv - ml) / iw) * (lw1 - lw0));
    let j = 0;
    for (let i = 1; i < w.length; i++) if (Math.abs(w[i] - wq) < Math.abs(w[j] - wq)) j = i;
    hover.setAttribute("x1", sx(w[j])); hover.setAttribute("x2", sx(w[j]));
    hover.setAttribute("visibility", "visible");
    tip.innerHTML = `ω = ${fmt(w[j])} rad/s<br>|L| = ${fmtm(mag[j])} dB<br>phase = ${isFinite(phase[j]) ? fmtm(phase[j]) : "none"}°`;
    tip.style.display = "block";
    tip.style.left = `${Math.min(((sx(w[j]) / width) * box.width) + 12, box.width - tip.offsetWidth - 4)}px`;
    tip.style.top = `${(ev.clientY - box.top) - 10}px`;
  });
  overlay.addEventListener("pointerleave", () => { hover.setAttribute("visibility", "hidden"); tip.style.display = "none"; });
  return wrap;
}

// ---------------------------------------------------------------------------
// Demo 10.7: unstable pole-zero cancellation, solved exactly by residues
// ---------------------------------------------------------------------------

/**
 * Step response of C(s) P(s) with C = (s - 1)/(s + 5) and P = 1/((s - 1 - delta)(s + 2)),
 * plus the plant's free response from x(0) = x0 (at rest).
 * Returns { t, y, grow } where grow is the coefficient of e^((1 + delta) t).
 */
export function cancellationResponse({ delta = 0, x0 = 0, tEnd = 20, n = 2001 } = {}) {
  const p = 1 + delta, ps = [0, -5, p, -2];
  const res = ps.map((q, i) => (q - 1) / ps.reduce((acc, o, k) => (k === i ? acc : acc * (q - o)), 1));
  const free = [(2 * x0) / (p + 2), (x0 * p) / (p + 2)];       // at p and at -2
  const t = new Float64Array(n), y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const ti = (tEnd * i) / (n - 1);
    t[i] = ti;
    let v = 0;
    ps.forEach((q, k) => { v += res[k] * Math.exp(q * ti); });
    y[i] = v + free[0] * Math.exp(p * ti) + free[1] * Math.exp(-2 * ti);
  }
  return { t, y, grow: res[2] + free[0] };
}

// ---------------------------------------------------------------------------
// Demo 10.8: a feedback loop with a time delay
// ---------------------------------------------------------------------------

/**
 * Unit-step response of the unity feedback loop around L(s) = K e^(-sT)/(s + 1):
 *   y' = -y + K e(t - T),  e = 1 - y,  with y = 0 for t <= 0.
 * Returns { t, y }; the run stops early if |y| passes yMax.
 */
export function simulateDelayLoop({ K = 2, T = 0.1, tEnd = 20, dt = 0.001, every = 20, yMax = 50 } = {}) {
  const n = Math.round(tEnd / dt), lag = Math.round(T / dt);
  const ys = new Float64Array(n + 1);
  const t = [], y = [];
  for (let k = 0; k <= n; k++) {
    if (k % every === 0 || k === n) { t.push(k * dt); y.push(ys[k]); }
    if (k === n) break;
    const j = k - lag;
    const e = j >= 0 ? 1 - ys[j] : 0;
    ys[k + 1] = ys[k] + dt * (-ys[k] + K * e);
    if (Math.abs(ys[k + 1]) > yMax) { t.push((k + 1) * dt); y.push(ys[k + 1]); break; }
  }
  return { t, y };
}

// ---------------------------------------------------------------------------
// Root locus, and the demo where a motor balances a pendulum
// ---------------------------------------------------------------------------

/** The pendulum of the root locus demo: the pendulum of Demo 8.2 on a motor. */
export const RL_PEND = { m: 0.2, ell: 0.5, g: 9.81, b: 0.04 };

/**
 * Open loop of the pendulum demo, L(s) = K N(s)/D(s), as polynomials.
 * The motor applies u = -K (theta + tauD thetadot) about the chosen equilibrium,
 * through a first-order lag with time constant tauM (0 for an ideal motor).
 *   D(s) = (J s^2 + b s +- m g l)(tauM s + 1),  N(s) = tauD s + 1.
 */
export function pendulumLoop({ upright = true, tauD = 0.2, tauM = 0.05 } = {}) {
  const { m, ell, g, b } = RL_PEND, J = m * ell * ell, sgn = upright ? -1 : 1;
  const D = polyMul([J, b, sgn * m * g * ell], tauM > 0 ? [tauM, 1] : [1]);
  const N = tauD > 0 ? [tauD, 1] : [1];
  return { N, D };
}

/** Order the roots r to follow the roots prev, by the cheapest pairing (exhaustive for up to 5 roots). */
function matchRoots(prev, r) {
  const n = r.length, cost = (i, j) => Math.hypot(prev[i][0] - r[j][0], prev[i][1] - r[j][1]);
  if (n > 5) {
    const used = new Set();
    return prev.map((_, i) => {
      let best = -1;
      for (let j = 0; j < n; j++) if (!used.has(j) && (best < 0 || cost(i, j) < cost(i, best))) best = j;
      used.add(best);
      return best;
    });
  }
  let best = null, bestC = Infinity;
  const perm = (a, k) => {
    if (k === n) {
      const c = a.reduce((s, j, i) => s + cost(i, j), 0);
      if (c < bestC) { bestC = c; best = a.slice(); }
      return;
    }
    for (let i = k; i < n; i++) { [a[k], a[i]] = [a[i], a[k]]; perm(a, k + 1); [a[k], a[i]] = [a[i], a[k]]; }
  };
  perm(Array.from({ length: n }, (_, i) => i), 0);
  return best;
}

/**
 * Root locus of D(s) + K N(s) = 0 for K from 0 to kMax, with deg N < deg D.
 * Returns { branches: [[[re, im, K], ...], ...], poles, zeros, asymptotes: { angles (rad), center } }.
 */
export function rootLocus(N, D, { kMin = 1e-4, kMax = 1e5, n = 900 } = {}) {
  const Ks = [0];
  for (let i = 0; i < n; i++) Ks.push(kMin * (kMax / kMin) ** (i / (n - 1)));
  const poles = roots(D), zeros = N.length > 1 ? roots(N) : [];
  let prev = poles;
  const branches = poles.map(([re, im]) => [[re, im, 0]]);
  for (const K of Ks.slice(1)) {
    const r = roots(polyAdd(D, N.map((c) => c * K)));
    if (r.length !== prev.length) continue;
    const order = matchRoots(prev, r);
    prev = order.map((j) => r[j]);
    prev.forEach(([re, im], i) => branches[i].push([re, im, K]));
  }
  const q = poles.length - zeros.length;
  const center = q > 0 ? (poles.reduce((s, p) => s + p[0], 0) - zeros.reduce((s, z) => s + z[0], 0)) / q : 0;
  const angles = Array.from({ length: Math.max(0, q) }, (_, k) => ((2 * k + 1) * Math.PI) / q);
  return { branches, poles, zeros, asymptotes: { angles, center } };
}

/**
 * Gains where a closed-loop pole crosses the imaginary axis, found by bisection,
 * and the ranges of K in (0, kMax] where every closed-loop pole has a negative real part.
 * Returns [[kLow, kHigh], ...], with kHigh = Infinity for a range that never ends.
 */
export function stableGains(N, D, { kMin = 1e-4, kMax = 1e5, n = 600 } = {}) {
  const maxRe = (K) => Math.max(...roots(polyAdd(D, N.map((c) => c * K))).map((r) => r[0]));
  const Ks = Array.from({ length: n }, (_, i) => kMin * (kMax / kMin) ** (i / (n - 1)));
  const s = Ks.map((K) => maxRe(K) < -1e-9);
  const edge = (a, b) => { for (let i = 0; i < 50; i++) { const m = Math.sqrt(a * b); if ((maxRe(m) < -1e-9) === (maxRe(a) < -1e-9)) a = m; else b = m; } return Math.sqrt(a * b); };
  const out = [];
  let start = s[0] ? 0 : null;
  for (let i = 1; i < n; i++) {
    if (s[i] && !s[i - 1]) start = edge(Ks[i - 1], Ks[i]);
    if (!s[i] && s[i - 1]) { out.push([start, edge(Ks[i - 1], Ks[i])]); start = null; }
  }
  if (start !== null) out.push([start, Infinity]);
  return out;
}

/**
 * Root locus in the s-plane: the open-loop poles (x) and zeros (o), the branches,
 * the asymptotes (dashed), and the closed-loop poles for the current gain (dots).
 * Hover near a branch to read its gain, and click to choose that gain with onPick(K).
 */
export function rootLocusPlot(locus, K, { width = 400, height = 350, xDomain = [-24, 8], yDomain = [-14, 14],
  onPick = null, kUnit = "" } = {}) {
  const ax = planeAxes({ width, height, xDomain, yDomain, xlabel: "Re s", ylabel: "Im s", title: "Root locus in the s-plane" });
  const { svg, layer, sx, sy } = ax;
  const [x0, x1] = xDomain, [y0, y1] = yDomain;
  const shade = el("rect", { x: sx(0), y: sy(y1), width: sx(x1) - sx(0), height: sy(y0) - sy(y1), fill: C.gold_pale, opacity: 0.9 });
  svg.insertBefore(shade, svg.querySelector("line"));
  sansText(svg, sx(x1) - 6, sy(y1) + 12, "unstable", { anchor: "end", size: 12, color: C.gold_dark, weight: 700 });
  const clipId = nextId("rlclip");
  el("rect", { x: sx(x0), y: sy(y1), width: sx(x1) - sx(x0), height: sy(y0) - sy(y1) }, el("clipPath", { id: clipId }, el("defs", {}, svg)));
  layer.setAttribute("clip-path", `url(#${clipId})`);

  // Asymptotes, from their center out past the edge of the plot.
  const far = 4 * Math.max(x1 - x0, y1 - y0);
  for (const a of locus.asymptotes.angles) {
    if (Math.abs(a - Math.PI) < 1e-9) continue; // along the negative real axis, which the axis already draws
    const c = locus.asymptotes.center;
    el("line", { x1: sx(c), y1: sy(0), x2: sx(c + far * Math.cos(a)), y2: sy(far * Math.sin(a)), stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "6,5" }, layer);
  }
  // Branches.
  for (const br of locus.branches) {
    el("path", { d: pathD(br.map(([re, im]) => [sx(Math.max(x0 - 50, Math.min(x1 + 50, re))), sy(Math.max(y0 - 50, Math.min(y1 + 50, im)))])), fill: "none", stroke: C.blue, "stroke-width": 2.5, "stroke-linejoin": "round" }, layer);
  }
  // Open-loop poles and zeros.
  for (const [re, im] of locus.poles) {
    const x = sx(re), y = sy(im), d = 7;
    el("path", { d: `M${x - d},${y - d}L${x + d},${y + d}M${x - d},${y + d}L${x + d},${y - d}`, stroke: C.navy, "stroke-width": 3, "stroke-linecap": "round" }, layer);
  }
  for (const [re, im] of locus.zeros) el("circle", { cx: sx(re), cy: sy(im), r: 7, fill: C.white, stroke: C.navy, "stroke-width": 3 }, layer);
  // Closed-loop poles for this K, interpolated along each branch.
  const dots = locus.branches.map((br) => {
    let i = br.findIndex((p) => p[2] >= K);
    if (i < 0) i = br.length - 1;
    const a = br[Math.max(0, i - 1)], b = br[i], f = b[2] > a[2] ? (K - a[2]) / (b[2] - a[2]) : 0;
    return [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])];
  });
  for (const [re, im] of dots) {
    el("circle", { cx: sx(re), cy: sy(im), r: 7, fill: re > 1e-6 ? C.emphasis : C.gold, stroke: C.black, "stroke-width": 1.5 }, layer);
  }

  // Hover and click: the gain at the nearest point of any branch.
  const tip = el("g", { visibility: "hidden" }, svg);
  const tipDot = el("circle", { r: 5, fill: "none", stroke: C.black, "stroke-width": 1.5 }, tip);
  const tipBg = el("rect", { fill: C.white, stroke: C.gray_light, rx: 3 }, tip);
  const tipText = sansText(tip, 0, 0, "", { size: 12, color: C.navy });
  const pts = locus.branches.flat();
  const nearest = (ev) => {
    const r = svg.getBoundingClientRect(), k = width / r.width;
    const px = (ev.clientX - r.left) * k, py = (ev.clientY - r.top) * k;
    let best = null, bd = 18;
    for (const p of pts) { const d = Math.hypot(sx(p[0]) - px, sy(p[1]) - py); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  svg.addEventListener("pointermove", (ev) => {
    const p = nearest(ev);
    if (!p || p[2] === 0) { tip.setAttribute("visibility", "hidden"); svg.style.cursor = ""; return; }
    const x = sx(p[0]), y = sy(p[1]), right = x < width - 150;
    tipDot.setAttribute("cx", x); tipDot.setAttribute("cy", y);
    tipText.textContent = `K = ${fmt(p[2])}${kUnit}${onPick ? ", click to use" : ""}`;
    tipText.setAttribute("x", right ? x + 12 : x - 12); tipText.setAttribute("y", y - 14);
    tipText.setAttribute("text-anchor", right ? "start" : "end");
    const bb = tipText.getBBox();
    tipBg.setAttribute("x", bb.x - 4); tipBg.setAttribute("y", bb.y - 2); tipBg.setAttribute("width", bb.width + 8); tipBg.setAttribute("height", bb.height + 4);
    tip.setAttribute("visibility", "visible");
    svg.style.cursor = onPick ? "pointer" : "";
  });
  svg.addEventListener("pointerleave", () => tip.setAttribute("visibility", "hidden"));
  if (onPick) svg.addEventListener("click", (ev) => { const p = nearest(ev); if (p && p[2] > 0) onPick(p[2]); });
  ax.wrap.closedLoop = dots;
  return ax.wrap;
}

/**
 * Nonlinear simulation of the pendulum demo from a tilt theta0 off the chosen equilibrium.
 * phi is the angle from hanging straight down, theta = phi - phi*, and
 *   J phi'' = um - b phi' - m g l sin(phi),  tauM um' = uc - um,  uc = -K (theta + tauD theta').
 * Returns { t, theta (deg), u (N m), lost } and stops once |theta| passes 90 degrees.
 */
export function simulatePendulumLoop({ upright = true, tauD = 0.2, tauM = 0.05, K = 2, theta0 = 10 / DEG, tEnd = 8, dt = 0.0005, every = 20 } = {}) {
  const { m, ell, g, b } = RL_PEND, J = m * ell * ell, phiStar = upright ? Math.PI : 0;
  const uc = (x) => -K * (x[0] - phiStar + tauD * x[1]);
  const f = (x) => {
    const um = tauM > 0 ? x[2] : uc(x);
    return [x[1], (um - b * x[1] - m * g * ell * Math.sin(x[0])) / J, tauM > 0 ? (uc(x) - x[2]) / tauM : 0];
  };
  let x = [phiStar + theta0, 0, tauM > 0 ? uc([phiStar + theta0, 0]) : 0];
  const t = [], theta = [], u = [];
  const n = Math.round(tEnd / dt);
  let lost = null;
  for (let k = 0; k <= n; k++) {
    if (k % every === 0) { t.push(k * dt); theta.push((x[0] - phiStar) * DEG); u.push(tauM > 0 ? x[2] : uc(x)); }
    if (Math.abs(x[0] - phiStar) > Math.PI / 2) { lost = k * dt; t.push(k * dt); theta.push((x[0] - phiStar) * DEG); u.push(tauM > 0 ? x[2] : uc(x)); break; }
    const k1 = f(x), k2 = f(x.map((v, i) => v + 0.5 * dt * k1[i])), k3 = f(x.map((v, i) => v + 0.5 * dt * k2[i])), k4 = f(x.map((v, i) => v + dt * k3[i]));
    x = x.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  }
  return { t, theta, u, lost };
}

/**
 * A pendulum on a motor shaft at the center of the drawing, so that it can hang
 * down or balance upright. Returns an <svg> with .update({ phi, u, uMax, upright }),
 * where phi is the angle from hanging straight down (rad, counterclockwise).
 */
export function motorPendulum({ width = 280, height = 300, rod = 105 } = {}) {
  const svg = svgBox(width, height, "A pendulum on the shaft of a motor, which applies a torque u to hold it hanging down or balanced upright");
  svg.classList.add("me-panel");
  const headB = arrowMarker(svg, nextId("mp"), C.blue);
  const px = width / 2, py = height / 2 + 6;
  // A bracket from a wall on the left holds the motor, so the pendulum can swing all the way around.
  const wallX = 22;
  hatch(svg, wallX, py - 40, wallX, py + 40, "left");
  el("rect", { x: wallX, y: py - 5, width: px - wallX, height: 10, fill: C.gray_light, stroke: C.black, "stroke-width": 1.5 }, svg);
  const ref = el("line", { x1: px, y1: py, x2: px, y2: py - rod - 26, stroke: C.gray, "stroke-width": 1.25, "stroke-dasharray": "5,4" }, svg);
  const arc = el("path", { fill: "none", stroke: C.navy, "stroke-width": 1.25 }, svg);
  const thLabel = mathText(svg, 0, 0, "θ", { size: 18, color: C.navy });
  const arm = el("g", {}, svg);
  el("line", { x1: 0, y1: 0, x2: 0, y2: rod, stroke: C.black, "stroke-width": 3 }, arm);
  el("circle", { cx: 0, cy: rod, r: 15, fill: C.gold_light, stroke: C.black, "stroke-width": LINE.schematic }, arm);
  el("circle", { cx: px, cy: py, r: 13, fill: C.gold, stroke: C.black, "stroke-width": 1.75 }, svg);
  el("circle", { cx: px, cy: py, r: 3, fill: C.black }, svg);
  const torque = el("path", { fill: "none", stroke: C.blue, "stroke-width": 2.5, "marker-end": headB }, svg);
  const uLabel = mathText(svg, px + 44, py, "u", { size: 19, color: C.blue });
  svg.update = ({ phi = Math.PI, u = 0, uMax = 1, upright = true } = {}) => {
    arm.setAttribute("transform", `translate(${px},${py}) rotate(${(phi * 180) / Math.PI})`);
    // Reference line along the equilibrium, and the tilt theta from it.
    const dir = upright ? -1 : 1;
    ref.setAttribute("y2", py + dir * (rod + 26));
    const th = phi - (upright ? Math.PI : 0), r = 48, show = Math.abs(th) > 0.12 && Math.abs(th) < 3;
    const P = (a) => [px - r * Math.sin(a), py + r * Math.cos(a)];
    const [ax0, ay0] = P(upright ? Math.PI : 0), [ax1, ay1] = P(phi);
    arc.setAttribute("d", `M${ax0.toFixed(1)},${ay0.toFixed(1)} A${r},${r} 0 0 ${th > 0 ? 1 : 0} ${ax1.toFixed(1)},${ay1.toFixed(1)}`);
    const [lx, ly] = [px - (r + 14) * Math.sin(phi - th / 2), py + (r + 14) * Math.cos(phi - th / 2)];
    thLabel.setAttribute("x", lx); thLabel.setAttribute("y", ly);
    arc.setAttribute("visibility", show ? "visible" : "hidden");
    thLabel.setAttribute("visibility", show ? "visible" : "hidden");
    // Torque arrow on the right of the shaft, counterclockwise for u > 0.
    const frac = Math.min(1, Math.abs(u) / uMax), rr = 24, sweep = 0.3 + 1.5 * frac, d = u >= 0 ? 1 : -1;
    const Q = (a) => [px + rr * Math.cos(a), py - rr * Math.sin(a)];
    const [x0, y0] = Q(-d * sweep / 2), [x1, y1] = Q(d * sweep / 2);
    torque.setAttribute("d", `M${x0.toFixed(1)},${y0.toFixed(1)} A${rr},${rr} 0 0 ${d > 0 ? 0 : 1} ${x1.toFixed(1)},${y1.toFixed(1)}`);
    torque.setAttribute("visibility", frac > 0.04 ? "visible" : "hidden");
    uLabel.setAttribute("visibility", frac > 0.04 ? "visible" : "hidden");
  };
  svg.update({});
  return svg;
}
