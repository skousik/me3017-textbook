// Chapter 4: an interactive block diagram builder.
// Students place blocks and summers, wire them, type each block's transfer
// function, and see the diagram's transfer function from U(s) to Y(s).
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, mathText, sansText, arrowMarker, nextId, fmt, timePlot } from "./me3017.js";
import { roots, polyText, stepResponse } from "./tf.js";

// ---------------------------------------------------------------------------
// Polynomials (descending powers of s, as in tf.js) and rational functions
// ---------------------------------------------------------------------------

const EPS = 1e-12;
function trim(p) {
  const scale = Math.max(1e-300, ...p.map(Math.abs));
  let i = 0;
  while (i < p.length - 1 && Math.abs(p[i]) <= EPS * scale) i++;
  return p.slice(i);
}
const isZero = (p) => trim(p).every((c) => c === 0) || Math.max(...p.map(Math.abs)) < 1e-300;
function pAdd(a, b) {
  const n = Math.max(a.length, b.length), out = new Array(n).fill(0);
  a.forEach((v, i) => { out[n - a.length + i] += v; });
  b.forEach((v, i) => { out[n - b.length + i] += v; });
  return out;
}
function pMul(a, b) {
  const out = new Array(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => { out[i + j] += x * y; }));
  return out;
}
const pNeg = (a) => a.map((v) => -v);
const pPow = (a, k) => { let out = [1]; for (let i = 0; i < k; i++) out = pMul(out, a); return out; };

// A rational function is { num, den }.
const R = (num, den = [1]) => ({ num, den });
const rAdd = (x, y) => R(pAdd(pMul(x.num, y.den), pMul(y.num, x.den)), pMul(x.den, y.den));
const rSub = (x, y) => rAdd(x, R(pNeg(y.num), y.den));
const rMul = (x, y) => R(pMul(x.num, y.num), pMul(x.den, y.den));
function rDiv(x, y) {
  if (isZero(y.num)) throw new Error("division by zero");
  return R(pMul(x.num, y.den), pMul(x.den, y.num));
}

/** Polynomial with the given roots ([re, im] pairs) times k, with real coefficients. */
function fromRoots(rs, k) {
  let p = [[1, 0]];
  for (const [re, im] of rs) {
    const out = Array.from({ length: p.length + 1 }, () => [0, 0]);
    p.forEach(([a, b], i) => {
      out[i][0] += a; out[i][1] += b;
      out[i + 1][0] -= a * re - b * im; out[i + 1][1] -= a * im + b * re;
    });
    p = out;
  }
  return p.map(([a]) => a * k);
}

/**
 * Cancel common roots of num and den, then scale so the denominator is monic.
 * Roots closer than tol (relative) are treated as equal.
 */
export function cancel(g, tol = 1e-6) {
  let num = trim(g.num), den = trim(g.den);
  if (isZero(den)) throw new Error("zero denominator");
  if (isZero(num)) return R([0], [1]);
  const kn = num[0], kd = den[0];
  let zn = roots(num), zd = roots(den);
  const keep = [];
  for (const z of zn) {
    const j = zd.findIndex((p) => Math.hypot(p[0] - z[0], p[1] - z[1]) < tol * Math.max(1, Math.hypot(...z)) * 1e3);
    if (j >= 0) zd.splice(j, 1); else keep.push(z);
  }
  num = fromRoots(keep, kn / kd);
  den = fromRoots(zd, 1);
  // Snap round-off in the coefficients.
  const snap = (p) => p.map((c) => (Math.abs(c - Math.round(c)) < 1e-9 * Math.max(1, Math.abs(c)) ? Math.round(c) : c));
  return R(snap(num), snap(den));
}

// ---------------------------------------------------------------------------
// Parsing a transfer function typed by a student, such as "10/(s^2+2s+5)"
// ---------------------------------------------------------------------------

export function parseTF(text) {
  const src = String(text).replace(/\s+/g, "").replace(/\*\*/g, "^").replace(/·|×/g, "*").replace(/−/g, "-");
  if (!src) throw new Error("type a transfer function, such as 1/(s+2)");
  let i = 0;
  const peek = () => src[i];
  const fail = (msg) => { throw new Error(msg); };
  function number() {
    const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(src.slice(i));
    if (!m) fail(`unexpected “${peek() ?? "end"}”`);
    i += m[0].length;
    return R([parseFloat(m[0])]);
  }
  function atom() {
    const c = peek();
    if (c === "(") { i++; const v = expr(); if (peek() !== ")") fail("missing “)”"); i++; return v; }
    if (c === "s") { i++; return R([1, 0]); }
    if (c !== undefined && /[\d.]/.test(c)) return number();
    fail(c === undefined ? "the expression ends too early" : `unexpected “${c}” (use numbers, s, + − * / ^ and parentheses)`);
  }
  function power() {
    let v = atom();
    if (peek() === "^") {
      i++;
      const m = /^\d+/.exec(src.slice(i));
      if (!m) fail("a power must be a whole number, such as s^2");
      i += m[0].length;
      const k = parseInt(m[0], 10);
      if (k > 8) fail("powers above 8 are not supported");
      v = R(pPow(v.num, k), pPow(v.den, k));
    }
    return v;
  }
  function unary() {
    if (peek() === "-") { i++; const v = unary(); return R(pNeg(v.num), v.den); }
    if (peek() === "+") { i++; return unary(); }
    return power();
  }
  function term() {
    let v = unary();
    for (;;) {
      const c = peek();
      if (c === "*") { i++; v = rMul(v, unary()); }
      else if (c === "/") { i++; v = rDiv(v, unary()); }
      else if (c === "(" || c === "s" || (c !== undefined && /[\d.]/.test(c))) v = rMul(v, power());   // implicit product, as in 2s or (s+1)(s+2)
      else return v;
    }
  }
  function expr() {
    let v = term();
    for (;;) {
      if (peek() === "+") { i++; v = rAdd(v, term()); }
      else if (peek() === "-") { i++; v = rSub(v, term()); }
      else return v;
    }
  }
  const v = expr();
  if (i < src.length) fail(`unexpected “${src[i]}”`);
  return cancel(v);
}

// ---------------------------------------------------------------------------
// Solving a diagram
// ---------------------------------------------------------------------------

// Signal names for the outputs of blocks and summers. Letters that sympy or
// the chapter use for something else (E, G, I, N, O, Q, S, U, Y) are skipped.
const LETTERS = "ABCDFHJKLMPRTVWXZ".split("");
const SIGNS = { sum: ["a", "b", "c"] };

/** Input ports of an element. */
const inPorts = (e) => (e.type === "block" ? ["in"] : e.type === "sum" ? SIGNS.sum : e.type === "out" ? ["in"] : []);

/** Determinant of a square matrix of polynomials, by expansion with memoization over column sets. */
function polyDet(M) {
  const n = M.length;
  if (n === 0) return [1];
  const memo = new Map();
  function f(mask) {
    const row = popcount(mask);
    if (row === n) return [1];
    if (memo.has(mask)) return memo.get(mask);
    let acc = [0], sign = 1;
    for (let j = 0; j < n; j++) {
      if (mask & (1 << j)) continue;
      const a = M[row][j];
      if (a && !isZero(a)) {
        const sub = f(mask | (1 << j));
        if (!isZero(sub)) acc = pAdd(acc, pMul(sign > 0 ? a : pNeg(a), sub));
      }
      sign = -sign;
    }
    memo.set(mask, acc);
    return acc;
  }
  return f(0);
}
function popcount(x) { let c = 0; while (x) { x &= x - 1; c++; } return c; }

/**
 * Solve a diagram { elements, wires } for Y(s)/U(s).
 * Returns { tf, signals, eqs, output, warnings } or { error, warnings }.
 */
export function solveDiagram(diagram) {
  const { elements, wires } = diagram;
  const warnings = [];
  const byId = new Map(elements.map((e) => [e.id, e]));
  const src = (id, port) => wires.find((w) => w.to === id && w.port === port)?.from;
  const unknowns = elements.filter((e) => e.type === "block" || e.type === "sum");
  if (unknowns.length > 14) return { error: "This diagram is too big for the builder. Use at most 14 blocks and summers.", warnings };
  const names = new Map();
  unknowns.forEach((e, k) => names.set(e.id, LETTERS[k] ?? `X${k}`));
  const sigName = (id) => (byId.get(id)?.type === "in" ? "U" : names.get(id));

  const n = unknowns.length;
  const idx = new Map(unknowns.map((e, k) => [e.id, k]));
  const M = Array.from({ length: n }, () => Array.from({ length: n }, () => [0]));
  const rhs = Array.from({ length: n }, () => [0]);
  const eqs = [], eqsText = [];
  const parsed = new Map();

  for (const e of unknowns) {
    const r = idx.get(e.id), me = names.get(e.id);
    if (e.type === "block") {
      let g;
      try { g = parseTF(e.expr); } catch (err) { return { error: `Block ${e.name}: ${err.message}.`, warnings }; }
      parsed.set(e.id, g);
      const from = src(e.id, "in");
      M[r][r] = pAdd(M[r][r], g.den);
      if (from === undefined) warnings.push(`The input of block ${e.name} is not connected, so it is treated as zero.`);
      else if (byId.get(from).type === "in") rhs[r] = pAdd(rhs[r], g.num);
      else { const c = idx.get(from); M[r][c] = pAdd(M[r][c], pNeg(g.num)); }
      const x = from === undefined ? "0" : sigName(from);
      eqs.push([me, `${e.name}*${x}`]);
      eqsText.push(`${me} = ${e.name}·${x}`);
    } else {
      M[r][r] = pAdd(M[r][r], [1]);
      const terms = [];
      for (const p of SIGNS.sum) {
        const from = src(e.id, p);
        if (from === undefined) continue;
        const sgn = (e.signs?.[p] ?? "+") === "-" ? -1 : 1;
        if (byId.get(from).type === "in") rhs[r] = pAdd(rhs[r], [sgn]);
        else { const c = idx.get(from); M[r][c] = pAdd(M[r][c], [-sgn]); }
        terms.push([sgn, sigName(from)]);
      }
      if (!terms.length) warnings.push(`A summer has no inputs, so its output is zero.`);
      const rhsStr = terms.length ? terms.map(([sg, nm], k) => (k === 0 ? (sg < 0 ? "-" : "") : sg < 0 ? " - " : " + ") + nm).join("") : "0";
      eqs.push([me, rhsStr]);
      eqsText.push(`${me} = ${rhsStr.replace(/-/g, "−")}`);
    }
  }

  const outEl = elements.find((e) => e.type === "out");
  const ySrc = outEl ? src(outEl.id, "in") : undefined;
  if (ySrc === undefined) return { error: "Connect a wire into Y(s) to choose the output.", warnings, eqsText, signals: unknowns.map((e) => names.get(e.id)), eqs };
  const output = sigName(ySrc);
  const blocks = unknowns.filter((e) => e.type === "block").map((e) => ({ name: e.name, expr: e.expr }));
  const signals = unknowns.map((e) => names.get(e.id));

  // Elements that cannot reach Y do not matter; mention unused ones.
  if (byId.get(ySrc).type === "in") return { tf: R([1], [1]), signals, eqs, eqsText, output, blocks, warnings };

  const D = polyDet(M);
  if (isZero(D)) return { error: "This diagram has no unique solution. A loop whose total gain is exactly 1 at every s (for example, a loop with only constant blocks and summers) makes its equations singular.", warnings, eqsText, signals, eqs, output, blocks };
  const k = idx.get(ySrc);
  const Mk = M.map((row, i) => row.map((a, j) => (j === k ? rhs[i] : a)));
  const N = polyDet(Mk);
  let tf;
  try { tf = cancel(R(N, D)); } catch (err) { return { error: err.message, warnings }; }
  return { tf, signals, eqs, eqsText, output, blocks, warnings };
}

// ---------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------

const io = (ux, uy, yx, yy) => [{ id: "U", type: "in", x: ux, y: uy }, { id: "Y", type: "out", x: yx, y: yy }];

export const PRESETS = {
  "Single feedback loop": {
    elements: [...io(40, 105, 660, 105),
      { id: "s1", type: "sum", x: 150, y: 105, signs: { a: "+", c: "-" } },
      { id: "g1", type: "block", name: "G1", expr: "10/(s+2)", x: 330, y: 105 },
      { id: "h1", type: "block", name: "G2", expr: "1/(s+5)", x: 330, y: 205, flip: true }],
    wires: [{ from: "U", to: "s1", port: "a" }, { from: "s1", to: "g1", port: "in" }, { from: "g1", to: "Y", port: "in" },
      { from: "g1", to: "h1", port: "in" }, { from: "h1", to: "s1", port: "c" }],
  },
  "Series and parallel": {
    elements: [...io(40, 140, 680, 140),
      { id: "g1", type: "block", name: "G1", expr: "1/(s+1)", x: 170, y: 140 },
      { id: "g2", type: "block", name: "G2", expr: "2", x: 380, y: 70 },
      { id: "g3", type: "block", name: "G3", expr: "1/s", x: 380, y: 210 },
      { id: "s1", type: "sum", x: 560, y: 140, signs: { b: "+", c: "+" } }],
    wires: [{ from: "U", to: "g1", port: "in" }, { from: "g1", to: "g2", port: "in" }, { from: "g1", to: "g3", port: "in" },
      { from: "g2", to: "s1", port: "b" }, { from: "g3", to: "s1", port: "c" }, { from: "s1", to: "Y", port: "in" }],
  },
  "Spring-mass-damper": {
    elements: [...io(30, 140, 700, 140),
      { id: "s1", type: "sum", x: 110, y: 140, signs: { a: "+", b: "-", c: "-" } },
      { id: "m", type: "block", name: "G1", expr: "1/2", x: 230, y: 140 },
      { id: "i1", type: "block", name: "G2", expr: "1/s", x: 380, y: 140 },
      { id: "i2", type: "block", name: "G3", expr: "1/s", x: 540, y: 140 },
      { id: "b", type: "block", name: "G4", expr: "3", x: 380, y: 230, flip: true },
      { id: "k", type: "block", name: "G5", expr: "4", x: 380, y: 45, flip: true }],
    wires: [{ from: "U", to: "s1", port: "a" }, { from: "s1", to: "m", port: "in" }, { from: "m", to: "i1", port: "in" },
      { from: "i1", to: "i2", port: "in" }, { from: "i2", to: "Y", port: "in" },
      { from: "i1", to: "b", port: "in" }, { from: "b", to: "s1", port: "c" },
      { from: "i2", to: "k", port: "in" }, { from: "k", to: "s1", port: "b" }],
  },
  "Example 1: overlapping loops": {
    elements: [...io(30, 110, 710, 110),
      { id: "s1", type: "sum", x: 100, y: 110, signs: { a: "+", c: "-" } },
      { id: "g1", type: "block", name: "G1", expr: "1/(s+1)", x: 210, y: 110 },
      { id: "s2", type: "sum", x: 320, y: 110, signs: { a: "+", c: "-" } },
      { id: "g2", type: "block", name: "G2", expr: "2/(s+2)", x: 430, y: 110 },
      { id: "g3", type: "block", name: "G3", expr: "1/(s+3)", x: 590, y: 110 }],
    wires: [{ from: "U", to: "s1", port: "a" }, { from: "s1", to: "g1", port: "in" }, { from: "g1", to: "s2", port: "a" },
      { from: "s2", to: "g2", port: "in" }, { from: "g2", to: "g3", port: "in" }, { from: "g3", to: "Y", port: "in" },
      { from: "g2", to: "s1", port: "c" }, { from: "g3", to: "s2", port: "c" }],
  },
  "Example 2: a diagram with numbers": {
    elements: [...io(30, 100, 700, 100),
      { id: "s1", type: "sum", x: 120, y: 100, signs: { a: "+", c: "-" } },
      { id: "s2", type: "sum", x: 260, y: 100, signs: { a: "+", c: "-" } },
      { id: "g1", type: "block", name: "G1", expr: "1/s", x: 450, y: 100 },
      { id: "g2", type: "block", name: "G2", expr: "3", x: 450, y: 185, flip: true },
      { id: "g3", type: "block", name: "G3", expr: "s+1", x: 360, y: 265, flip: true }],
    wires: [{ from: "U", to: "s1", port: "a" }, { from: "s1", to: "s2", port: "a" }, { from: "s2", to: "g1", port: "in" },
      { from: "g1", to: "Y", port: "in" }, { from: "g1", to: "g2", port: "in" }, { from: "g2", to: "s2", port: "c" },
      { from: "s2", to: "g3", port: "in" }, { from: "g3", to: "s1", port: "c" }],
  },
  "Empty canvas": { elements: [...io(40, 150, 680, 150)], wires: [] },
};

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

const W = 740, H = 300, BH = 52, SR = 14;

function blockLabel(e) {
  try {
    const g = parseTF(e.expr);
    const den = trim(g.den);
    if (den.length === 1 && Math.abs(den[0] - 1) < 1e-12) return { n: polyText(g.num), d: null };
    return { n: polyText(g.num), d: polyText(g.den) };
  } catch { return { n: e.expr || "?", d: null, bad: true }; }
}
function blockWidth(e) {
  const l = blockLabel(e);
  const chars = Math.max(l.n.length, l.d ? l.d.length : 0);
  return Math.max(66, Math.min(220, chars * 9.4 + 28));
}

/** Port positions and outward directions for an element. */
function ports(e) {
  const f = e.flip ? -1 : 1;
  if (e.type === "in") return { out: { x: e.x + 12, y: e.y, d: [1, 0] } };
  if (e.type === "out") return { in: { x: e.x - 12, y: e.y, d: [-1, 0] } };
  if (e.type === "block") {
    const w = blockWidth(e) / 2;
    return { in: { x: e.x - f * w, y: e.y, d: [-f, 0] }, out: { x: e.x + f * w, y: e.y, d: [f, 0] } };
  }
  return {
    a: { x: e.x - f * SR, y: e.y, d: [-f, 0] },
    b: { x: e.x, y: e.y - SR, d: [0, -1] },
    c: { x: e.x, y: e.y + SR, d: [0, 1] },
    out: { x: e.x + f * SR, y: e.y, d: [f, 0] },
  };
}

/** Orthogonal route from an output port to an input port. */
function route(p, q) {
  const L = 14;
  const a = [p.x + L * p.d[0], p.y + L * p.d[1]], b = [q.x + L * q.d[0], q.y + L * q.d[1]];
  const pts = [[p.x, p.y], a];
  if (q.d[1] !== 0) {
    // into the top or bottom of a summer
    const outward = q.d[1];
    const ahead = (b[0] - a[0]) * p.d[0] >= 0;
    if (ahead && (a[1] - b[1]) * outward >= 0) pts.push([b[0], a[1]]);
    else if (ahead) pts.push([a[0], b[1]]);
    else {
      // the summer is behind the source: go around below (or above) both
      const yd = outward > 0 ? Math.max(a[1], b[1]) + 40 : Math.min(a[1], b[1]) - 40;
      pts.push([a[0], yd], [b[0], yd]);
    }
  } else if (p.d[0] === -q.d[0]) {
    // facing each other
    if ((b[0] - a[0]) * p.d[0] >= 0) { const mx = (a[0] + b[0]) / 2; pts.push([mx, a[1]], [mx, b[1]]); }
    else {
      const yd = Math.abs(a[1] - b[1]) > 30 ? (a[1] + b[1]) / 2 : Math.max(a[1], b[1]) + 46;
      pts.push([a[0], yd], [b[0], yd]);
    }
  } else {
    // both ports face the same way: go around the outside
    const xe = p.d[0] > 0 ? Math.max(a[0], b[0]) : Math.min(a[0], b[0]);
    pts.push([xe, a[1]], [xe, b[1]]);
  }
  pts.push(b, [q.x, q.y]);
  // Drop repeated points.
  return pts.filter((pt, i) => i === 0 || Math.hypot(pt[0] - pts[i - 1][0], pt[1] - pts[i - 1][1]) > 0.5);
}

// ---------------------------------------------------------------------------
// The builder widget
// ---------------------------------------------------------------------------

/**
 * Interactive block diagram builder. Returns a form-like element whose value is
 * { json, tf, error } and which dispatches "input" whenever the diagram changes.
 */
export function blockDiagramBuilder({ preset = "Single feedback loop" } = {}) {
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let state = clone(PRESETS[preset]);
  let selected = null;          // { kind: "el" | "wire", id | index }
  let drag = null;              // { kind: "move" | "wire", ... }

  const wrap = document.createElement("div");
  wrap.className = "bd-builder";
  wrap.style.cssText = `font:14px Roboto,"Helvetica Neue",Arial,sans-serif;color:${C.navy}`;

  // Toolbar ---------------------------------------------------------------
  const bar = document.createElement("div");
  bar.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px";
  const button = (label, title, fn) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label; b.title = title;
    b.style.cssText = `font:13px Roboto,"Helvetica Neue",Arial,sans-serif;padding:3px 10px;border:1px solid ${C.gray};border-radius:4px;background:${C.white};color:${C.navy};cursor:pointer`;
    b.addEventListener("click", fn);
    bar.appendChild(b);
    return b;
  };
  button("+ Block", "Add a block G(s)", () => addElement("block"));
  button("+ Summer", "Add a summing junction", () => addElement("sum"));
  const flipBtn = button("Flip", "Point the selected block or summer the other way (for feedback paths)", () => {
    const e = selEl(); if (e && (e.type === "block" || e.type === "sum")) { e.flip = !e.flip; changed(); }
  });
  const delBtn = button("Delete", "Delete the selected part or wire (or press Delete)", () => deleteSelected());
  const sel = document.createElement("select");
  sel.title = "Load an example diagram";
  sel.style.cssText = `font:13px Roboto,"Helvetica Neue",Arial,sans-serif;padding:3px 4px;border:1px solid ${C.gray};border-radius:4px;color:${C.navy};background:${C.white};margin-left:6px`;
  for (const name of Object.keys(PRESETS)) { const o = document.createElement("option"); o.textContent = name; sel.appendChild(o); }
  sel.value = preset;
  sel.addEventListener("change", () => { state = clone(PRESETS[sel.value]); selected = null; changed(); });
  const lab = document.createElement("label");
  lab.style.cssText = `display:inline-flex;align-items:center;margin-left:10px;font-size:13px;color:${C.gray}`;
  lab.append("Example diagram", sel);
  bar.appendChild(lab);
  wrap.appendChild(bar);

  // Canvas ------------------------------------------------------------------
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", class: "me-panel", tabindex: 0 });
  svg.style.cssText = `display:block;max-width:${W}px;border:1px solid ${C.gray_light};border-radius:6px;background:${C.white};touch-action:none;outline:none;user-select:none`;
  el("title", {}, svg).textContent = "Block diagram builder";
  const head = arrowMarker(svg, nextId("bdb"));
  const layer = el("g", {}, svg);
  wrap.appendChild(svg);

  // Editor line -------------------------------------------------------------
  const editor = document.createElement("div");
  editor.style.cssText = "min-height:34px;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 0 2px";
  wrap.appendChild(editor);

  const hint = document.createElement("div");
  hint.style.cssText = `font-size:12.5px;color:${C.gray};margin-bottom:6px`;
  hint.innerHTML = "Drag parts to move them. Drag from a part's output (the small dot on its arrow side) to an input to draw a wire. Click a summer's sign to switch it. Click a part or wire to select it.";
  wrap.appendChild(hint);

  const selEl = () => (selected?.kind === "el" ? state.elements.find((e) => e.id === selected.id) : null);

  function addElement(type) {
    const used = new Set(state.elements.filter((e) => e.type === "block").map((e) => e.name));
    let k = 1; while (used.has(`G${k}`)) k++;
    // Find a free spot near the middle.
    let x = 360, y = 160;
    for (let tries = 0; tries < 40 && state.elements.some((e) => Math.hypot(e.x - x, e.y - y) < 60); tries++) { x = 200 + ((tries * 97) % 360); y = 50 + ((tries * 61) % 230); }
    const id = `${type}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
    const e = type === "block" ? { id, type, name: `G${k}`, expr: "1/(s+1)", x, y } : { id, type, x, y, signs: { a: "+", b: "-", c: "-" } };
    state.elements.push(e);
    selected = { kind: "el", id };
    changed();
  }
  function deleteSelected() {
    if (!selected) return;
    if (selected.kind === "wire") state.wires.splice(selected.index, 1);
    else {
      const e = selEl();
      if (!e || e.type === "in" || e.type === "out") return;
      state.elements = state.elements.filter((x) => x.id !== e.id);
      state.wires = state.wires.filter((w) => w.from !== e.id && w.to !== e.id);
    }
    selected = null;
    changed();
  }
  svg.addEventListener("keydown", (ev) => {
    if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); deleteSelected(); }
  });

  // Pointer handling ------------------------------------------------------------
  const toSvg = (ev) => {
    // The screen matrix accounts for the padding of the blue panel in dark mode.
    const p = svg.createSVGPoint();
    p.x = ev.clientX; p.y = ev.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    return [q.x, q.y];
  };
  svg.addEventListener("pointerdown", (ev) => {
    svg.focus({ preventScroll: true });
    const t = ev.target.closest("[data-role]");
    const [x, y] = toSvg(ev);
    if (!t) { selected = null; draw(); renderEditor(); return; }
    const role = t.dataset.role, id = t.dataset.id;
    if (role === "out") {
      drag = { kind: "wire", from: id, x, y };
    } else if (role === "sign") {
      const e = state.elements.find((q) => q.id === id);
      e.signs = e.signs || {};
      e.signs[t.dataset.port] = e.signs[t.dataset.port] === "-" ? "+" : "-";
      changed();
      return;
    } else if (role === "wire") {
      selected = { kind: "wire", index: +t.dataset.index }; draw(); renderEditor(); return;
    } else if (role === "el") {
      const e = state.elements.find((q) => q.id === id);
      drag = { kind: "move", id, dx: e.x - x, dy: e.y - y, x0: x, y0: y, moved: false };
      selected = { kind: "el", id };
      renderEditor();
    } else return;
    svg.setPointerCapture(ev.pointerId);
    draw();
  });
  svg.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    const [x, y] = toSvg(ev);
    if (drag.kind === "move") {
      const e = state.elements.find((q) => q.id === drag.id);
      if (Math.hypot(x - drag.x0, y - drag.y0) > 3) drag.moved = true;
      e.x = Math.max(20, Math.min(W - 20, Math.round((x + drag.dx) / 5) * 5));
      e.y = Math.max(20, Math.min(H - 20, Math.round((y + drag.dy) / 5) * 5));
    } else { drag.x = x; drag.y = y; }
    draw();
  });
  svg.addEventListener("pointerup", (ev) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.kind === "wire") {
      const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.("[data-role='in']");
      if (hit && hit.dataset.id !== d.from) {
        const to = hit.dataset.id, port = hit.dataset.port;
        state.wires = state.wires.filter((w) => !(w.to === to && w.port === port));
        state.wires.push({ from: d.from, to, port });
        changed();
        return;
      }
      draw();
    } else if (d.moved) changed(false);
    else draw();
  });

  // Drawing -------------------------------------------------------------------
  function draw() {
    layer.replaceChildren();
    // light grid
    for (let gx = 20; gx < W; gx += 20) for (let gy = 20; gy < H; gy += 20) el("circle", { cx: gx, cy: gy, r: 0.8, fill: C.gray_light }, layer);
    const P = new Map(state.elements.map((e) => [e.id, ports(e)]));
    const res = lastResult;
    const sigOf = new Map();
    if (res?.signals) state.elements.filter((e) => e.type === "block" || e.type === "sum").forEach((e, k) => sigOf.set(e.id, res.signals[k]));

    // wires
    const fan = new Map();
    state.wires.forEach((w, i) => {
      const p = P.get(w.from)?.out, q = P.get(w.to)?.[w.port];
      if (!p || !q) return;
      const pts = route(p, q);
      const isSel = selected?.kind === "wire" && selected.index === i;
      const d = pts.map((pt, k) => `${k ? "L" : "M"}${pt[0]},${pt[1]}`).join("");
      el("path", { d, fill: "none", stroke: isSel ? C.blue : C.black, "stroke-width": isSel ? 2.6 : 1.75, "stroke-linejoin": "round", "marker-end": head }, layer);
      el("path", { d, fill: "none", stroke: "transparent", "stroke-width": 12, "data-role": "wire", "data-index": i, style: "cursor:pointer" }, layer);
      fan.set(w.from, [...(fan.get(w.from) || []), pts[1]]);
    });
    for (const [, pts] of fan) if (pts.length > 1) el("circle", { cx: pts[0][0], cy: pts[0][1], r: 3.5, fill: C.black }, layer);

    // elements
    for (const e of state.elements) {
      const isSel = selected?.kind === "el" && selected.id === e.id;
      const g = el("g", { "data-role": "el", "data-id": e.id, style: "cursor:move" }, layer);
      const ps = P.get(e.id);
      if (e.type === "in" || e.type === "out") {
        el("rect", { x: e.x - 30, y: e.y - 16, width: 60, height: 32, fill: "transparent" }, g);
        mathText(g, e.type === "in" ? e.x + 4 : e.x - 4, e.y + 1, e.type === "in" ? "U(s)" : "Y(s)", { anchor: e.type === "in" ? "end" : "start", size: 20, color: isSel ? C.blue : C.black });
      } else if (e.type === "block") {
        const w = blockWidth(e), l = blockLabel(e);
        el("rect", { x: e.x - w / 2, y: e.y - BH / 2, width: w, height: BH, fill: l.bad ? C.gold_pale : C.gold_light, stroke: isSel ? C.blue : C.black, "stroke-width": isSel ? 2.6 : 1.75 }, g);
        if (l.d) {
          mathText(g, e.x, e.y - 8, l.n, { anchor: "middle", size: 16 });
          el("line", { x1: e.x - w / 2 + 8, x2: e.x + w / 2 - 8, y1: e.y + 1, y2: e.y + 1, stroke: C.black, "stroke-width": 1 }, g);
          mathText(g, e.x, e.y + 17, l.d, { anchor: "middle", size: 16 });
        } else mathText(g, e.x, e.y + 1, l.n, { anchor: "middle", size: 19 });
        sansText(g, e.x, e.y - BH / 2 - 6, e.name, { anchor: "middle", size: 13, color: C.gray });
      } else {
        el("circle", { cx: e.x, cy: e.y, r: SR, fill: C.summer, stroke: isSel ? C.blue : C.black, "stroke-width": isSel ? 2.6 : 1.75 }, g);
        el("path", { d: `M${e.x - 10},${e.y - 10}L${e.x + 10},${e.y + 10}M${e.x - 10},${e.y + 10}L${e.x + 10},${e.y - 10}`, stroke: C.black, "stroke-width": 1 }, g);
        const connected = new Set(state.wires.filter((w) => w.to === e.id).map((w) => w.port));
        for (const p of SIGNS.sum) {
          const q = ps[p];
          const sx = p === "a" ? q.x + (e.flip ? 10 : -10) : q.x + 12, sy = p === "a" ? q.y - 10 : p === "b" ? q.y - 4 : q.y + 14;
          if (!connected.has(p)) continue;
          const sg = (e.signs?.[p] ?? "+") === "-" ? "−" : "+";
          const t = sansText(layer, sx, sy, sg, { anchor: "middle", size: 16, color: C.black, weight: 700 });
          if (t) { t.setAttribute("data-role", "sign"); t.setAttribute("data-id", e.id); t.setAttribute("data-port", p); t.style.cursor = "pointer"; }
          el("rect", { x: sx - 8, y: sy - 13, width: 16, height: 17, fill: "transparent", "data-role": "sign", "data-id": e.id, "data-port": p, style: "cursor:pointer" }, layer);
        }
      }
      // signal label on the output
      if (sigOf.has(e.id) && ps.out) {
        mathText(layer, ps.out.x + 9 * ps.out.d[0], ps.out.y - 8, sigOf.get(e.id), { anchor: ps.out.d[0] > 0 ? "start" : "end", size: 16, color: C.blue });
      }
      // ports: inputs as hollow targets, the output as a dot to drag from
      for (const [name, q] of Object.entries(ps)) {
        const cx = q.x + 5 * q.d[0], cy = q.y + 5 * q.d[1];
        const wiring = drag?.kind === "wire";
        if (name === "out") {
          el("circle", { cx, cy, r: 6.5, fill: wiring && drag.from === e.id ? C.blue : C.gold_dark, "fill-opacity": 0.9, stroke: C.white, "stroke-width": 1.5 }, layer);
          el("circle", { cx, cy, r: 13, fill: "transparent", "data-role": "out", "data-id": e.id, style: "cursor:crosshair" }, layer);
        } else {
          el("circle", { cx, cy, r: wiring ? 9 : 5.5, fill: wiring ? C.gold_pale : C.white, stroke: C.gold_dark, "stroke-width": 1.3 }, layer);
          el("circle", { cx, cy, r: wiring ? 16 : 11, fill: "transparent", "data-role": "in", "data-id": e.id, "data-port": name }, layer);
        }
      }
    }
    if (drag?.kind === "wire") {
      const p = P.get(drag.from).out;
      el("path", { d: `M${p.x},${p.y}L${drag.x},${drag.y}`, stroke: C.blue, "stroke-width": 1.75, "stroke-dasharray": "5 4", fill: "none", "marker-end": head }, layer);
    }
    flipBtn.disabled = !(selEl() && (selEl().type === "block" || selEl().type === "sum"));
    delBtn.disabled = !selected || (selEl() && (selEl().type === "in" || selEl().type === "out"));
  }

  function renderEditor() {
    editor.replaceChildren();
    const e = selEl();
    if (selected?.kind === "wire") { editor.textContent = "Wire selected. Press Delete or click Delete to remove it."; return; }
    if (!e) { editor.textContent = "Select a block to type its transfer function."; return; }
    if (e.type === "block") {
      const lab = document.createElement("label");
      lab.innerHTML = `Block <b>${e.name}</b>: <i>G</i>(<i>s</i>) =`;
      const inp = document.createElement("input");
      inp.type = "text"; inp.value = e.expr; inp.spellcheck = false;
      inp.style.cssText = `font:14px Menlo,Consolas,monospace;width:200px;padding:3px 6px;border:1px solid ${C.gray};border-radius:4px`;
      const msg = document.createElement("span");
      msg.style.cssText = `font-size:12.5px;color:${C.gray}`;
      const check = () => { try { parseTF(inp.value); msg.textContent = "for example 10/(s+2), s+1, 2/(s^2+2s+5)"; msg.style.color = C.gray; } catch (err) { msg.textContent = err.message; msg.style.color = C.orange; } };
      inp.addEventListener("input", () => { e.expr = inp.value; check(); changed(); });
      check();
      editor.append(lab, inp, msg);
    } else if (e.type === "sum") {
      editor.textContent = "Summer selected. Click a + or − next to an input to switch it. Use Flip to point it the other way.";
    } else editor.textContent = e.type === "in" ? "The input U(s). Drag from its dot to a part's input." : "The output Y(s). Wire any signal into it.";
  }

  let lastResult = null;
  function changed(rerenderEditor = true) {
    lastResult = solveDiagram(state);
    draw();
    if (rerenderEditor && !(document.activeElement && editor.contains(document.activeElement))) renderEditor();
    wrap.value = {
      json: JSON.stringify({ signals: lastResult.signals ?? [], eqs: lastResult.eqs ?? [], output: lastResult.output ?? null, blocks: lastResult.blocks ?? [] }),
      result: lastResult,
    };
    wrap.dispatchEvent(new Event("input", { bubbles: true }));
  }
  changed();
  return wrap;
}

// ---------------------------------------------------------------------------
// Result panel
// ---------------------------------------------------------------------------

const html = (s) => { const d = document.createElement("div"); d.innerHTML = s; return d; };

function polyHTML(p) {
  return polyText(p).replace(/s([²³⁴⁵⁶])/g, "<i>s</i>$1").replace(/s(?![<\w])/g, "<i>s</i>").replace(/s\^(\d+)/g, "<i>s</i><sup>$1</sup>");
}
function rootText([re, im]) {
  if (Math.abs(im) < 1e-9) return fmt(re);
  return `${fmt(re)} ${im < 0 ? "−" : "+"} ${fmt(Math.abs(im))}j`;
}

/** The transfer function, poles, stability, equations, and step response for a builder value. */
export function bdResult(value, { width = 700 } = {}) {
  const r = value.result;
  const out = document.createElement("div");
  out.className = "me-readout";
  out.style.maxWidth = `${width}px`;
  for (const w of r.warnings || []) out.appendChild(html(`<span style="color:${C.orange}">⚠ ${w}</span>`));
  if (r.error) {
    out.appendChild(html(`<span style="color:${C.orange}">✕ ${r.error}</span>`));
    if (r.eqsText?.length) out.appendChild(html(`<div style="margin-top:6px;color:${C.gray}">Signal equations: ${r.eqsText.join(", &nbsp;")}</div>`));
    return out;
  }
  const g = r.tf, den = trim(g.den), num = trim(g.num);
  const frac = den.length === 1 && Math.abs(den[0] - 1) < 1e-12
    ? polyHTML(num)
    : `<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.3"><span style="padding:0 4px">${polyHTML(num)}</span><span style="border-top:1.3px solid currentColor;padding:0 4px">${polyHTML(den)}</span></span>`;
  out.appendChild(html(`<div style="font-size:17px;margin:2px 0 6px"><i>Y</i>(<i>s</i>) / <i>U</i>(<i>s</i>) = ${frac}</div>`));
  const ps = roots(den), zs = roots(num);
  const improper = num.length > den.length;
  const stable = ps.every(([re]) => re < -1e-9);
  const marginal = !stable && ps.every(([re]) => re < 1e-9);
  out.appendChild(html(`poles: ${ps.length ? ps.map(rootText).join(", ") : "none"} &nbsp;·&nbsp; zeros: ${zs.length ? zs.map(rootText).join(", ") : "none"}`));
  out.appendChild(html(improper ? `<span style="color:${C.orange}">✕ improper (more zeros than poles), so it cannot be built and has no step response</span>`
    : stable ? `<span style="color:${C.correct}">✓ stable</span>, all poles in the left half-plane`
    : marginal ? `<span style="color:${C.orange}">marginally stable</span>, a pole on the imaginary axis`
    : `<span style="color:${C.orange}">✕ unstable</span>, a pole in the right half-plane`));
  out.appendChild(html(`<div style="margin-top:6px;color:${C.gray}">Signal equations: ${r.eqsText.join(", &nbsp;")}, &nbsp;<i>Y</i> = ${r.output}</div>`));
  if (!improper && den.length > 1) {
    const slowest = Math.min(...ps.map(([re]) => Math.abs(re)).filter((v) => v > 1e-6), 10);
    const tEnd = stable ? Math.min(40, Math.max(4, 8 / Math.max(slowest, 0.05))) : 6;
    const { t, y } = stepResponse(g, { tEnd, dt: tEnd / 1500 });
    const yMax = Math.max(...y.map(Math.abs));
    if (Number.isFinite(yMax)) {
      out.appendChild(timePlot({ series: [{ t, y, color: C.blue, name: "y(t)" }], width, height: 220, ylabel: "output y(t)", yDomain: null }));
    }
  }
  return out;
}
