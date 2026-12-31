// Chapter 6 (Electrical and Electromechanical Systems): circuit drawings,
// an exact circuit solver, and the circuit builder.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, LINE, el, mathText, sansText, arrowMarker, nextId, fitText, hatch, breakEdge, springPath, fmt, timePlot, planeAxes } from "./me3017.js";
import { tf, roots, polyText, stepResponse } from "./tf.js";

// ===========================================================================
// Part 1. Exact arithmetic: rationals with BigInt, and polynomials in s
// ===========================================================================

const babs = (a) => (a < 0n ? -a : a);
function bgcd(a, b) {
  a = babs(a); b = babs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

/** A rational number n/d with d > 0 and gcd(n, d) = 1. */
function Q(n, d = 1n) {
  n = BigInt(n); d = BigInt(d);
  if (d === 0n) throw new Error("division by zero");
  if (d < 0n) { n = -n; d = -d; }
  const g = bgcd(n, d) || 1n;
  return { n: n / g, d: d / g };
}
const Q0 = Q(0), Q1 = Q(1);
const qadd = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
const qsub = (a, b) => Q(a.n * b.d - b.n * a.d, a.d * b.d);
const qmul = (a, b) => Q(a.n * b.n, a.d * b.d);
const qdiv = (a, b) => Q(a.n * b.d, a.d * b.n);
const qneg = (a) => ({ n: -a.n, d: a.d });
const qz = (a) => a.n === 0n;

/** Convert a rational to a float without overflowing on huge numerators. */
function qnum(a) {
  const n = a.n, d = a.d;
  const ln = n.toString().length, ld = d.toString().length;
  if (ln < 300 && ld < 300) return Number(n) / Number(d);
  const shift = Math.max(ln, ld) - 280;
  const p = 10n ** BigInt(shift);
  return Number(n / p) / Number(d / p);
}

const PREFIX = { p: -12, n: -9, u: -6, "µ": -6, m: -3, k: 3, K: 3, M: 6, G: 9 };

/**
 * Parse a component value such as "10", "0.47", "4.7k", "100u", "2.2e-3".
 * Returns an exact rational, or null if the text is not a positive number.
 */
export function parseValue(text) {
  if (typeof text === "number") text = String(text);
  const m = String(text).trim().replace(/\s+/g, "").match(/^([0-9]*\.?[0-9]+)(?:[eE]([+-]?\d+))?([pnuµmkKMG])?$/);
  if (!m) return null;
  const [, mant, ex, pre] = m;
  const [ip, fp = ""] = mant.split(".");
  let num = BigInt((ip || "0") + fp), den = 10n ** BigInt(fp.length);
  const e = (ex ? parseInt(ex, 10) : 0) + (pre ? PREFIX[pre] : 0);
  if (e >= 0) num *= 10n ** BigInt(e); else den *= 10n ** BigInt(-e);
  if (num === 0n) return null;
  return Q(num, den);
}

// Polynomials: arrays of rationals in ASCENDING powers of s, so [a0, a1] is a0 + a1 s.
const ptrim = (p) => { let k = p.length; while (k > 0 && qz(p[k - 1])) k--; return p.slice(0, k); };
const pdeg = (p) => ptrim(p).length - 1;            // -1 for the zero polynomial
const pzero = (p) => pdeg(p) < 0;
function padd(a, b) {
  const n = Math.max(a.length, b.length), out = [];
  for (let i = 0; i < n; i++) out.push(qadd(a[i] || Q0, b[i] || Q0));
  return ptrim(out);
}
const pneg = (a) => a.map(qneg);
const psub = (a, b) => padd(a, pneg(b));
function pmul(a, b) {
  if (pzero(a) || pzero(b)) return [];
  const out = Array.from({ length: a.length + b.length - 1 }, () => Q0);
  for (let i = 0; i < a.length; i++) {
    if (qz(a[i])) continue;
    for (let j = 0; j < b.length; j++) out[i + j] = qadd(out[i + j], qmul(a[i], b[j]));
  }
  return ptrim(out);
}
const pscale = (a, q) => ptrim(a.map((c) => qmul(c, q)));

/** Polynomial division a = q b + r. */
function pdivmod(a, b) {
  a = ptrim(a); b = ptrim(b);
  if (pzero(b)) throw new Error("polynomial division by zero");
  let r = a.slice();
  const db = b.length - 1, lead = b[db];
  const q = Array.from({ length: Math.max(0, r.length - db) }, () => Q0);
  while (r.length - 1 >= db && !pzero(r)) {
    const k = r.length - 1 - db, c = qdiv(r[r.length - 1], lead);
    q[k] = c;
    for (let i = 0; i <= db; i++) r[i + k] = qsub(r[i + k], qmul(c, b[i]));
    r = ptrim(r);
  }
  return { q: ptrim(q), r };
}
function pdivExact(a, b) {
  const { q, r } = pdivmod(a, b);
  if (!pzero(r)) throw new Error("inexact polynomial division");
  return q;
}
const pmonic = (a) => { a = ptrim(a); return pzero(a) ? a : pscale(a, qdiv(Q1, a[a.length - 1])); };
function pgcd(a, b) {
  a = ptrim(a); b = ptrim(b);
  while (!pzero(b)) [a, b] = [b, pdivmod(a, b).r];
  return pmonic(a);
}

/** Determinant of a square matrix of polynomials, by fraction-free (Bareiss) elimination. */
function pdet(M) {
  const n = M.length;
  if (n === 0) return [Q1];
  const A = M.map((row) => row.map((p) => ptrim(p)));
  let sign = 1, prev = [Q1];
  for (let k = 0; k < n - 1; k++) {
    if (pzero(A[k][k])) {
      let i = k + 1;
      while (i < n && pzero(A[i][k])) i++;
      if (i === n) return [];
      [A[k], A[i]] = [A[i], A[k]];
      sign = -sign;
    }
    for (let i = k + 1; i < n; i++) {
      for (let j = k + 1; j < n; j++) {
        A[i][j] = pdivExact(psub(pmul(A[k][k], A[i][j]), pmul(A[i][k], A[k][j])), prev);
      }
      A[i][k] = [];
    }
    prev = A[k][k];
  }
  return sign < 0 ? pneg(A[n - 1][n - 1]) : A[n - 1][n - 1];
}

// ===========================================================================
// Part 2. Modified nodal analysis in the Laplace domain
// ===========================================================================

/**
 * Solve a linear circuit for the transfer function from its source to an output.
 *
 * netlist = {
 *   parts:  [{ type: "R"|"L"|"C"|"W"|"A", name, value, n1, n2 }],
 *           W is a wire (no value). A is a buffer amplifier: n1 is its input,
 *           which draws no current, and n2 its output, held at value * v(n1).
 *   source: { kind: "V"|"I", pos, neg },   neg is the ground node
 *   output: { kind: "V"|"I", part }        voltage across (n1 minus n2) or
 *                                          current through (n1 to n2) a part,
 *        or { kind: "N", node }            voltage of a node with respect to ground
 * }
 * Returns { ok, num, den, numQ, denQ, message, warnings, order }, where num and
 * den are float coefficients in DESCENDING powers of s (the tf.js convention).
 */
export function solveCircuit(netlist) {
  const warnings = [];
  const fail = (message) => ({ ok: false, message, warnings });
  const { parts = [], source, output } = netlist;
  if (!source) return fail("The circuit has no source.");

  // Merge the nodes that wires join into nets.
  const parent = new Map();
  const find = (x) => { if (!parent.has(x)) parent.set(x, x); let r = x; while (parent.get(r) !== r) r = parent.get(r); parent.set(x, r); return r; };
  const unite = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  for (const p of parts) if (p.type === "W") unite(p.n1, p.n2);
  const gnd = find(source.neg), top = find(source.pos);
  if (gnd === top) return fail(source.kind === "V"
    ? "A wire connects the two terminals of the voltage source, so it is shorted and its current would be infinite."
    : "A wire connects the two terminals of the current source, so all of its current flows through the wire and nothing reaches the circuit.");

  // Element values as exact rationals.
  const elems = [];
  for (const p of parts) {
    if (p.type === "W") continue;
    const q = parseValue(p.value);
    if (!q) return fail(`${p.name} needs a positive value (for example 2, 0.5, or 4.7k).`);
    const a = find(p.n1), b = find(p.n2);
    if (a === b && p.type !== "A") warnings.push(`${p.name} is shorted by a wire, so it carries no current.`);
    elems.push({ ...p, q, a, b });
  }

  // Keep only the nets connected to the source; other parts float.
  const adj = new Map();
  const link = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); if (!adj.has(b)) adj.set(b, new Set()); adj.get(a).add(b); adj.get(b).add(a); };
  link(top, gnd);
  for (const e of elems) {
    if (e.type === "A") link(e.b, gnd);          // the amplifier's output returns to ground
    else link(e.a, e.b);
  }
  // The amplifier's input senses a voltage without current, so it does not join nets,
  // but its input net must be solvable: it is part of the circuit only if it is reached.
  const reach = new Set([gnd]);
  const stack = [gnd];
  while (stack.length) { const x = stack.pop(); for (const y of adj.get(x) || []) if (!reach.has(y)) { reach.add(y); stack.push(y); } }
  const floating = elems.filter((e) => (e.type === "A" ? !reach.has(e.b) : !reach.has(e.a) || !reach.has(e.b)));
  if (floating.length) warnings.push(`${floating.map((e) => e.name).join(", ")} ${floating.length > 1 ? "are" : "is"} not connected to the source, so ${floating.length > 1 ? "they carry" : "it carries"} no current.`);
  const active = elems.filter((e) => !floating.includes(e));
  for (const e of active) if (e.type === "A" && !reach.has(e.a)) return fail(`The input of ${e.name} is not connected to the circuit, so its output is undefined.`);

  // Unknowns: node voltages (all nets but ground), then branch currents.
  const nets = [...reach].filter((x) => x !== gnd);
  const vIdx = new Map(nets.map((x, i) => [x, i]));
  let n = nets.length;
  const iIdx = new Map();                       // part name (or "$src") -> current unknown
  if (source.kind === "V") iIdx.set("$src", n++);
  for (const e of active) if (e.type === "L" || e.type === "A") iIdx.set(e.name, n++);

  const M = Array.from({ length: n }, () => Array.from({ length: n }, () => []));
  const rhs = Array.from({ length: n }, () => []);
  const add = (i, j, p) => { if (i == null || j == null) return; M[i][j] = padd(M[i][j], p); };
  const vi = (net) => (net === gnd ? null : vIdx.get(net));
  const stampY = (a, b, y) => {      // admittance y between nets a and b
    add(vi(a), vi(a), y); add(vi(b), vi(b), y); add(vi(a), vi(b), pneg(y)); add(vi(b), vi(a), pneg(y));
  };
  for (const e of active) {
    if (e.type === "R") stampY(e.a, e.b, [qdiv(Q1, e.q)]);
    else if (e.type === "C") stampY(e.a, e.b, [Q0, e.q]);
    else if (e.type === "L") {
      const k = iIdx.get(e.name);
      add(vi(e.a), k, [Q1]); add(vi(e.b), k, [Q(-1)]);
      add(k, vi(e.a), [Q1]); add(k, vi(e.b), [Q(-1)]); add(k, k, [Q0, qneg(e.q)]);
    } else if (e.type === "A") {
      const k = iIdx.get(e.name);
      add(vi(e.b), k, [Q1]);
      add(k, vi(e.b), [Q1]); add(k, vi(e.a), [qneg(e.q)]);
    }
  }
  if (source.kind === "V") {
    const k = iIdx.get("$src");
    add(vi(top), k, [Q1]);
    add(k, vi(top), [Q1]);
    rhs[k] = [Q1];
  } else {
    rhs[vi(top)] = [Q1];             // one unit of current enters the + terminal's net
  }

  const D = pdet(M);
  if (!active.length) return fail(elems.length ? "None of the parts connects to the source yet. Join them to the source's top terminal and to ground." : "Place some parts to build a circuit. Pick R, L, or C in the toolbar and click between two dots.");
  if (pzero(D) && source.kind === "I") return fail("The current source has no path for its current. Connect its top terminal back to ground through the circuit, or switch to a voltage source.");
  if (pzero(D)) return fail("The circuit equations have no unique solution. This happens when two sources (or an amplifier output) try to set the same voltage, or when an amplifier output is wired straight to ground.");

  // Output as a linear combination c . x of the unknowns.
  const c = Array.from({ length: n }, () => []);
  const addC = (i, p) => { if (i != null) c[i] = padd(c[i], p); };
  if (output && output.kind === "N" && output.node != null) {
    const net = find(output.node);
    if (net === gnd) return fail("The output node is the ground node, whose voltage is always zero. Pick another node.");
    if (!reach.has(net)) return fail("The output node is not connected to the source, so no signal reaches it.");
    addC(vi(net), [Q1]);
  }
  const outPart = output && output.kind !== "N" ? elems.find((e) => e.name === output.part) : null;
  if (!output || (output.kind === "N" ? output.node == null : !output.part)) return fail("Pick an output. Click a part and choose \"measure voltage\" or \"measure current\", or click a node to measure its voltage.");
  if (output.kind !== "N" && !outPart) return fail(`The output part ${output.part} is not in the circuit any more. Pick a new output.`);
  if (outPart && floating.includes(outPart)) return fail(`The output part ${outPart.name} is not connected to the source, so no signal reaches it.`);
  if (output.kind === "N") { /* set above */ }
  else if (output.kind === "V") {
    if (outPart.type === "A") { addC(vi(outPart.b), [Q1]); }
    else { addC(vi(outPart.a), [Q1]); addC(vi(outPart.b), [Q(-1)]); }
  } else {
    if (outPart.type === "R") { const g = qdiv(Q1, outPart.q); addC(vi(outPart.a), [g]); addC(vi(outPart.b), [qneg(g)]); }
    else if (outPart.type === "C") { addC(vi(outPart.a), [Q0, outPart.q]); addC(vi(outPart.b), [Q0, qneg(outPart.q)]); }
    else if (outPart.type === "L" || outPart.type === "A") addC(iIdx.get(outPart.name), [Q1]);
  }
  // c^T M^{-1} b = -det([[M, b], [c^T, 0]]) / det(M).
  const B = M.map((row, i) => [...row, rhs[i]]);
  B.push([...c, []]);
  let N = pneg(pdet(B));
  let Dn = D;
  if (pzero(N)) return fail("No signal reaches the output, so the transfer function is zero. Check that the output part connects to the source.");

  // Cancel common factors, then scale so the denominator's lowest nonzero coefficient is 1.
  const g = pgcd(N, Dn);
  if (pdeg(g) > 0) { N = pdivExact(N, g); Dn = pdivExact(Dn, g); }
  let low = 0; while (qz(Dn[low])) low++;
  const scale = qdiv(Q1, Dn[low]);
  N = pscale(N, scale); Dn = pscale(Dn, scale);
  const desc = (p) => p.map(qnum).reverse();
  return {
    ok: true, warnings, numQ: N, denQ: Dn, active: active.map((e) => e.name),
    num: desc(N), den: desc(Dn), order: pdeg(Dn),
    proper: pdeg(N) <= pdeg(Dn),
  };
}

/** HTML for an exact rational: integers stay exact, others use 4 significant digits or powers of ten. */
export function qText(q) {
  const v = qnum(q), a = Math.abs(v);
  if (q.d === 1n && a < 1e6) return q.n.toString();
  if (a >= 1e-3 && a < 1e6) return fmt(v, 4);
  const e = Math.floor(Math.log10(a)), m = v / 10 ** e;
  const mt = Math.abs(Math.abs(m) - 1) < 1e-9 ? (m < 0 ? "−" : "") : `${fmt(m, 3)}×`;
  return `${mt}10<sup>${e < 0 ? "−" : ""}${Math.abs(e)}</sup>`;
}

/** HTML for a polynomial with exact coefficients, highest power first. */
export function polyHTML(p, v = "s") {
  p = ptrim(p);
  const terms = [];
  for (let k = p.length - 1; k >= 0; k--) {
    const c = p[k];
    if (qz(c)) continue;
    const neg = c.n < 0n, mag = neg ? qneg(c) : c;
    const one = mag.n === mag.d;
    const coef = k > 0 && one ? "" : qText(mag);
    const pow = k === 0 ? "" : k === 1 ? `<i>${v}</i>` : `<i>${v}</i><sup>${k}</sup>`;
    terms.push({ neg, text: `${coef}${pow}` });
  }
  if (!terms.length) return "0";
  return terms.map((t, i) => (i === 0 ? (t.neg ? "−" : "") + t.text : (t.neg ? " − " : " + ") + t.text)).join("");
}

/** Netlist in a form students can paste into the MATLAB function circuit_tf.m. */
export function netlistMATLAB(netlist) {
  const lines = netlist.parts.map((p) => `    "${p.type}", "${p.name}", "${p.type === "W" ? "0" : p.value}", "${p.n1}", "${p.n2}";`);
  return [
    "parts = [",
    ...lines,
    "];",
    `src = ["${netlist.source.kind}", "${netlist.source.pos}", "${netlist.source.neg}"];`,
    `out = ["${netlist.output ? netlist.output.kind : "V"}", "${netlist.output ? (netlist.output.kind === "N" ? netlist.output.node : netlist.output.part) : ""}"];`,
    "G = circuit_tf(parts, src, out)",
  ].join("\n");
}

// ===========================================================================
// Part 3. Symbolic transfer functions in the part names
// ===========================================================================
// Multivariate polynomials over Q: a Map from an exponent-vector key to { e, c }.
// Variable 0 is s, the others are part values (R1, C1, ...). Resistors and
// inductors get their own current unknowns (a sparse tableau), so every matrix
// entry is a polynomial in the part values and Bareiss elimination stays exact.

const mpKey = (e) => e.join(",");
function mpTerm(nv, c, pows = {}) {
  const e = new Array(nv).fill(0);
  for (const [i, k] of Object.entries(pows)) e[+i] += k;
  const m = new Map();
  if (!qz(c)) m.set(mpKey(e), { e, c });
  return m;
}
function mpAdd(a, b) {
  const out = new Map(a);
  for (const [k, t] of b) {
    const u = out.get(k);
    if (!u) out.set(k, t);
    else { const c = qadd(u.c, t.c); if (qz(c)) out.delete(k); else out.set(k, { e: u.e, c }); }
  }
  return out;
}
const mpNeg = (a) => new Map([...a].map(([k, t]) => [k, { e: t.e, c: qneg(t.c) }]));
const mpSub = (a, b) => mpAdd(a, mpNeg(b));
function mpMul(a, b) {
  let out = new Map();
  for (const [, x] of a) for (const [, y] of b) {
    const e = x.e.map((v, i) => v + y.e[i]), k = mpKey(e), c = qmul(x.c, y.c);
    const u = out.get(k);
    if (!u) out.set(k, { e, c });
    else { const s = qadd(u.c, c); if (qz(s)) out.delete(k); else out.set(k, { e, c: s }); }
  }
  return out;
}
const lexCmp = (x, y) => { for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
function mpLead(a) { let best = null; for (const [, t] of a) if (!best || lexCmp(t.e, best.e) > 0) best = t; return best; }
function mpDivExact(a, b) {
  const lb = mpLead(b);
  let r = a, q = new Map();
  let guard = 0;
  while (r.size) {
    if (++guard > 200000) throw new Error("symbolic division too large");
    const lr = mpLead(r);
    const e = lr.e.map((v, i) => v - lb.e[i]);
    if (e.some((v) => v < 0)) throw new Error("inexact symbolic division");
    const t = new Map([[mpKey(e), { e, c: qdiv(lr.c, lb.c) }]]);
    q = mpAdd(q, t);
    r = mpSub(r, mpMul(t, b));
  }
  return q;
}
function mpDet(M, budget = 4000) {
  const n = M.length;
  if (n === 0) return null;
  const A = M.map((row) => row.slice());
  let sign = 1, prev = null;
  for (let k = 0; k < n - 1; k++) {
    if (!A[k][k].size) {
      let i = k + 1;
      while (i < n && !A[i][k].size) i++;
      if (i === n) return new Map();
      [A[k], A[i]] = [A[i], A[k]];
      sign = -sign;
    }
    for (let i = k + 1; i < n; i++) {
      for (let j = k + 1; j < n; j++) {
        let x = mpSub(mpMul(A[k][k], A[i][j]), mpMul(A[i][k], A[k][j]));
        if (prev) x = mpDivExact(x, prev);
        if (x.size > budget) throw new Error("symbolic form too large");
        A[i][j] = x;
      }
      A[i][k] = new Map();
    }
    prev = A[k][k];
  }
  return sign < 0 ? mpNeg(A[n - 1][n - 1]) : A[n - 1][n - 1];
}
/** Substitute numbers for every variable but s: returns an ascending polynomial in s. */
function mpEvalS(a, vals) {
  let p = [];
  for (const [, t] of a) {
    let c = t.c;
    for (let i = 1; i < t.e.length; i++) for (let k = 0; k < t.e[i]; k++) c = qmul(c, vals[i]);
    const mono = Array.from({ length: t.e[0] + 1 }, (_, j) => (j === t.e[0] ? c : Q0));
    p = padd(p, mono);
  }
  return p;
}

const TYPE_ORDER = { R: 0, L: 1, C: 2, A: 3 };
/** HTML for a part name: R1 -> R<sub>1</sub>, Ra -> R<sub>a</sub>. */
export function nameHTML(name) {
  const m = String(name).match(/^([A-Za-z])(.*)$/);
  if (!m) return name;
  return m[2] ? `<i>${m[1]}</i><sub>${m[2]}</sub>` : `<i>${m[1]}</i>`;
}

/**
 * Symbolic transfer function of a netlist, in the part names. Returns
 * { ok, numHTML, denHTML, note } or { ok: false, reason }. The numeric result
 * from solveCircuit is passed in so the symbolic form can be checked against it.
 */
export function symbolicTF(netlist, numeric) {
  try {
    if (!numeric?.ok) return { ok: false, reason: "no numeric result" };
    const { parts = [], source, output } = netlist;
    const parent = new Map();
    const find = (x) => { if (!parent.has(x)) parent.set(x, x); let r = x; while (parent.get(r) !== r) r = parent.get(r); parent.set(x, r); return r; };
    for (const p of parts) if (p.type === "W") { const a = find(p.n1), b = find(p.n2); if (a !== b) parent.set(a, b); }
    const gnd = find(source.neg), top = find(source.pos);
    const elems = parts.filter((p) => p.type !== "W").map((p) => ({ ...p, a: find(p.n1), b: find(p.n2), q: parseValue(p.value) }));
    // Same reachability rule as solveCircuit.
    const adj = new Map();
    const link = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { if (!adj.has(x)) adj.set(x, new Set()); adj.get(x).add(y); } };
    link(top, gnd);
    for (const e of elems) (e.type === "A" ? link(e.b, gnd) : link(e.a, e.b));
    const reach = new Set([gnd]), stack = [gnd];
    while (stack.length) { const x = stack.pop(); for (const y of adj.get(x) || []) if (!reach.has(y)) { reach.add(y); stack.push(y); } }
    const active = elems.filter((e) => (e.type === "A" ? reach.has(e.b) : reach.has(e.a) && reach.has(e.b)));

    const names = active.map((e) => e.name);
    const nv = 1 + names.length;
    const varOf = new Map(names.map((nm, i) => [nm, i + 1]));
    const vals = [Q1, ...active.map((e) => e.q)];
    const nets = [...reach].filter((x) => x !== gnd);
    const vIdx = new Map(nets.map((x, i) => [x, i]));
    let n = nets.length;
    const iIdx = new Map();
    if (source.kind === "V") iIdx.set("$src", n++);
    for (const e of active) if (e.type !== "C") iIdx.set(e.name, n++);
    if (n > 22) return { ok: false, reason: "too many unknowns" };
    const Z = () => new Map();
    const M = Array.from({ length: n }, () => Array.from({ length: n }, Z));
    const rhs = Array.from({ length: n }, Z);
    const vi = (net) => (net === gnd ? null : vIdx.get(net));
    const add = (i, j, p) => { if (i == null || j == null) return; M[i][j] = mpAdd(M[i][j], p); };
    const one = mpTerm(nv, Q1), mone = mpTerm(nv, Q(-1));
    for (const e of active) {
      const x = varOf.get(e.name);
      if (e.type === "C") {
        const y = mpTerm(nv, Q1, { 0: 1, [x]: 1 });
        add(vi(e.a), vi(e.a), y); add(vi(e.b), vi(e.b), y); add(vi(e.a), vi(e.b), mpNeg(y)); add(vi(e.b), vi(e.a), mpNeg(y));
      } else if (e.type === "R" || e.type === "L") {
        const k = iIdx.get(e.name);
        add(vi(e.a), k, one); add(vi(e.b), k, mone);
        add(k, vi(e.a), one); add(k, vi(e.b), mone);
        add(k, k, mpTerm(nv, Q(-1), e.type === "R" ? { [x]: 1 } : { 0: 1, [x]: 1 }));
      } else if (e.type === "A") {
        const k = iIdx.get(e.name);
        add(vi(e.b), k, one);
        add(k, vi(e.b), one); add(k, vi(e.a), mpTerm(nv, Q(-1), { [x]: 1 }));
      }
    }
    if (source.kind === "V") { const k = iIdx.get("$src"); add(vi(top), k, one); add(k, vi(top), one); rhs[k] = one; }
    else rhs[vi(top)] = one;

    const c = Array.from({ length: n }, Z);
    const addC = (i, p) => { if (i != null) c[i] = mpAdd(c[i], p); };
    if (output.kind === "N") addC(vi(find(output.node)), one);
    else {
      const op = active.find((e) => e.name === output.part);
      if (!op) return { ok: false, reason: "no output" };
      if (output.kind === "V") { if (op.type === "A") addC(vi(op.b), one); else { addC(vi(op.a), one); addC(vi(op.b), mone); } }
      else if (op.type === "C") { const y = mpTerm(nv, Q1, { 0: 1, [varOf.get(op.name)]: 1 }); addC(vi(op.a), y); addC(vi(op.b), mpNeg(y)); }
      else addC(iIdx.get(op.name), one);
    }
    let D = mpDet(M);
    const B = M.map((row, i) => [...row, rhs[i]]);
    B.push([...c, Z()]);
    let N = mpNeg(mpDet(B));
    if (!D.size || !N.size) return { ok: false, reason: "zero" };

    // Remove the common monomial and integer content.
    const all = [...N.values(), ...D.values()];
    const minE = new Array(nv).fill(Infinity);
    for (const t of all) t.e.forEach((v, i) => { minE[i] = Math.min(minE[i], v); });
    let g = 0n;
    for (const t of all) g = bgcd(g, t.c.n);
    const strip = (P) => new Map([...P.values()].map((t) => { const e = t.e.map((v, i) => v - minE[i]); return [mpKey(e), { e, c: Q(t.c.n / g, t.c.d) }]; }));
    N = strip(N); D = strip(D);
    // Sign and scale: the lowest power of s in the denominator leads with a positive term,
    // and a constant lowest coefficient becomes 1.
    const lowS = Math.min(...[...D.values()].map((t) => t.e[0]));
    const lowTerms = [...D.values()].filter((t) => t.e[0] === lowS);
    let scale = Q1;
    if (lowTerms.length === 1 && lowTerms[0].e.every((v, i) => i === 0 || v === 0)) scale = qdiv(Q1, lowTerms[0].c);
    else if (mpLead(new Map(lowTerms.map((t) => [mpKey(t.e), t]))).c.n < 0n) scale = Q(-1);
    const sc = (P) => new Map([...P].map(([k, t]) => [k, { e: t.e, c: qmul(t.c, scale) }]));
    N = sc(N); D = sc(D);

    // Check against the numeric result: N_sym D_num = N_num D_sym.
    const Ns = mpEvalS(N, vals), Ds = mpEvalS(D, vals);
    if (!pzero(psub(pmul(Ns, numeric.denQ), pmul(numeric.numQ, Ds)))) return { ok: false, reason: "mismatch" };
    // Does a pole and zero cancel for every choice of values, or only for these?
    const sDeg = Math.max(...[...D.values()].map((t) => t.e[0]));
    let note = "";
    if (sDeg > numeric.order) {
      const probe = [Q1, ...names.map((_, i) => Q(PRIMES[i % PRIMES.length], 7 + i))];
      const gg = pgcd(mpEvalS(N, probe), mpEvalS(D, probe));
      if (pdeg(gg) > 0) return { ok: false, reason: "structural cancellation" };
      note = "With these values a pole and a zero cancel, so the numeric form has lower order than the symbolic one.";
    }
    const order = (i) => { const nm = names[i - 1]; const p = active[i - 1]; return [TYPE_ORDER[p.type], nm]; };
    const varOrder = names.map((_, i) => i + 1).sort((a, b) => { const x = order(a), y = order(b); return x[0] - y[0] || (x[1] < y[1] ? -1 : 1); });
    return { ok: true, numHTML: mpHTML(N, names, varOrder), denHTML: mpHTML(D, names, varOrder), note, num: N, den: D };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}
const PRIMES = [2, 3, 5, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];

function monoHTML(t, names, varOrder, withCoef) {
  let s = "";
  const mag = t.c.n < 0n ? qneg(t.c) : t.c;
  const vars = varOrder.filter((i) => t.e[i] > 0);
  if (withCoef && !(mag.n === mag.d && (vars.length || t.e[0]))) s += qText(mag);
  for (const i of vars) s += nameHTML(names[i - 1]) + (t.e[i] > 1 ? `<sup>${t.e[i]}</sup>` : "");
  return s;
}
/** HTML for a symbolic polynomial, grouped by powers of s. */
function mpHTML(P, names, varOrder) {
  const groups = new Map();
  for (const t of P.values()) { if (!groups.has(t.e[0])) groups.set(t.e[0], []); groups.get(t.e[0]).push(t); }
  const ks = [...groups.keys()].sort((a, b) => b - a);
  const deg = (t) => t.e.slice(1).reduce((a, b) => a + b, 0);
  const out = [];
  for (const k of ks) {
    const ts = groups.get(k).sort((x, y) => deg(y) - deg(x) || lexCmp(varOrder.map((i) => y.e[i]), varOrder.map((i) => x.e[i])));
    const allNeg = ts.every((t) => t.c.n < 0n);
    const pow = k === 0 ? "" : k === 1 ? "<i>s</i>" : `<i>s</i><sup>${k}</sup>`;
    let body;
    if (ts.length === 1) {
      const t = { e: ts[0].e.map((v, i) => (i === 0 ? 0 : v)), c: ts[0].c };
      body = monoHTML(t, names, varOrder, true);
      if (body === "" ) body = pow ? "" : "1";
      if (body === "1" && pow) body = "";
    } else {
      const inner = ts.map((t, i) => {
        const neg = allNeg ? false : t.c.n < 0n;
        const tt = { e: t.e.map((v, j) => (j === 0 ? 0 : v)), c: t.c };
        let m = monoHTML(tt, names, varOrder, true) || "1";
        return (i === 0 ? (neg ? "−" : "") : neg ? " − " : " + ") + m;
      }).join("");
      body = pow ? `(${inner})` : inner;
    }
    out.push({ neg: allNeg, text: body + pow });
  }
  return out.map((t, i) => (i === 0 ? (t.neg ? "−" : "") + t.text : (t.neg ? " − " : " + ") + t.text)).join("");
}

// ===========================================================================
// Part 4. Circuit drawing kit (pixel coordinates)
// ===========================================================================

const INK = C.black;
const SW = LINE.schematic;
const MATH = '"Latin Modern Math", "STIX Two Math", "Cambria Math", "Times New Roman", serif';

/**
 * Math label with subscripts: "R_1", "V_{out}", "v_R", "C_2". Letters in the base
 * are italic. A one-letter subscript is italic (a variable, as in v_R), and a
 * braced subscript is upright (a label, as in V_{out} or i_{a}, like \lbl).
 */
export function label(parent, x, y, text, { size = 17, anchor = "middle", color = INK, baseline = "middle" } = {}) {
  const t = el("text", { x, y, "text-anchor": anchor, "dominant-baseline": baseline, "font-family": MATH, "font-size": size, fill: color }, parent);
  let i = 0, shifted = false;
  const span = (s, { italic = false, sub = false } = {}) => {
    const sp = el("tspan", { "font-style": italic ? "italic" : "normal" }, t);
    if (sub && !shifted) { sp.setAttribute("dy", "0.42em"); sp.setAttribute("font-size", "72%"); shifted = true; }
    else if (sub) sp.setAttribute("font-size", "72%");
    else if (shifted) { sp.setAttribute("dy", "-0.3em"); shifted = false; }
    sp.textContent = s;
  };
  while (i < text.length) {
    const ch = text[i];
    if (ch === "_") {
      let s;
      let italic = false;
      if (text[i + 1] === "{") { const j = text.indexOf("}", i); s = text.slice(i + 2, j); i = j + 1; }
      else { s = text[i + 1]; i += 2; italic = /[A-Za-z]/.test(s); }
      span(s, { sub: true, italic });
      continue;
    }
    let j = i;
    const isL = (c) => /[A-Za-zα-ωΑ-Ω]/.test(c);
    const kind = isL(ch);
    while (j < text.length && text[j] !== "_" && isL(text[j]) === kind) j++;
    span(text.slice(i, j), { italic: kind });
    i = j;
  }
  fitText(t, size, parent);
  return t;
}

/** A group drawn in a local frame from (0,0) to (len,0), placed between two points. */
function along(parent, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1), ang = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const g = el("g", { transform: `translate(${x1},${y1}) rotate(${ang})` }, parent);
  return { g, len };
}
const BODY = 46;

/** Two-terminal parts between (x1, y1) and (x2, y2). type is R, L, C, W, or A. */
export function drawPart(parent, type, x1, y1, x2, y2, { color = INK, width = SW, opacity = 1, gain = "K" } = {}) {
  const { g, len } = along(parent, x1, y1, x2, y2);
  g.setAttribute("stroke", color); g.setAttribute("fill", "none"); g.setAttribute("stroke-width", width);
  g.setAttribute("stroke-linejoin", "round"); g.setAttribute("stroke-linecap", "round");
  if (opacity !== 1) g.setAttribute("opacity", opacity);
  const a = (len - BODY) / 2, b = (len + BODY) / 2;
  if (type === "W") el("line", { x1: 0, y1: 0, x2: len, y2: 0 }, g);
  else if (type === "R") {
    el("path", { d: springPath(0, 0, len, 0, { coils: 3, amp: 7, lead: a }) }, g);
  } else if (type === "C") {
    const gap = 5;
    el("path", { d: `M0,0H${len / 2 - gap}M${len / 2 + gap},0H${len}` }, g);
    el("path", { d: `M${len / 2 - gap},-13V13M${len / 2 + gap},-13V13`, "stroke-width": width + 0.6 }, g);
  } else if (type === "L") {
    const r = BODY / 8;
    let d = `M0,0H${a}`;
    for (let k = 0; k < 4; k++) d += `a${r},${r} 0 0 1 ${2 * r},0`;
    d += `H${len}`;
    el("path", { d }, g);
  } else if (type === "Z") {
    el("path", { d: `M0,0H${a}M${b},0H${len}` }, g);
    el("rect", { x: a, y: -11, width: BODY, height: 22, fill: C.gold_light }, g);
  } else if (type === "A") {
    const h = 22;
    el("path", { d: `M0,0H${len / 2 - h}M${len / 2 + h},0H${len}` }, g);
    el("path", { d: `M${len / 2 - h},${-h}L${len / 2 + h},0L${len / 2 - h},${h}Z`, fill: C.white }, g);
    el("path", { d: `M${len / 2 - h / 2},${h * 0.76}v12m-8,0h16m-11,4h6` , "stroke-width": 1.4 }, g);
    const t = mathText(g, len / 2 - h / 3, 1, gain, { size: 15, color, anchor: "middle" });
    t.setAttribute("stroke", "none");
  }
  return g;
}

/** Voltage source (circle with + and −), current source (circle with arrow), or battery. */
export function drawSource(parent, kind, x, yTop, yBot, { color = INK, r = 17 } = {}) {
  const g = el("g", { stroke: color, fill: "none", "stroke-width": SW }, parent);
  const ym = (yTop + yBot) / 2;
  if (kind === "battery") {
    el("path", { d: `M${x},${yTop}V${ym - 4}M${x},${ym + 4}V${yBot}` }, g);
    el("path", { d: `M${x - 16},${ym - 4}H${x + 16}`, "stroke-width": SW }, g);
    el("path", { d: `M${x - 8},${ym + 4}H${x + 8}`, "stroke-width": SW + 2 }, g);
    return g;
  }
  el("path", { d: `M${x},${yTop}V${ym - r}M${x},${ym + r}V${yBot}` }, g);
  el("circle", { cx: x, cy: ym, r, fill: C.white }, g);
  if (kind === "V") {
    el("path", { d: `M${x - 4},${ym - 8}h8M${x},${ym - 12}v8M${x - 4},${ym + 8}h8`, "stroke-width": 1.6 }, g);
  } else {
    el("path", { d: `M${x},${ym + 10}V${ym - 8}`, "stroke-width": 1.6 }, g);
    el("path", { d: `M${x - 5},${ym - 4}L${x},${ym - 11}L${x + 5},${ym - 4}`, "stroke-width": 1.6 }, g);
  }
  return g;
}
export function drawGround(parent, x, y, { color = INK } = {}) {
  const g = el("g", { stroke: color, "stroke-width": SW, "stroke-linecap": "round" }, parent);
  el("path", { d: `M${x},${y}v10M${x - 12},${y + 10}h24M${x - 7},${y + 15}h14M${x - 2.5},${y + 20}h5` }, g);
  return g;
}
export const terminal = (parent, x, y, color = INK) => el("circle", { cx: x, cy: y, r: 4.5, fill: C.white, stroke: color, "stroke-width": 1.6 }, parent);
export const junction = (parent, x, y, color = INK) => el("circle", { cx: x, cy: y, r: 3.6, fill: color }, parent);
export function drawSwitch(parent, x1, y1, x2, y2, { closed = false, color = INK } = {}) {
  const { g, len } = along(parent, x1, y1, x2, y2);
  g.setAttribute("stroke", color); g.setAttribute("stroke-width", SW); g.setAttribute("fill", "none");
  const a = len / 2 - 16, b = len / 2 + 16;
  el("path", { d: `M0,0H${a - 3}M${b + 3},0H${len}` }, g);
  el("circle", { cx: a, cy: 0, r: 3, fill: C.white }, g);
  el("circle", { cx: b, cy: 0, r: 3, fill: C.white }, g);
  el("path", { d: closed ? `M${a + 2},-1L${b - 2},-1` : `M${a + 2},-2L${b - 1},-16` }, g);
  return g;
}
/** Curved voltage arrow (from − at the bottom to + at the top), as on the slides. */
export function voltArrow(parent, x, yTop, yBot, text, { side = "left", color = INK } = {}) {
  const head = arrowMarker(parent.ownerSVGElement || parent, nextId("va"), color);
  const bow = side === "left" ? -12 : 12;
  const ym = (yTop + yBot) / 2;
  el("path", { d: `M${x},${yBot}Q${x + bow * 1.6},${ym} ${x},${yTop}`, fill: "none", stroke: color, "stroke-width": 1.4, "marker-end": head }, parent);
  label(parent, x + bow * 1.6 + (side === "left" ? -6 : 6), ym, text, { anchor: side === "left" ? "end" : "start", color });
}
/** Short straight current arrow with a label. */
export function currentArrow(parent, x1, y1, x2, y2, text, { color = INK, dx = 0, dy = -12, anchor = "middle" } = {}) {
  const head = arrowMarker(parent.ownerSVGElement || parent, nextId("ca"), color);
  el("line", { x1, y1, x2, y2, stroke: color, "stroke-width": 1.5, "marker-end": head }, parent);
  if (text) label(parent, (x1 + x2) / 2 + dx, (y1 + y2) / 2 + dy, text, { size: 15, color, anchor });
}
/** Circular loop-current arrow. */
export function loopArrow(parent, cx, cy, text, { r = 13, color = INK } = {}) {
  const head = arrowMarker(parent.ownerSVGElement || parent, nextId("la"), color);
  el("path", { d: `M${cx - r * 0.7},${cy + r * 0.7}A${r},${r} 0 1 1 ${cx + r * 0.7},${cy + r * 0.7}`, fill: "none", stroke: color, "stroke-width": 1.4, "marker-end": head }, parent);
  if (text) label(parent, cx, cy + 1, text, { size: 13, color });
}
/** SVG canvas in the book style. */
export function svgCanvas(width, height, title) {
  const svg = el("svg", { viewBox: `0 0 ${width} ${height}`, width: "100%", role: "img", class: "me-panel" });
  svg.style.cssText = `display:block;max-width:${width}px;margin-left:auto;margin-right:auto`;
  el("title", {}, svg).textContent = title;
  return svg;
}

/**
 * Draw a schematic from a list of items in pixel coordinates.
 * Items: ["R"|"L"|"C"|"W"|"A", x1, y1, x2, y2, label?, labelSide?]
 *        ["V"|"I"|"bat", x, yTop, yBot, label?]   ["gnd", x, y]   ["term", x, y]   ["dot", x, y]
 *        ["sw", x1, y1, x2, y2, closed]   ["varrow", x, yTop, yBot, text, side]
 *        ["iarrow", x1, y1, x2, y2, text, dx, dy]   ["loop", cx, cy, text]   ["text", x, y, text, anchor, size]
 */
export function schematic(items, { width = 560, height = 220, title = "Circuit" } = {}) {
  const svg = svgCanvas(width, height, title);
  const g = el("g", {}, svg);
  const top = el("g", {}, svg);
  for (const it of items) {
    const [k] = it;
    if ("RLCWAZ".includes(k) && k.length === 1) {
      const [, x1, y1, x2, y2, lab, side] = it;
      drawPart(g, k, x1, y1, x2, y2, { gain: k === "A" ? (lab || "K") : "K" });
      if (lab && k !== "A") {
        const hz = Math.abs(y2 - y1) < Math.abs(x2 - x1);
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const sd = side || (hz ? "above" : "right");
        const off = k === "C" ? 22 : k === "L" ? 20 : k === "Z" ? 24 : 19;
        if (sd === "above") label(top, mx, my - off, lab);
        else if (sd === "below") label(top, mx, my + off + 2, lab);
        else if (sd === "right") label(top, mx + off - 4, my, lab, { anchor: "start" });
        else label(top, mx - off + 4, my, lab, { anchor: "end" });
      }
    } else if (k === "V" || k === "I" || k === "bat") {
      const [, x, y1, y2, lab] = it;
      drawSource(g, k === "bat" ? "battery" : k, x, y1, y2);
      if (lab) label(top, x - 24, (y1 + y2) / 2, lab, { anchor: "end" });
    } else if (k === "gnd") drawGround(g, it[1], it[2]);
    else if (k === "term") terminal(top, it[1], it[2]);
    else if (k === "dot") junction(top, it[1], it[2]);
    else if (k === "sw") drawSwitch(g, it[1], it[2], it[3], it[4], { closed: it[5] });
    else if (k === "varrow") voltArrow(top, it[1], it[2], it[3], it[4], { side: it[5] || "left" });
    else if (k === "iarrow") currentArrow(top, it[1], it[2], it[3], it[4], it[5], { dx: it[6] ?? 0, dy: it[7] ?? -12 });
    else if (k === "loop") loopArrow(top, it[1], it[2], it[3]);
    else if (k === "text") label(top, it[1], it[2], it[3], { anchor: it[4] || "middle", size: it[5] || 17 });
    else if (k === "sans") sansText(top, it[1], it[2], it[3], { anchor: it[4] || "middle", size: it[5] || 13, color: C.navy });
  }
  return svg;
}

// ===========================================================================
// Part 5. The circuit builder
// ===========================================================================

const GRID = { cols: 6, rows: 3, x0: 78, dx: 112, y0: 48, dy: 96 };
const gx = (c) => GRID.x0 + GRID.dx * c;
const gy = (r) => GRID.y0 + GRID.dy * r;
const nodeKey = (r, c) => `${r},${c}`;
const parseNode = (k) => k.split(",").map(Number);
const SRC_TOP = "0,0", SRC_GND = "2,0";
const UNITS = { R: "Ω", L: "H", C: "F", A: "" };
const DEFAULTS = { R: "1", L: "1", C: "1", A: "1" };
const TYPE_NAMES = { R: "resistor", L: "inductor", C: "capacitor", W: "wire", A: "isolating amplifier" };

/** Display text for a part value: "4.7k" with unit Ω becomes "4.7 kΩ", "100u" with F becomes "100 µF". */
function valueText(v, unit) {
  const m = String(v || "").trim().match(/^(.*?)([pnuµmkKMG])?$/);
  if (!v || !m) return "?";
  const pre = m[2] === "u" ? "µ" : m[2] === "K" ? "k" : m[2] || "";
  return `${m[1]} ${pre}${unit}`.trim();
}

/** Is the edge between two nodes a legal place for a part? Returns [a, b] in order, or null. */
function edgeOf(k1, k2) {
  const [r1, c1] = parseNode(k1), [r2, c2] = parseNode(k2);
  let a, b;
  if (r1 === r2 && Math.abs(c1 - c2) === 1) { a = c1 < c2 ? k1 : k2; b = c1 < c2 ? k2 : k1; }
  else if (c1 === c2 && Math.abs(r1 - r2) === 1) { a = r1 < r2 ? k1 : k2; b = r1 < r2 ? k2 : k1; }
  else return null;
  if (a === "1,0" || b === "1,0") return null;               // inside the source
  return [a, b];
}
function allEdges() {
  const out = [];
  for (let r = 0; r < GRID.rows; r++) for (let c = 0; c < GRID.cols; c++) {
    if (c + 1 < GRID.cols) { const e = edgeOf(nodeKey(r, c), nodeKey(r, c + 1)); if (e) out.push(e); }
    if (r + 1 < GRID.rows) { const e = edgeOf(nodeKey(r, c), nodeKey(r + 1, c)); if (e) out.push(e); }
  }
  return out;
}

// Presets: parts as "type name value a b", nodes as "row,col".
const P = (spec) => spec.trim().split(/\n/).map((l) => {
  const [type, name, value, a, b] = l.trim().split(/\s+/);
  return type === "W" ? { type, name: "", value: "", a: name, b: value } : { type, name, value, a, b };
});
const BOTTOM = (n) => Array.from({ length: n }, (_, c) => `W ${2},${c} 2,${c + 1}`).join("\n");
export const CIRCUIT_PRESETS = {
  "RC low-pass filter": { source: "V", parts: P(`R R 10k 0,0 0,1\nC C 100u 0,1 1,1\nW 1,1 2,1\n${BOTTOM(1)}`), output: { kind: "V", part: "C" } },
  "RC high-pass filter": { source: "V", parts: P(`C C 100u 0,0 0,1\nR R 10k 0,1 1,1\nW 1,1 2,1\n${BOTTOM(1)}`), output: { kind: "V", part: "R" } },
  "RL circuit (current)": { source: "V", parts: P(`R R 10 0,0 0,1\nL L 5 0,1 1,1\nW 1,1 2,1\n${BOTTOM(1)}`), output: { kind: "I", part: "L" } },
  "Series RLC": { source: "V", parts: P(`R R 4 0,0 0,1\nL L 1 0,1 0,2\nC C 0.25 0,2 1,2\nW 1,2 2,2\n${BOTTOM(2)}`), output: { kind: "V", part: "C" } },
  "Parallel RLC (current source)": { source: "I", parts: P(`W 0,0 0,1\nW 0,1 0,2\nW 0,2 0,3\nR R 2 0,1 1,1\nL L 1 0,2 1,2\nC C 0.25 0,3 1,3\nW 1,1 2,1\nW 1,2 2,2\nW 1,3 2,3\n${BOTTOM(3)}`), output: { kind: "V", part: "C" } },
  "Two-stage RC ladder": { source: "V", parts: P(`R R1 10k 0,0 0,1\nC C1 100u 0,1 1,1\nW 1,1 2,1\nR R2 10k 0,1 0,2\nC C2 100u 0,2 1,2\nW 1,2 2,2\n${BOTTOM(2)}`), output: { kind: "V", part: "C2" } },
  "Ladder with isolating amplifier": { source: "V", parts: P(`R R1 10k 0,0 0,1\nC C1 100u 0,1 1,1\nW 1,1 2,1\nA K 1 0,1 0,2\nR R2 10k 0,2 0,3\nC C2 100u 0,3 1,3\nW 1,3 2,3\n${BOTTOM(3)}`), output: { kind: "V", part: "C2" } },
  "Two-loop circuit": { source: "V", parts: P(`W 0,0 0,1\nC C1 0.1 0,1 1,1\nW 1,1 2,1\nR R 10 0,1 0,2\nC C2 0.1 0,2 1,2\nW 1,2 2,2\nL L 1 2,0 2,1\nW 2,1 2,2`), output: { kind: "V", part: "C2" } },
  "Filter with two resistors": { source: "V", parts: P(`R R1 10k 0,0 0,1\nC C 100u 0,1 1,1\nR R2 10k 1,1 2,1\n${BOTTOM(1)}\nW 0,1 0,2`), output: { kind: "N", node: "0,2" } },
  "Two-mass analog circuit": { source: "V", parts: P(`W 0,0 0,1\nW 0,1 0,2\nC C1 1 0,1 1,1\nW 1,1 2,1\nC C2 1 0,2 1,2\nW 1,2 2,2\nL L1 1 2,0 2,1\nL L2 1 2,1 2,2`), output: { kind: "V", part: "C2" } },
  "Empty grid": { source: "V", parts: [], output: null },
};

/** Netlist (with node names like n01) from the builder state. */
function toNetlist(state) {
  const nn = (k) => `n${k.replace(",", "")}`;
  return {
    parts: state.parts.map((p) => ({ type: p.type, name: p.type === "W" ? "" : p.name, value: p.value, n1: nn(p.a), n2: nn(p.b) })),
    source: { kind: state.source, pos: nn(SRC_TOP), neg: nn(SRC_GND) },
    output: !state.output ? null : state.output.kind === "N" ? { kind: "N", node: nn(state.output.node) } : { ...state.output },
  };
}

const btnCSS = (on) => `font:13px Roboto,"Helvetica Neue",Arial,sans-serif;padding:3px 10px;border:1px solid ${on ? C.navy : C.gray};border-radius:4px;background:${on ? C.navy : C.white};color:${on ? C.white : C.navy};cursor:pointer`;

/**
 * Interactive circuit builder. Returns an element whose value is
 * { netlist, result, symbolic, json } and which dispatches "input" on every change.
 */
export function circuitBuilder({ preset = "RC low-pass filter" } = {}) {
  const W = gx(GRID.cols - 1) + 62, H = gy(GRID.rows - 1) + 46;
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let state;
  let tool = "select", selected = null, pending = null, hover = null;
  let uid = 0;
  const load = (name) => {
    const p = clone(CIRCUIT_PRESETS[name]);
    state = { source: p.source, parts: p.parts.map((q) => ({ ...q, id: ++uid })), output: p.output };
    selected = null; pending = null;
  };
  load(preset);

  const wrap = document.createElement("div");
  wrap.className = "circuit-builder";
  wrap.style.cssText = `font:14px Roboto,"Helvetica Neue",Arial,sans-serif;color:${C.navy}`;

  // Toolbar -------------------------------------------------------------------
  const bar = document.createElement("div");
  bar.style.cssText = "display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-bottom:6px";
  const bar2 = document.createElement("div");
  bar2.style.cssText = `display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;margin-bottom:8px;font-size:13px;color:${C.gray}`;
  const selCSS = `font:13px Roboto,"Helvetica Neue",Arial,sans-serif;padding:3px 4px;border:1px solid ${C.gray};border-radius:4px;color:${C.navy};background:${C.white};margin-left:6px`;
  const labeled = (text, sel) => { const l = document.createElement("label"); l.style.cssText = "display:inline-flex;align-items:center"; l.append(text, sel); return l; };
  const tools = [["select", "Select", "Click a part to edit its value or measure it"], ["W", "Wire", "Place a wire"], ["R", "R", "Place a resistor"], ["L", "L", "Place an inductor"], ["C", "C", "Place a capacitor"], ["A", "Amp", "Place an isolating amplifier (left to right)"], ["erase", "Erase", "Click parts to remove them"]];
  const toolBtns = {};
  for (const [key, text, title] of tools) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = text; b.title = title;
    b.addEventListener("click", () => { tool = key; pending = null; refreshToolbar(); draw(); renderEditor(); });
    toolBtns[key] = b; bar.appendChild(b);
  }
  const srcSel = document.createElement("select");
  srcSel.title = "Input source";
  srcSel.style.cssText = selCSS;
  for (const [v, t] of [["V", "Voltage source"], ["I", "Current source"]]) { const o = document.createElement("option"); o.value = v; o.textContent = t; srcSel.appendChild(o); }
  srcSel.addEventListener("change", () => { state.source = srcSel.value; changed(); });
  bar2.appendChild(labeled("Input", srcSel));
  const presetSel = document.createElement("select");
  presetSel.title = "Load an example circuit";
  presetSel.style.cssText = selCSS;
  for (const name of Object.keys(CIRCUIT_PRESETS)) { const o = document.createElement("option"); o.textContent = name; presetSel.appendChild(o); }
  presetSel.value = preset;
  presetSel.addEventListener("change", () => { load(presetSel.value); changed(); });
  bar2.appendChild(labeled("Example circuit", presetSel));
  wrap.append(bar, bar2);
  function refreshToolbar() {
    for (const [k, b] of Object.entries(toolBtns)) b.style.cssText = btnCSS(k === tool);
    srcSel.value = state.source;
  }

  // Canvas --------------------------------------------------------------------
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "img", class: "me-panel", tabindex: 0 });
  svg.style.cssText = `display:block;max-width:${W}px;border:1px solid ${C.gray_light};border-radius:6px;background:${C.white};outline:none;user-select:none;touch-action:manipulation`;
  el("title", {}, svg).textContent = "Circuit builder";
  const layer = el("g", {}, svg);
  wrap.appendChild(svg);

  const editor = document.createElement("div");
  editor.style.cssText = "min-height:36px;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:6px 0 2px";
  wrap.appendChild(editor);
  const hint = document.createElement("div");
  hint.style.cssText = `font-size:12.5px;color:${C.gray};margin-bottom:6px`;
  wrap.appendChild(hint);

  const partOn = (a, b) => state.parts.find((p) => p.a === a && p.b === b);
  const selPart = () => (selected?.kind === "part" ? state.parts.find((p) => p.id === selected.id) : null);
  function nextName(type) {
    const base = type === "A" ? "K" : type;
    const used = new Set(state.parts.map((p) => p.name));
    if (!used.has(base) && !state.parts.some((p) => p.type === type)) return `${base}1`;
    let k = 1; while (used.has(`${base}${k}`)) k++;
    return `${base}${k}`;
  }
  function place(a, b) {
    const old = partOn(a, b);
    if (tool === "A" && parseNode(a)[0] !== parseNode(b)[0]) { flash("Amplifiers go on horizontal edges. The input is on the left and the output on the right."); return; }
    if (old && old.type === tool) { selected = { kind: "part", id: old.id }; renderEditor(); draw(); return; }
    if (old) state.parts = state.parts.filter((p) => p !== old);
    const p = { id: ++uid, type: tool, name: tool === "W" ? "" : nextName(tool), value: tool === "W" ? "" : DEFAULTS[tool], a, b };
    state.parts.push(p);
    if (old && state.output?.part === old.name) state.output = null;
    selected = tool === "W" ? null : { kind: "part", id: p.id };
    changed();
  }
  function remove(p) {
    state.parts = state.parts.filter((q) => q !== p);
    if (state.output && state.output.kind !== "N" && state.output.part === p.name) state.output = null;
    if (selected?.id === p.id) selected = null;
    changed();
  }
  let flashMsg = "";
  function flash(msg) { flashMsg = msg; renderEditor(); flashMsg = ""; }

  svg.addEventListener("keydown", (ev) => {
    if ((ev.key === "Delete" || ev.key === "Backspace") && selPart()) { ev.preventDefault(); remove(selPart()); }
    if (ev.key === "Escape") { selected = null; pending = null; draw(); renderEditor(); }
  });
  svg.addEventListener("pointerleave", () => { hover = null; draw(); });
  svg.addEventListener("pointermove", (ev) => {
    const t = ev.target.closest?.("[data-edge],[data-node],[data-src]");
    const h = t ? (t.dataset.edge || t.dataset.node || "src") : null;
    if (h !== hover) { hover = h; draw(); }
  });
  svg.addEventListener("click", (ev) => {
    svg.focus({ preventScroll: true });
    const t = ev.target.closest?.("[data-edge],[data-node],[data-src]");
    if (!t) { selected = null; pending = null; draw(); renderEditor(); return; }
    if (t.dataset.src) { selected = { kind: "source" }; pending = null; draw(); renderEditor(); return; }
    if (t.dataset.edge) {
      const [a, b] = t.dataset.edge.split("|");
      const p = partOn(a, b);
      if (tool === "select") { selected = p ? { kind: "part", id: p.id } : null; draw(); renderEditor(); }
      else if (tool === "erase") { if (p) remove(p); }
      else place(a, b);
      pending = null;
      return;
    }
    const k = t.dataset.node;
    if (tool === "select" || tool === "erase") { selected = { kind: "node", node: k }; pending = null; draw(); renderEditor(); return; }
    if (pending && pending !== k) {
      const e = edgeOf(pending, k);
      if (e) { pending = null; place(e[0], e[1]); return; }
    }
    pending = pending === k ? null : k;
    draw(); renderEditor();
  });

  // Drawing ---------------------------------------------------------------------
  function partColor(p) {
    if (selected?.kind === "part" && selected.id === p.id) return C.blue;
    if (tool === "erase" && hover === `${p.a}|${p.b}`) return C.orange;
    return INK;
  }
  function draw() {
    layer.replaceChildren();
    const edges = allEdges();
    const degree = new Map();
    const bump = (k) => degree.set(k, (degree.get(k) || 0) + 1);
    bump(SRC_TOP); bump(SRC_GND);
    for (const p of state.parts) { bump(p.a); bump(p.b); }
    // Ghost or hover highlight on the edge under the pointer.
    if (hover && hover.includes("|")) {
      const [a, b] = hover.split("|"), [r1, c1] = parseNode(a), [r2, c2] = parseNode(b);
      const p = partOn(a, b);
      if (["W", "R", "L", "C", "A"].includes(tool) && !(tool === "A" && r1 !== r2)) {
        el("line", { x1: gx(c1), y1: gy(r1), x2: gx(c2), y2: gy(r2), stroke: C.gold_pale, "stroke-width": 16, "stroke-linecap": "round" }, layer);
        if (!p) drawPart(layer, tool, gx(c1), gy(r1), gx(c2), gy(r2), { color: C.gold_dark, opacity: 0.8 });
      } else if (p && tool === "select") {
        el("line", { x1: gx(c1), y1: gy(r1), x2: gx(c2), y2: gy(r2), stroke: C.gold_pale, "stroke-width": 16, "stroke-linecap": "round" }, layer);
      }
    }
    // Source and ground.
    const sx = gx(0);
    drawSource(layer, state.source, sx, gy(0), gy(2), { color: selected?.kind === "source" ? C.blue : INK, r: 19 });
    label(layer, sx - 26, gy(1), state.source === "V" ? "V_{in}" : "I_{in}", { anchor: "end", color: selected?.kind === "source" ? C.blue : INK });
    drawGround(layer, sx, gy(2) + 4);
    el("circle", { cx: sx, cy: gy(1), r: 24, fill: "transparent", "data-src": 1, style: "cursor:pointer" }, layer);
    // Parts.
    for (const p of state.parts) {
      const [r1, c1] = parseNode(p.a), [r2, c2] = parseNode(p.b);
      const x1 = gx(c1), y1 = gy(r1), x2 = gx(c2), y2 = gy(r2);
      const col = partColor(p);
      drawPart(layer, p.type, x1, y1, x2, y2, { color: col, gain: p.name || "K" });
      if (p.type !== "W") {
        const hz = r1 === r2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const bad = !parseValue(p.value);
        const valText = valueText(p.value, UNITS[p.type]);
        if (p.type === "A") {
          label(layer, mx, my - 32, p.name, { size: 15, color: col });
          sansText(layer, mx + 26, my + 18, `gain ${p.value || "?"}`, { size: 11.5, anchor: "start", color: bad ? C.orange : C.gray });
        } else if (hz) {
          label(layer, mx, my - 22, p.name, { size: 16, color: col });
          sansText(layer, mx, my + 25, valText, { size: 11.5, anchor: "middle", color: bad ? C.orange : C.gray });
        } else {
          label(layer, mx + 19, my - 8, p.name, { size: 16, anchor: "start", color: col });
          sansText(layer, mx + 19, my + 11, valText, { size: 11.5, anchor: "start", color: bad ? C.orange : C.gray });
        }
      }
    }
    // Output marker.
    const o = state.output;
    if (o) {
      const ink = C.blue;
      const head = arrowMarker(svg, "cb-out", ink);
      if (o.kind === "N" || (o.kind === "V" && state.parts.find((p) => p.name === o.part)?.type === "A")) {
        const k = o.kind === "N" ? o.node : state.parts.find((p) => p.name === o.part).b;
        const [r, c] = parseNode(k);
        el("circle", { cx: gx(c), cy: gy(r), r: 8, fill: "none", stroke: ink, "stroke-width": 2 }, layer);
        el("path", { d: `M${gx(c) + 6},${gy(r) - 6}l14,-14`, stroke: ink, "stroke-width": 1.5 }, layer);
        label(layer, gx(c) + 22, gy(r) - 24, "V_{out}", { anchor: "start", color: ink, size: 15 });
      } else {
        const p = state.parts.find((q) => q.name === o.part);
        if (p) {
          const [r1, c1] = parseNode(p.a), [r2, c2] = parseNode(p.b);
          const x1 = gx(c1), y1 = gy(r1), x2 = gx(c2), y2 = gy(r2), hz = r1 === r2;
          if (o.kind === "V") {
            const off = 26;
            if (hz) {
              sansText(layer, x1 + 20, y1 - off + 4, "+", { size: 17, anchor: "middle", color: ink, weight: 700 });
              sansText(layer, x2 - 20, y2 - off + 4, "−", { size: 17, anchor: "middle", color: ink, weight: 700 });
              label(layer, (x1 + x2) / 2, y1 - 44, "V_{out}", { size: 15, color: ink });
            } else {
              sansText(layer, x1 - 14, y1 + 22, "+", { size: 17, anchor: "middle", color: ink, weight: 700 });
              sansText(layer, x2 - 14, y2 - 20, "−", { size: 17, anchor: "middle", color: ink, weight: 700 });
              label(layer, x1 - 22, (y1 + y2) / 2, "V_{out}", { size: 15, anchor: "end", color: ink });
            }
          } else {
            if (hz) {
              el("line", { x1: x1 + 18, y1: y1 + 12, x2: x1 + 34, y2: y1 + 12, stroke: ink, "stroke-width": 1.8, "marker-end": head }, layer);
              label(layer, x1 + 26, y1 + 26, "I_{out}", { size: 14, color: ink });
            } else {
              el("line", { x1: x1 - 12, y1: y1 + 14, x2: x1 - 12, y2: y1 + 32, stroke: ink, "stroke-width": 1.8, "marker-end": head }, layer);
              label(layer, x1 - 18, y1 + 24, "I_{out}", { size: 14, anchor: "end", color: ink });
            }
          }
        }
      }
    }
    // Nodes: grid dots, junction dots, and click targets.
    for (let r = 0; r < GRID.rows; r++) for (let c = 0; c < GRID.cols; c++) {
      const k = nodeKey(r, c);
      if (k === "1,0") continue;
      const d = degree.get(k) || 0, x = gx(c), y = gy(r);
      const isSel = selected?.kind === "node" && selected.node === k;
      if (pending === k) el("circle", { cx: x, cy: y, r: 9, fill: C.gold_pale, stroke: C.gold_dark, "stroke-width": 1.5 }, layer);
      if (isSel) el("circle", { cx: x, cy: y, r: 9, fill: "none", stroke: C.blue, "stroke-width": 2 }, layer);
      if (d >= 3) junction(layer, x, y);
      else if (d === 0) el("circle", { cx: x, cy: y, r: hover === k ? 4.5 : 2.6, fill: hover === k ? C.gold_dark : C.gray }, layer);
      else if (hover === k) el("circle", { cx: x, cy: y, r: 4.5, fill: C.gold_dark }, layer);
    }
    // Hit targets last so they sit on top: edges first, nodes above them.
    for (const [a, b] of edges) {
      const [r1, c1] = parseNode(a), [r2, c2] = parseNode(b);
      const hz = r1 === r2;
      const pad = 14;
      const x = hz ? gx(c1) + pad : gx(c1) - 16, y = hz ? gy(r1) - 16 : gy(r1) + pad;
      el("rect", { x, y, width: hz ? GRID.dx - 2 * pad : 32, height: hz ? 32 : GRID.dy - 2 * pad, fill: "transparent", "data-edge": `${a}|${b}`, style: "cursor:pointer" }, layer);
    }
    for (let r = 0; r < GRID.rows; r++) for (let c = 0; c < GRID.cols; c++) {
      const k = nodeKey(r, c);
      if (k === "1,0") continue;
      el("circle", { cx: gx(c), cy: gy(r), r: 11, fill: "transparent", "data-node": k, style: "cursor:pointer" }, layer);
    }
  }

  // Inspector -------------------------------------------------------------------
  const mkBtn = (text, on, fn, title = "") => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = text; b.title = title; b.style.cssText = btnCSS(on);
    b.addEventListener("click", fn);
    return b;
  };
  function renderEditor() {
    editor.replaceChildren();
    hint.innerHTML = tool === "select"
      ? "Choose a part (R, L, C, Wire, or Amp), then click the space between two neighboring dots to place it. You can also click one dot and then a neighbor. With Select, click a part to change its value or to measure it."
      : tool === "erase" ? "Click a part or wire to remove it."
      : `Click the space between two neighboring dots to place a ${TYPE_NAMES[tool]}. Clicking an existing part replaces it.${tool === "A" ? " The amplifier senses the voltage at its left node (drawing no current) and drives its right node to gain × that voltage." : ""}`;
    if (flashMsg) { const s = document.createElement("span"); s.style.color = C.orange; s.textContent = flashMsg; editor.appendChild(s); return; }
    const p = selPart();
    if (selected?.kind === "source") {
      const s = document.createElement("span");
      s.innerHTML = state.source === "V" ? "Input: an ideal voltage source <i>V</i><sub>in</sub>, + at the top, − at the ground below." : "Input: an ideal current source <i>I</i><sub>in</sub>, pushing current up out of its top terminal.";
      editor.append(s, mkBtn(state.source === "V" ? "Switch to a current source" : "Switch to a voltage source", false, () => { state.source = state.source === "V" ? "I" : "V"; changed(); }));
      return;
    }
    if (selected?.kind === "node") {
      const k = selected.node;
      const isOut = state.output?.kind === "N" && state.output.node === k;
      const s = document.createElement("span");
      s.textContent = k === SRC_GND ? "This is the ground node (0 V)." : "Node voltage, measured from ground.";
      editor.appendChild(s);
      if (k !== SRC_GND) editor.appendChild(mkBtn(isOut ? "Measuring this node" : "Measure this node's voltage", isOut, () => { state.output = { kind: "N", node: k }; changed(); }));
      return;
    }
    if (!p) {
      const s = document.createElement("span");
      s.textContent = pending ? "Now click a neighboring dot to place the part." : "Nothing selected.";
      s.style.color = C.gray;
      editor.appendChild(s);
      return;
    }
    if (p.type === "W") {
      const s = document.createElement("span"); s.textContent = "Wire.";
      editor.append(s, mkBtn("Delete", false, () => remove(p)));
      return;
    }
    const lab = document.createElement("label");
    lab.innerHTML = `${nameHTML(p.name)} ${p.type === "A" ? "gain" : ""} =`;
    const inp = document.createElement("input");
    inp.type = "text"; inp.value = p.value; inp.spellcheck = false;
    inp.setAttribute("aria-label", `${p.name} value`);
    inp.style.cssText = `font:14px Menlo,Consolas,monospace;width:90px;padding:3px 6px;border:1px solid ${C.gray};border-radius:4px`;
    const unit = document.createElement("span"); unit.textContent = UNITS[p.type];
    const msg = document.createElement("span");
    msg.style.cssText = `font-size:12.5px;color:${C.gray}`;
    const check = () => {
      const ok = parseValue(inp.value);
      msg.textContent = ok ? (p.type === "A" ? "" : "prefixes: m (milli), u (micro), k (kilo), M (mega)") : "Type a positive number, such as 2, 0.5, 4.7k, or 100u.";
      msg.style.color = ok ? C.gray : C.orange;
    };
    inp.addEventListener("input", () => { p.value = inp.value; check(); changed(false); });
    check();
    editor.append(lab, inp, unit);
    const o = state.output;
    const isV = o && o.kind === "V" && o.part === p.name, isI = o && o.kind === "I" && o.part === p.name;
    editor.appendChild(mkBtn(isV ? "Measuring voltage" : p.type === "A" ? "Measure output voltage" : "Measure voltage", isV, () => { state.output = { kind: "V", part: p.name }; changed(); }, "Make the voltage across this part the output"));
    if (p.type !== "A") editor.appendChild(mkBtn(isI ? "Measuring current" : "Measure current", isI, () => { state.output = { kind: "I", part: p.name }; changed(); }, "Make the current through this part the output"));
    editor.appendChild(mkBtn("Delete", false, () => remove(p)));
    editor.appendChild(msg);
  }

  function changed(rerender = true) {
    const netlist = toNetlist(state);
    const result = solveCircuit(netlist);
    const symbolic = result.ok ? symbolicTF(netlist, result) : null;
    refreshToolbar();
    draw();
    if (rerender) renderEditor();
    const outName = !state.output ? null : state.output.kind === "N" ? "V_out" : `${state.output.kind}_${state.output.part}`;
    wrap.value = { netlist, result, symbolic, outName, source: state.source, json: JSON.stringify(netlist) };
    wrap.dispatchEvent(new Event("input", { bubbles: true }));
  }
  changed();
  return wrap;
}

// ---------------------------------------------------------------------------
// Result panel
// ---------------------------------------------------------------------------

const htmlDiv = (s) => { const d = document.createElement("div"); d.innerHTML = s; return d; };
const fracHTML = (n, d) => (d === "1" ? n
  : `<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.35"><span style="padding:0 4px">${n}</span><span style="border-top:1.3px solid currentColor;padding:0 4px">${d}</span></span>`);
function rootText([re, im]) {
  if (Math.abs(im) < 1e-9) return fmt(re);
  return `${fmt(re)} ${im < 0 ? "−" : "+"} ${fmt(Math.abs(im))}<i>j</i>`;
}
/** Name of an input or output signal as HTML and as plain text. */
function sigHTML(name) {
  const [k, sub] = name.split("_");
  return `<i>${k}</i><sub>${sub}</sub>`;
}

/** Transfer function, poles and zeros, and step response for a circuitBuilder value. */
export function circuitResult(value, { width = 700 } = {}) {
  const r = value.result;
  const out = document.createElement("div");
  out.className = "me-readout";
  out.style.maxWidth = `${width}px`;
  for (const w of r.warnings || []) out.appendChild(htmlDiv(`<span style="color:${C.orange}">⚠ ${w}</span>`));
  if (!r.ok) { out.appendChild(htmlDiv(`<span style="color:${C.orange}">✕ ${r.message}</span>`)); return out; }
  const inName = value.source === "V" ? "V_in" : "I_in";
  const lhs = `<span style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.35"><span>${sigHTML(value.outName)}(<i>s</i>)</span><span style="border-top:1.3px solid currentColor;padding:0 2px">${sigHTML(inName)}(<i>s</i>)</span></span>`;
  const num = polyHTML(r.numQ), den = polyHTML(r.denQ);
  out.appendChild(htmlDiv(`<div style="font-size:17px;margin:2px 0 6px">${lhs} = ${fracHTML(num, den)}</div>`));
  const s = value.symbolic;
  if (s?.ok) {
    out.appendChild(htmlDiv(`<div style="font-size:17px;margin:2px 0 6px">In symbols: &nbsp;${lhs} = ${fracHTML(s.numHTML, s.denHTML)}</div>`));
    if (s.note) out.appendChild(htmlDiv(`<span style="color:${C.gray}">${s.note}</span>`));
  } else if (s && s.reason === "structural cancellation") {
    out.appendChild(htmlDiv(`<span style="color:${C.gray}">Some parts do not affect this output (a pole and a zero cancel), so the symbolic form is not shown. The Python tab below simplifies it with SymPy.</span>`));
  }
  const g = tf(r.num, r.den);
  const ps = roots(g.den), zs = roots(g.num);
  const outKind = value.outName.startsWith("V") ? "V" : "A", inKind = value.source === "V" ? "V" : "A";
  const units = outKind === inKind ? "" : outKind === "V" ? " Ω" : " S";
  const dc = Math.abs(r.den[r.den.length - 1]) > 1e-14 ? fmt(r.num[r.num.length - 1] / r.den[r.den.length - 1]) + units : "∞ (a pole at s = 0)";
  out.appendChild(htmlDiv(`order ${r.order} &nbsp;·&nbsp; poles: ${ps.length ? ps.map(rootText).join(", ") : "none"} &nbsp;·&nbsp; zeros: ${zs.length ? zs.map(rootText).join(", ") : "none"} &nbsp;·&nbsp; DC gain: ${dc}`));

  const row = document.createElement("div");
  row.style.cssText = "display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;margin-top:8px";
  out.appendChild(row);
  // Pole-zero map.
  const all = [...ps, ...zs];
  const reach = Math.max(1, ...all.map(([re, im]) => Math.max(Math.abs(re), Math.abs(im)))) * 1.25;
  const pz = planeAxes({ width: 250, height: 230, xDomain: [-reach, Math.max(reach * 0.35, 0.5)], yDomain: [-reach, reach], xlabel: "Re", ylabel: "Im", title: "Poles and zeros" });
  for (const [re, im] of ps) {
    const x = pz.sx(re), y = pz.sy(im);
    el("path", { d: `M${x - 6},${y - 6}L${x + 6},${y + 6}M${x - 6},${y + 6}L${x + 6},${y - 6}`, stroke: C.blue, "stroke-width": 2.4 }, pz.layer);
  }
  for (const [re, im] of zs) el("circle", { cx: pz.sx(re), cy: pz.sy(im), r: 6, fill: C.white, stroke: C.orange, "stroke-width": 2.2 }, pz.layer);
  const pzBox = document.createElement("div");
  pzBox.appendChild(pz.wrap);
  pzBox.appendChild(htmlDiv(`<span style="font-size:12px;color:${C.gray}"><span style="color:${C.blue}">×</span> pole &nbsp; <span style="color:${C.orange}">○</span> zero</span>`));
  row.appendChild(pzBox);
  // Step response.
  const box = document.createElement("div");
  box.style.cssText = "flex:1;min-width:300px";
  row.appendChild(box);
  if (!r.proper) {
    box.appendChild(htmlDiv(`<span style="color:${C.orange}">This transfer function has more zeros than poles, so its step response contains an impulse. An ideal step source would push an infinite current spike into a capacitor (or put an infinite voltage spike across an inductor). Add a resistor in series to model a real circuit.</span>`));
  } else if (r.order === 0) {
    box.appendChild(htmlDiv(`No capacitor or inductor affects this output, so it follows the input instantly. The step response is a constant ${fmt(r.num[0] / r.den[0])}${units}.`));
  } else {
    const rates = ps.map(([re, im]) => Math.hypot(re, im)).filter((v) => v > 1e-9);
    const slow = ps.filter(([re]) => re < -1e-9).map(([re]) => -re);
    const sMin = slow.length ? Math.min(...slow) : null;
    const wMin = rates.length ? Math.min(...rates) : 1;
    const marginal = ps.some(([re]) => Math.abs(re) <= 1e-9);
    let tEnd = marginal ? 4 * (2 * Math.PI) / wMin : 6 / sMin;
    tEnd = Math.min(Math.max(tEnd, 1e-6), 1e6);
    const { t, y } = stepResponse(g, { tEnd, dt: tEnd / 2000 });
    const unitTxt = outKind === "V" ? "V" : "A";
    const yl = `${value.outName.replace("_", "")} (${unitTxt}) for a unit step in ${inName.replace("_", "")}`;
    box.appendChild(timePlot({ series: [{ t, y, color: C.blue, name: "step response" }], width: 430, height: 230, ylabel: yl, legend: false, directLabels: false }));
    if (marginal) box.appendChild(htmlDiv(`<span style="color:${C.gray}">A pole sits on the imaginary axis (no resistance damps it), so the response never settles.</span>`));
  }
  return out;
}

/** Netlist of a builder preset (used by the tests and the chapter text). */
export const presetNetlist = (name) => toNetlist(JSON.parse(JSON.stringify(CIRCUIT_PRESETS[name])));

// ===========================================================================
// Part 6. Chapter figures
// ===========================================================================

const plusMinus = (parent, xp, yp, xm, ym, color = INK) => {
  sansText(parent, xp, yp, "+", { size: 16, anchor: "middle", color, weight: 700 });
  sansText(parent, xm, ym, "−", { size: 16, anchor: "middle", color, weight: 700 });
};

/** R, C, and L with their current and voltage conventions. */
export function figElements() {
  const svg = svgCanvas(660, 150, "Resistor, capacitor, and inductor symbols, each with a current i entering the plus terminal and a voltage drop across it");
  const panel = (type, x0, name, v, cap) => {
    const y = 60, x1 = x0 + 24, x2 = x0 + 176;
    drawPart(svg, type, x1, y, x2, y);
    terminal(svg, x1, y); terminal(svg, x2, y);
    label(svg, (x1 + x2) / 2, y - 26, name, { size: 19 });
    currentArrow(svg, x1 + 8, y - 14, x1 + 34, y - 14, "i", { dy: -10 });
    plusMinus(svg, x1 + 10, y + 22, x2 - 10, y + 22);
    label(svg, (x1 + x2) / 2, y + 26, v);
    sansText(svg, (x1 + x2) / 2, y + 66, cap, { anchor: "middle", size: 12.5 });
  };
  panel("R", 0, "R", "v_R", "resistor, ohms (Ω)");
  panel("C", 220, "C", "v_C", "capacitor, farads (F)");
  panel("L", 440, "L", "v_L", "inductor, henries (H)");
  return svg;
}

/** Voltage source, battery, and current source, each driving a circuit box. */
export function figSources() {
  const svg = svgCanvas(680, 170, "A time-varying voltage source, a constant voltage source drawn as a battery, and a current source, each connected to a circuit");
  const panel = (kind, x0, lab, cap) => {
    const x = x0 + 50, y1 = 40, y2 = 120;
    drawSource(svg, kind, x, y1, y2);
    el("path", { d: `M${x},${y1}H${x + 70}M${x},${y2}H${x + 70}`, stroke: INK, "stroke-width": SW, fill: "none" }, svg);
    el("rect", { x: x + 70, y: y1 - 10, width: 70, height: y2 - y1 + 20, fill: C.gold_pale, stroke: INK, "stroke-width": SW }, svg);
    sansText(svg, x + 105, (y1 + y2) / 2, "circuit", { anchor: "middle", size: 13 });
    if (kind !== "I") plusMinus(svg, x - 14, y1 + 12, x - 14, y2 - 10);
    if (kind === "battery") { sansText(svg, x - 26, (y1 + y2) / 2 + 1, "", {}); }
    label(svg, x - 26, (y1 + y2) / 2, lab, { anchor: "end" });
    sansText(svg, x + 45, y2 + 38, cap, { anchor: "middle", size: 12.5 });
  };
  panel("V", 10, "v(t)", "voltage source");
  panel("battery", 240, "V", "constant voltage (battery)");
  panel("I", 470, "i(t)", "current source");
  return svg;
}

/** Measurement terminals, branch and loop currents, and ground. */
export function figNotation() {
  const svg = svgCanvas(680, 188, "Notation: a voltage measured between two terminals, a branch current and a loop current, and the ground symbol");
  // (a) measured voltage
  let x = 80;
  el("path", { d: `M${x},40H${x + 60}M${x},120H${x + 60}`, stroke: INK, "stroke-width": SW }, svg);
  el("rect", { x: x - 60, y: 30, width: 60, height: 100, fill: C.gold_pale, stroke: INK, "stroke-width": SW }, svg);
  sansText(svg, x - 30, 80, "circuit", { anchor: "middle", size: 11 });
  terminal(svg, x + 60, 40); terminal(svg, x + 60, 120);
  plusMinus(svg, x + 76, 46, x + 76, 116);
  voltArrow(svg, x + 100, 52, 108, "V_{out}", { side: "right" });
  sansText(svg, x + 30, 153, "measured voltage", { anchor: "middle", size: 12 });
  sansText(svg, x + 30, 172, "(no current in the leads)", { anchor: "middle", size: 12 });
  // (b) branch and loop current
  x = 360;
  const head = arrowMarker(svg, nextId("nb"));
  el("rect", { x: x - 40, y: 40, width: 120, height: 80, fill: "none", stroke: INK, "stroke-width": SW }, svg);
  el("line", { x1: x + 80, y1: 70, x2: x + 80, y2: 96, stroke: C.blue, "stroke-width": 1.8, "marker-end": head }, svg);
  label(svg, x + 90, 82, "i_{b}", { anchor: "start", color: C.blue, size: 16 });
  loopArrow(svg, x + 20, 80, "i_ℓ", { r: 16 });
  sansText(svg, x + 20, 150, "branch current and loop current", { anchor: "middle", size: 12 });
  // (c) ground
  x = 590;
  el("line", { x1: x, y1: 50, x2: x, y2: 90, stroke: INK, "stroke-width": SW }, svg);
  drawGround(svg, x, 90);
  sansText(svg, x, 150, "ground (0 V)", { anchor: "middle", size: 12 });
  return svg;
}

/** Impedances in series and in parallel. */
export function figSeriesParallel() {
  const svg = svgCanvas(640, 175, "Two impedances Z1 and Z2 in series carry the same current; in parallel they share the same voltage");
  schematicInto(svg, [
    ["Z", 30, 70, 130, 70, "Z_1"], ["Z", 130, 70, 230, 70, "Z_2"], ["term", 30, 70], ["term", 230, 70],
    ["iarrow", 36, 88, 60, 88, "I", 0, 12],
    ["text", 130, 150, "Z_{total} = Z_1 + Z_2", "middle", 16],
    ["W", 360, 70, 400, 70], ["W", 400, 40, 400, 100], ["Z", 400, 40, 520, 40, "Z_1"], ["Z", 400, 100, 520, 100, "Z_2", "below"], ["W", 520, 40, 520, 100], ["W", 520, 70, 560, 70],
    ["term", 360, 70], ["term", 560, 70], ["dot", 400, 70], ["dot", 520, 70],
    ["iarrow", 362, 88, 384, 88, "I", 0, 12],
    ["text", 460, 160, "Z_{total} = Z_1Z_2 / (Z_1 + Z_2)", "middle", 16],
  ]);
  return svg;
}
function schematicInto(svg, items) {
  const s = schematic(items, { width: 10, height: 10 });
  const moved = [...s.childNodes].filter((n) => n.tagName !== "title");
  while (s.childNodes.length) { const n = s.firstChild; if (n.tagName === "title") { s.removeChild(n); continue; } svg.appendChild(n); }
  // The labels were drawn in a temporary canvas, so register them with this one.
  for (const t of moved) for (const x of t.tagName === "text" ? [t] : t.querySelectorAll?.("text") || []) fitText(x, parseFloat(x.getAttribute("font-size")), svg);
}

/** Kirchhoff's laws: currents at a node and voltages around a loop. */
export function figKirchhoff() {
  const svg = svgCanvas(640, 190, "Node law: currents i1 and i2 enter a junction and i3 and i4 leave it. Loop law: a source E drives current i through R1 and R2 in series");
  const cx = 140, cy = 95, head = arrowMarker(svg, nextId("kn"));
  const arms = [[-1, 0, "i_1", true], [0, -1, "i_2", true], [1, 0, "i_3", false], [0, 1, "i_4", false]];
  for (const [dx, dy, lab, into] of arms) {
    el("line", { x1: cx, y1: cy, x2: cx + dx * 80, y2: cy + dy * 70, stroke: INK, "stroke-width": SW }, svg);
    const a = into ? 56 : 22, b = into ? 26 : 52;
    el("line", { x1: cx + dx * a + dy * 12, y1: cy + dy * a - dx * 12, x2: cx + dx * b + dy * 12, y2: cy + dy * b - dx * 12, stroke: C.blue, "stroke-width": 1.8, "marker-end": head }, svg);
    label(svg, cx + dx * 40 + dy * 30 - (dy ? 0 : 0), cy + dy * 40 - dx * 24 + (dx ? -2 : 0), lab, { color: C.blue, size: 16 });
  }
  junction(svg, cx, cy);
  sansText(svg, cx, 182, "node: i₁ + i₂ − i₃ − i₄ = 0", { anchor: "middle", size: 12.5 });
  schematicInto(svg, [
    ["V", 380, 40, 150, "V"], ["R", 380, 40, 560, 40, "R_1"], ["R", 560, 40, 560, 150, "R_2"], ["W", 380, 150, 560, 150],
    ["loop", 470, 96, "i"], ["sans", 470, 182, "loop: E − iR₁ − iR₂ = 0", "middle", 12.5],
  ]);
  plusMinus(svg, 366, 64, 366, 128);
  return svg;
}

/** The two-loop example circuit from the Unit 6 slides. */
export function figTwoLoop({ width = 600 } = {}) {
  const svg = svgCanvas(width, 220, "Two-loop circuit: source V_in, inductor L in the bottom wire, capacitor C1 across the middle, resistor R on top, and capacitor C2 across the output");
  const xS = 70, xM = 230, xR = 400, xO = 480, yT = 50, yB = 170;
  schematicInto(svg, [
    ["V", xS, yT, yB, "V_{in}"], ["W", xS, yT, xM, yT], ["L", xS, yB, xM, yB, "L", "below"],
    ["C", xM, yT, xM, yB, "C_1", "left"], ["R", xM, yT, xR, yT, "R"], ["C", xR, yT, xR, yB, "C_2", "left"],
    ["W", xM, yB, xR, yB], ["W", xR, yT, xO, yT], ["W", xR, yB, xO, yB],
    ["term", xO, yT], ["term", xO, yB], ["dot", xM, yT], ["dot", xM, yB], ["dot", xR, yT], ["dot", xR, yB],
    ["varrow", xO + 14, yT + 18, yB - 18, "V_{out}", "right"],
    ["loop", 150, 112, "i_1"], ["loop", 315, 112, "i_2"],
    ["iarrow", 110, yT - 14, 150, yT - 14, "i_{a}", 0, -10], ["iarrow", xM - 14, yT + 16, xM - 14, yT + 40, "i_{b}", -14, 0], ["iarrow", xM + 10, yT + 14, xM + 40, yT + 14, "i_{c}", 0, 13],
    ["text", xM, yB + 22, "v_{a}"],
  ]);
  plusMinus(svg, xS - 12, yT + 18, xS - 12, yB - 14);
  return svg;
}

/** RC low-pass filter, animated: plate charge and current arrow follow .update({ v, i }). */
export function rcSchematic({ width = 520, vMax = 1, iMax = 1 } = {}) {
  const svg = svgCanvas(width, 200, "RC low-pass filter: the input voltage drives current through R into capacitor C, and the output is the capacitor voltage");
  const xS = 70, xC = 300, xO = 400, yT = 50, yB = 160;
  schematicInto(svg, [
    ["V", xS, yT, yB, "v_{i}"], ["R", xS, yT, xC, yT, "R"], ["W", xS, yB, xO, yB], ["W", xC, yT, xO, yT],
    ["term", xO, yT], ["term", xO, yB], ["dot", xC, yT], ["dot", xC, yB],
    ["varrow", xO + 14, yT + 18, yB - 18, "v_{o}", "right"],
  ]);
  plusMinus(svg, xS - 12, yT + 18, xS - 12, yB - 14);
  const ym = (yT + yB) / 2;
  const cg = el("g", {}, svg);
  drawPart(cg, "C", xC, yT, xC, yB);
  label(svg, xC - 26, ym, "C", { anchor: "end" });
  const charges = el("g", {}, svg);
  const head = arrowMarker(svg, nextId("rc"), C.blue);
  const arrow = el("line", { x1: 150, y1: yT + 16, x2: 200, y2: yT + 16, stroke: C.blue, "stroke-linecap": "round", "marker-end": head }, svg);
  const iLab = label(svg, 175, yT + 34, "i", { color: C.blue, size: 16 });
  svg.update = ({ v = 0, i = 0 } = {}) => {
    charges.replaceChildren();
    const n = Math.round(Math.max(0, Math.min(1, Math.abs(v) / vMax)) * 5);
    for (let k = 0; k < n; k++) {
      const x = xC - 20 + k * 10;
      sansText(charges, x, ym - 14, v >= 0 ? "+" : "−", { anchor: "middle", size: 12, color: C.blue, weight: 700 });
      sansText(charges, x, ym + 15, v >= 0 ? "−" : "+", { anchor: "middle", size: 12, color: C.blue, weight: 700 });
    }
    const w = 0.6 + 4 * Math.min(1, Math.abs(i) / iMax);
    arrow.setAttribute("stroke-width", w);
    const vis = Math.abs(i) / iMax > 0.02 ? "visible" : "hidden";
    arrow.setAttribute("visibility", vis); iLab.setAttribute("visibility", vis);
    if (i < 0) { arrow.setAttribute("x1", 200); arrow.setAttribute("x2", 150); } else { arrow.setAttribute("x1", 150); arrow.setAttribute("x2", 200); }
  };
  svg.update({ v: 0, i: 0 });
  return svg;
}

/** Two cascaded RC stages: directly connected (left) and through an isolating amplifier (right). */
export function figCascade() {
  const svg = svgCanvas(790, 200, "Left: two RC stages connected directly, so the second loads the first. Right: the same stages separated by an isolating amplifier of gain K");
  const y1 = 50, y2 = 150;
  schematicInto(svg, [
    ["term", 70, y1], ["term", 70, y2], ["R", 70, y1, 160, y1, "R_1"], ["C", 160, y1, 160, y2, "C_1", "left"], ["R", 160, y1, 250, y1, "R_2"], ["C", 250, y1, 250, y2, "C_2", "left"],
    ["W", 70, y2, 290, y2], ["W", 250, y1, 290, y1], ["term", 290, y1], ["term", 290, y2], ["dot", 160, y1], ["dot", 160, y2], ["dot", 250, y1], ["dot", 250, y2],
    ["varrow", 58, y1 + 14, y2 - 14, "V_{in}", "left"], ["varrow", 304, y1 + 14, y2 - 14, "V_{out}", "right"],
    ["sans", 180, 192, "loaded: the second stage draws current", "middle", 12],
  ]);
  const x0 = 460;
  schematicInto(svg, [
    ["term", x0, y1], ["term", x0, y2], ["R", x0, y1, x0 + 80, y1, "R_1"], ["C", x0 + 80, y1, x0 + 80, y2, "C_1", "left"],
    ["A", x0 + 80, y1, x0 + 160, y1, "K"], ["R", x0 + 160, y1, x0 + 230, y1, "R_2"], ["C", x0 + 230, y1, x0 + 230, y2, "C_2", "left"], ["W", x0 + 230, y1, x0 + 260, y1],
    ["W", x0, y2, x0 + 260, y2], ["term", x0 + 260, y1], ["term", x0 + 260, y2], ["dot", x0 + 80, y1], ["dot", x0 + 80, y2], ["dot", x0 + 230, y1], ["dot", x0 + 230, y2],
    ["varrow", x0 - 12, y1 + 14, y2 - 14, "V_{in}", "left"], ["varrow", x0 + 274, y1 + 14, y2 - 14, "V_{out}", "right"],
    ["sans", x0 + 130, 192, "isolated: the amplifier draws no current", "middle", 12],
  ]);
  return svg;
}

/** High-pass filter, filter with two resistors, and RL circuit with a switch. */
export function figMoreExamples() {
  const svg = svgCanvas(770, 200, "Three circuits: an RC high-pass filter, a filter with a resistor in series with a capacitor-resistor branch, and an RL circuit closed by a switch at t = 0");
  const y1 = 45, y2 = 150;
  schematicInto(svg, [
    ["term", 60, y1], ["term", 60, y2], ["C", 60, y1, 150, y1, "C"], ["R", 150, y1, 150, y2, "R", "right"], ["W", 150, y1, 200, y1], ["W", 60, y2, 200, y2],
    ["term", 200, y1], ["term", 200, y2], ["dot", 150, y1], ["dot", 150, y2],
    ["varrow", 48, y1 + 14, y2 - 14, "v_{i}", "left"], ["varrow", 214, y1 + 14, y2 - 14, "v_{o}", "right"], ["sans", 130, 192, "(a) high-pass filter", "middle", 12.5],
    ["term", 330, y1], ["term", 330, y2], ["R", 330, y1, 420, y1, "R_1"], ["C", 420, y1, 420, 98, "C", "right"], ["R", 420, 98, 420, y2, "R_2", "right"], ["W", 420, y1, 480, y1], ["W", 330, y2, 480, y2],
    ["term", 480, y1], ["term", 480, y2], ["dot", 420, y1], ["dot", 420, y2],
    ["varrow", 318, y1 + 14, y2 - 14, "v_{i}", "left"], ["varrow", 494, y1 + 14, y2 - 14, "v_{o}", "right"], ["sans", 405, 192, "(b) filter with two resistors", "middle", 12.5],
    ["bat", 600, y1, y2, "V"], ["sw", 600, y1, 720, y1, false], ["R", 720, y1, 720, 98, "R", "right"], ["L", 720, 98, 720, y2, "L", "right"], ["W", 600, y2, 720, y2],
    ["loop", 660, 100, "i"], ["text", 660, y1 - 26, "S", "middle", 15], ["sans", 665, 192, "(c) switch S closes at t = 0", "middle", 12.5],
  ]);
  return svg;
}

/** A small static cart with spring and damper to a wall, for side-by-side analogies. */
function miniSMD(parent, x0, y0, { labels = ["k", "b", "m", "u", "x"] } = {}) {
  const ground = y0 + 100, wall = x0, cartX = x0 + 120, cartW = 70, cartH = 50, wr = 9;
  const top = ground - 2 * wr - cartH;
  hatch(parent, wall, top - 16, wall, ground, "left");
  hatch(parent, wall - 6, ground, cartX + cartW + 40, ground, "below");
  el("path", { d: springPath(wall, top + 14, cartX, top + 14, { coils: 5, amp: 8, lead: 12 }), fill: "none", stroke: INK, "stroke-width": SW }, parent);
  const yd = top + cartH - 12;
  el("path", { d: `M${wall},${yd}H${wall + 36}M${wall + 76},${yd - 9}H${wall + 36}V${yd + 9}H${wall + 76}M${wall + 60},${yd - 6}V${yd + 6}M${wall + 60},${yd}H${cartX}`, fill: "none", stroke: INK, "stroke-width": SW }, parent);
  el("rect", { x: cartX, y: top, width: cartW, height: cartH, fill: C.gold_light, stroke: INK, "stroke-width": SW }, parent);
  for (const cx of [cartX + 16, cartX + cartW - 16]) el("circle", { cx, cy: ground - wr, r: wr, fill: C.gold, stroke: INK, "stroke-width": SW }, parent);
  const head = arrowMarker(parent.ownerSVGElement || parent, nextId("ms"));
  el("line", { x1: cartX + cartW, y1: top + cartH / 2, x2: cartX + cartW + 36, y2: top + cartH / 2, stroke: INK, "stroke-width": 1.8, "marker-end": head }, parent);
  el("path", { d: `M${cartX},${top}v-24M${cartX},${top - 16}h30`, stroke: INK, "stroke-width": 1.5, fill: "none" }, parent);
  el("line", { x1: cartX + 20, y1: top - 16, x2: cartX + 34, y2: top - 16, stroke: INK, "stroke-width": 1.5, "marker-end": head }, parent);
  label(parent, (wall + cartX) / 2, top - 4, labels[0]);
  label(parent, wall + 50, yd + 24, labels[1]);
  label(parent, cartX + cartW / 2, top + cartH / 2 + 1, labels[2], { size: 20 });
  label(parent, cartX + cartW + 46, top + cartH / 2, labels[3], { anchor: "start" });
  label(parent, cartX + 42, top - 16, labels[4], { anchor: "start" });
}

/** Force-voltage and force-current analogies. */
export function figAnalogs() {
  const svg = svgCanvas(720, 345, "The spring-mass-damper cart (center top) and two analogous circuits: a series RLC loop driven by a voltage source (force-voltage) and a parallel RLC network driven by a current source (force-current)");
  miniSMD(svg, 250, 0);
  label(svg, 360, 130, "mẍ + bẋ + kx = u", { size: 16 });
  // Force-voltage: series loop.
  schematicInto(svg, [
    ["V", 60, 190, 290, "v(t)"], ["L", 60, 190, 200, 190, "L"], ["R", 200, 190, 300, 190, "R"], ["C", 300, 190, 300, 290, "C", "right"], ["W", 60, 290, 300, 290],
    ["loop", 180, 240, "i"],
    ["sans", 180, 312, "force-voltage analogy", "middle", 12.5], ["text", 180, 332, "Lq̈ + Rq̇ + q/C = e", "middle", 16],
  ]);
  plusMinus(svg, 48, 206, 48, 276);
  // Force-current: parallel network.
  schematicInto(svg, [
    ["I", 430, 190, 290, "i(t)"], ["W", 430, 190, 680, 190], ["W", 430, 290, 680, 290],
    ["C", 520, 190, 520, 290, "C", "right"], ["R", 600, 190, 600, 290, "R", "right"], ["L", 680, 190, 680, 290, "L", "right"],
    ["dot", 520, 190], ["dot", 520, 290], ["dot", 600, 190], ["dot", 600, 290],
    ["sans", 560, 312, "force-current analogy", "middle", 12.5], ["text", 560, 332, "Cφ̈ + φ̇/R + φ/L = i", "middle", 16],
  ]);
  const head = arrowMarker(svg, nextId("an"), C.gray);
  el("path", { d: "M270,120Q200,150 190,172", fill: "none", stroke: C.gray, "stroke-width": 1.4, "stroke-dasharray": "4 3", "marker-end": head }, svg);
  el("path", { d: "M450,120Q520,150 540,172", fill: "none", stroke: C.gray, "stroke-width": 1.4, "stroke-dasharray": "4 3", "marker-end": head }, svg);
  return svg;
}

/** Two carts with springs (slide 41) and the analogous circuit (slide 42). */
/**
 * Two carts and their analogous circuit. part = "both", "carts" (left half only), or "circuit" (right half only).
 */
export function figTwoMass({ part = "both" } = {}) {
  const title = part === "carts" ? "Two carts of mass m linked by springs k, with force u on the right cart"
    : part === "circuit" ? "The circuit analogous to the two carts, with two inductors L and two capacitors C"
    : "Left: two carts of mass m linked by springs k, with force u on the right cart. Right: the analogous circuit with two inductors L and two capacitors C";
  const svg = svgCanvas(720, 230, title);
  const ground = 140, wr = 9, cw = 64, ch = 46, top = ground - 2 * wr - ch;
  hatch(svg, 20, top - 16, 20, ground, "left");
  hatch(svg, 14, ground, 330, ground, "below");
  const head = arrowMarker(svg, nextId("tm"));
  const carts = [[110, "m", "x_1"], [230, "m", "x_2"]];
  el("path", { d: springPath(20, top + ch / 2, 110, top + ch / 2, { coils: 5, amp: 8, lead: 10 }), fill: "none", stroke: INK, "stroke-width": SW }, svg);
  el("path", { d: springPath(110 + cw, top + ch / 2, 230, top + ch / 2, { coils: 4, amp: 8, lead: 8 }), fill: "none", stroke: INK, "stroke-width": SW }, svg);
  label(svg, 65, top + 2, "k"); label(svg, 202, top + 2, "k");
  for (const [x, m, xl] of carts) {
    el("rect", { x, y: top, width: cw, height: ch, fill: C.gold_light, stroke: INK, "stroke-width": SW }, svg);
    for (const cx of [x + 14, x + cw - 14]) el("circle", { cx, cy: ground - wr, r: wr, fill: C.gold, stroke: INK, "stroke-width": SW }, svg);
    label(svg, x + cw / 2, top + ch / 2 + 1, m, { size: 19 });
    el("path", { d: `M${x + cw / 2},${top}v-26`, stroke: INK, "stroke-width": 1.5 }, svg);
    el("line", { x1: x + cw / 2, y1: top - 18, x2: x + cw / 2 + 28, y2: top - 18, stroke: INK, "stroke-width": 1.5, "marker-end": head }, svg);
    label(svg, x + cw / 2 + 32, top - 18, xl, { anchor: "start", size: 16 });
  }
  el("line", { x1: 230 + cw, y1: top + ch / 2, x2: 230 + cw + 34, y2: top + ch / 2, stroke: INK, "stroke-width": 1.8, "marker-end": head }, svg);
  label(svg, 230 + cw + 40, top + ch / 2, "u", { anchor: "start" });
  sansText(svg, 170, 210, "output: x₁", { anchor: "middle", size: 12.5 });
  const x0 = 400, y1 = 50, y2 = 160;
  schematicInto(svg, [
    ["V", x0, y1, y2, "V"], ["W", x0, y1, x0 + 200, y1], ["L", x0, y2, x0 + 100, y2, "L", "below"], ["L", x0 + 100, y2, x0 + 200, y2, "L", "below"],
    ["C", x0 + 100, y1, x0 + 100, y2, "C", "right"], ["C", x0 + 200, y1, x0 + 200, y2, "C", "right"], ["W", x0 + 200, y1, x0 + 250, y1], ["W", x0 + 200, y2, x0 + 250, y2],
    ["term", x0 + 250, y1], ["term", x0 + 250, y2], ["dot", x0 + 100, y1], ["dot", x0 + 100, y2], ["dot", x0 + 200, y1], ["dot", x0 + 200, y2],
    ["loop", x0 + 52, 108, "i_2"], ["loop", x0 + 152, 108, "i_1"], ["varrow", x0 + 264, y1 + 16, y2 - 16, "v_{o}", "right"],
    ["sans", x0 + 125, 210, "output: vₒ = q₁ / C", "middle", 12.5],
  ]);
  plusMinus(svg, x0 - 12, y1 + 18, x0 - 12, y2 - 14);
  if (part !== "both") {
    // Crop to one half by changing the view box.
    const [vx, vw] = part === "carts" ? [0, 360] : [360, 360];
    svg.setAttribute("viewBox", `${vx} 0 ${vw} 230`);
    svg.style.maxWidth = `${vw}px`;
  }
  return svg;
}

/** Gallery of electromechanical systems that replaces the photos on the Unit 6 slides. */
export function figGallery() {
  const svg = svgCanvas(720, 262, "Three electromechanical systems: a wind turbine whose rotor turns a generator, a solenoid valve whose coil pulls a plunger, and a robot whose DC motor turns a wheel");
  const s = { stroke: INK, "stroke-width": SW, "stroke-linejoin": "round" };
  const head = arrowMarker(svg, nextId("gal"), C.blue);
  // Wind turbine.
  let g = el("g", {}, svg);
  el("path", { d: "M108,206L112,86H122L126,206Z", fill: C.gray_light, ...s }, g);
  hatch(g, 50, 206, 180, 206, "below");
  el("rect", { x: 104, y: 64, width: 56, height: 24, rx: 6, fill: C.gold_light, ...s }, g);
  // Generator coil inside the nacelle.
  el("path", { d: "M118,76a4,4 0 0 1 8,0a4,4 0 0 1 8,0a4,4 0 0 1 8,0", fill: "none", stroke: C.navy, "stroke-width": 1.4 }, g);
  const hub = [100, 76];
  for (const a of [100, 220, 340]) {
    const r = (a * Math.PI) / 180, ux = Math.cos(r), uy = -Math.sin(r), nx = -uy, ny = ux;
    const tip = [hub[0] + 72 * ux, hub[1] + 72 * uy];
    el("path", { d: `M${hub[0] + 5 * nx},${hub[1] + 5 * ny}Q${hub[0] + 36 * ux + 9 * nx},${hub[1] + 36 * uy + 9 * ny} ${tip[0]},${tip[1]}L${hub[0] - 3 * nx},${hub[1] - 3 * ny}Z`, fill: C.cream, ...s, "stroke-width": 1.6 }, g);
  }
  el("circle", { cx: hub[0], cy: hub[1], r: 7, fill: C.gold, ...s, "stroke-width": 1.6 }, g);
  el("path", { d: `M24,60A34,34 0 0 1 56,26`, fill: "none", stroke: C.blue, "stroke-width": 1.6, "marker-end": head }, g);
  el("path", { d: "M126,190H170", stroke: C.blue, "stroke-width": 1.6, "marker-end": head }, g);
  sansText(g, 174, 190, "grid", { size: 12, color: C.blue });
  sansText(g, 115, 232, "wind turbine: the rotor", { anchor: "middle", size: 12 });
  sansText(g, 115, 251, "turns a generator", { anchor: "middle", size: 12 });
  // Solenoid valve.
  g = el("g", {}, svg);
  const x0 = 270;
  el("rect", { x: x0, y: 40, width: 120, height: 60, rx: 4, fill: C.gold_light, ...s }, g);
  for (let k = 0; k < 11; k++) el("line", { x1: x0 + 8 + k * 10, y1: 44, x2: x0 + 14 + k * 10, y2: 96, stroke: C.gold_dark, "stroke-width": 1.2 }, g);
  el("rect", { x: x0 + 30, y: 58, width: 60, height: 24, fill: C.gray_light, ...s, "stroke-width": 1.6 }, g);
  el("rect", { x: x0 + 50, y: 82, width: 20, height: 52, fill: C.gray_light, ...s, "stroke-width": 1.6 }, g);
  el("path", { d: springPath(x0 + 60, 18, x0 + 60, 58, { coils: 4, amp: 6, lead: 4 }), fill: "none", stroke: INK, "stroke-width": 1.5 }, g);
  // The spring hangs from a fixed support, drawn as ground hatching.
  hatch(g, x0 + 36, 18, x0 + 84, 18, "above");
  // Pipe with a seat under the plunger. The fluid is shaded, and the pipe's outer walls are hatched as fixed.
  // The zigzag ends show that the pipe continues past the drawing on both sides.
  const cutL = breakEdge(x0 - 20, 190, 140, { n: 5 }), cutR = breakEdge(x0 + 140, 140, 190, { n: 5 });
  el("path", { d: `M${cutL} H${x0 + 46}V160H${x0 + 74}V140 L${cutR} Z`, fill: C.blue, "fill-opacity": 0.18, stroke: "none" }, g);
  el("path", { d: `M${cutL} M${cutR}`, fill: "none", ...s }, g);
  hatch(g, x0 - 20, 140, x0 + 46, 140, "above");
  hatch(g, x0 + 74, 140, x0 + 140, 140, "above");
  hatch(g, x0 - 20, 190, x0 + 140, 190, "below");
  el("path", { d: `M${x0 - 20},140H${x0 + 46}V160M${x0 + 74},160V140H${x0 + 140}M${x0 - 20},190H${x0 + 140}`, fill: "none", ...s }, g);
  el("path", { d: `M${x0 - 6},168H${x0 + 30}`, stroke: C.blue, "stroke-width": 1.8, "marker-end": head }, g);
  el("path", { d: `M${x0 + 90},168H${x0 + 126}`, stroke: C.blue, "stroke-width": 1.8, "marker-end": head }, g);
  el("path", { d: `M${x0 + 120},52H${x0 + 168}V58M${x0 + 168},82V88H${x0 + 120}`, fill: "none", stroke: INK, "stroke-width": 1.5 }, g);
  drawSource(g, "battery", x0 + 168, 58, 82);
  el("line", { x1: x0 + 104, y1: 120, x2: x0 + 104, y2: 96, stroke: C.blue, "stroke-width": 1.8, "marker-end": head }, g);
  sansText(g, x0 + 110, 116, "pull", { size: 11.5, color: C.blue });
  sansText(g, x0 + 60, 232, "solenoid valve: a coil", { anchor: "middle", size: 12 });
  sansText(g, x0 + 60, 251, "pulls a plunger", { anchor: "middle", size: 12 });
  // Robot drive.
  g = el("g", {}, svg);
  const xr = 494, yw = 160;
  hatch(g, xr - 10, 206, xr + 222, 206, "below");
  // A free-turning caster wheel holds up the front of the body.
  el("path", { d: `M${xr + 22},176V193M${xr + 38},176V193`, stroke: INK, "stroke-width": 2 }, g);
  el("circle", { cx: xr + 30, cy: 194, r: 12, fill: C.gray_light, ...s, "stroke-width": 1.6 }, g);
  el("circle", { cx: xr + 30, cy: 194, r: 3, fill: C.gold, ...s, "stroke-width": 1.2 }, g);
  el("rect", { x: xr, y: 116, width: 150, height: 66, rx: 6, fill: C.gold_pale, ...s }, g);
  el("rect", { x: xr + 10, y: 126, width: 44, height: 44, rx: 3, fill: C.cream, ...s, "stroke-width": 1.6 }, g);
  drawSource(g, "battery", xr + 32, 132, 164);
  el("rect", { x: xr + 66, y: yw - 13, width: 48, height: 26, rx: 3, fill: C.gold_light, ...s, "stroke-width": 1.6 }, g);
  sansText(g, xr + 90, yw, "motor", { anchor: "middle", size: 11 });
  el("path", { d: `M${xr + 54},${yw - 8}H${xr + 66}M${xr + 54},${yw + 8}H${xr + 66}`, stroke: INK, "stroke-width": 1.4 }, g);
  el("path", { d: `M${xr + 114},${yw}H${xr + 172}`, stroke: INK, "stroke-width": 3 }, g);
  const wc = [xr + 172, yw];
  el("circle", { cx: wc[0], cy: wc[1], r: 44, fill: C.gray_light, ...s }, g);
  el("circle", { cx: wc[0], cy: wc[1], r: 30, fill: C.cream, ...s, "stroke-width": 1.6 }, g);
  for (let k = 0; k < 5; k++) { const a = (k * 2 * Math.PI) / 5; el("line", { x1: wc[0], y1: wc[1], x2: wc[0] + 30 * Math.cos(a), y2: wc[1] + 30 * Math.sin(a), stroke: INK, "stroke-width": 1.6 }, g); }
  el("circle", { cx: wc[0], cy: wc[1], r: 5, fill: C.gold, ...s, "stroke-width": 1.4 }, g);
  el("path", { d: `M${wc[0] - 30},${wc[1] - 58}A60,60 0 0 1 ${wc[0] + 36},${wc[1] - 54}`, fill: "none", stroke: C.blue, "stroke-width": 1.6, "marker-end": head }, g);
  sansText(g, xr + 110, 232, "robot drive: a DC motor", { anchor: "middle", size: 12 });
  sansText(g, xr + 110, 251, "turns a wheel", { anchor: "middle", size: 12 });
  return svg;
}

/**
 * DC motor: armature circuit, rotor of inertia J with friction b, and an end view
 * of the shaft whose marker turns with the angle. .update({ theta, i }) animates it.
 */
export function motorSchematic({ width = 700, iMax = 1 } = {}) {
  const svg = svgCanvas(width, 220, "DC motor: armature voltage v_a drives current i_a through R_a and L_a into the motor, whose back EMF is v_b; the shaft turns a rotor of inertia J against viscous friction b");
  const xS = 50, xM = 330, yT = 60, yB = 170, ym = (yT + yB) / 2;
  schematicInto(svg, [
    ["V", xS, yT, yB, "v_{a}"], ["R", xS, yT, 170, yT, "R_{a}"], ["L", 170, yT, 290, yT, "L_{a}"], ["W", 290, yT, xM, yT], ["W", xM, yT, xM, ym - 26], ["W", xM, ym + 26, xM, yB], ["W", xS, yB, xM, yB],
  ]);
  plusMinus(svg, xS - 12, yT + 18, xS - 12, yB - 14);
  // Armature with brushes and back-EMF arrow.
  el("circle", { cx: xM, cy: ym, r: 22, fill: C.gold_light, stroke: INK, "stroke-width": SW }, svg);
  el("rect", { x: xM - 6, y: ym - 32, width: 12, height: 8, fill: C.gray_light, stroke: INK, "stroke-width": 1.3 }, svg);
  el("rect", { x: xM - 6, y: ym + 24, width: 12, height: 8, fill: C.gray_light, stroke: INK, "stroke-width": 1.3 }, svg);
  voltArrow(svg, xM - 34, ym - 20, ym + 20, "v_{b}", { side: "left" });
  // Shaft, drawn as a thin cylinder from the motor to the bearing.
  const xEnd = 560, hs = 5;
  el("rect", { x: xM + 22, y: ym - hs, width: xEnd - xM - 22, height: 2 * hs, fill: C.gold_light, stroke: INK, "stroke-width": 1.5 }, svg);
  el("ellipse", { cx: xEnd, cy: ym, rx: 2.5, ry: hs, fill: C.gold_pale, stroke: INK, "stroke-width": 1.5 }, svg);
  // Rotor of inertia J, drawn as a cylinder seen from the side, as in Unit 3.
  const x0 = 412, x1 = 482, hJ = 34, eJ = 10;
  el("path", { d: `M${x0},${ym - hJ} L${x1},${ym - hJ} A${eJ},${hJ} 0 0 1 ${x1},${ym + hJ} L${x0},${ym + hJ} Z`, fill: C.gold_light, stroke: INK, "stroke-width": SW, "stroke-linejoin": "round" }, svg);
  el("ellipse", { cx: x0, cy: ym, rx: eJ, ry: hJ, fill: C.gold_pale, stroke: INK, "stroke-width": SW }, svg);
  label(svg, (x0 + x1) / 2 + 6, ym + 1, "J", { size: 20 });
  // Bearing with viscous friction b.
  const xb = 512;
  el("rect", { x: xb, y: ym - 22, width: 18, height: 44, fill: C.gray_light, stroke: INK, "stroke-width": SW }, svg);
  for (let k = 0; k < 4; k++) el("line", { x1: xb, y1: ym - 16 + k * 11, x2: xb + 18, y2: ym - 22 + k * 11, stroke: INK, "stroke-width": 1 }, svg);
  label(svg, xb + 9, ym - 38, "b");
  // Motor torque: a heavy loop around the shaft, like the torque arrows of Unit 3.
  const tx = 381, rx = 11, ry = 30;
  const pt = (deg) => [tx + rx * Math.cos((deg * Math.PI) / 180), ym + ry * Math.sin((deg * Math.PI) / 180)];
  const [sx, sy] = pt(125), [qx, qy] = pt(-155);
  el("path", { d: `M${sx.toFixed(1)},${sy.toFixed(1)} A${rx},${ry} 0 1 0 ${qx.toFixed(1)},${qy.toFixed(1)}`, fill: "none", stroke: INK, "stroke-width": 3.25, "stroke-linecap": "round", "marker-end": arrowMarker(svg, nextId("mt")) }, svg);
  label(svg, tx - 4, ym - ry - 14, "τ", { size: 20 });
  // End view of the shaft.
  const ex = 620, r = 42;
  el("circle", { cx: ex, cy: ym, r, fill: C.gold_pale, stroke: INK, "stroke-width": SW }, svg);
  el("line", { x1: ex - r - 10, y1: ym, x2: ex + r + 10, y2: ym, stroke: C.gray, "stroke-width": 1, "stroke-dasharray": "3 3" }, svg);
  const marker = el("line", { x1: ex, y1: ym, x2: ex + r, y2: ym, stroke: C.navy, "stroke-width": 3, "stroke-linecap": "round" }, svg);
  el("circle", { cx: ex, cy: ym, r: 4, fill: INK }, svg);
  const thLab = sansText(svg, ex, ym + r + 22, "θ = 0 rad", { anchor: "middle", size: 13 });
  sansText(svg, ex, ym - r - 14, "end view", { anchor: "middle", size: 11.5, color: C.gray });
  // Current arrow.
  const headI = arrowMarker(svg, nextId("mi"), C.blue);
  const arrow = el("line", { x1: 56, y1: yT - 14, x2: 84, y2: yT - 14, stroke: C.blue, "marker-end": headI, "stroke-linecap": "round" }, svg);
  label(svg, 70, yT - 30, "i_{a}", { color: C.blue, size: 16 });
  svg.update = ({ theta = 0, i = 0 } = {}) => {
    marker.setAttribute("x2", ex + r * Math.cos(theta));
    marker.setAttribute("y2", ym - r * Math.sin(theta));
    thLab.textContent = `θ = ${fmt(theta, 3)} rad`;
    arrow.setAttribute("stroke-width", 0.6 + 4 * Math.min(1, Math.abs(i) / iMax));
  };
  svg.update({});
  return svg;
}

/**
 * Series RLC loop for the force-voltage analogy, with the capacitor charge q drawn
 * as plus and minus signs and the loop current as an arrow. .update({ q, i })
 */
export function rlcLoopSchematic({ width = 420, qMax = 1, iMax = 1 } = {}) {
  const svg = svgCanvas(width, 200, "Series RLC loop: a voltage source e drives current i through an inductor L, a resistor R, and a capacitor C");
  const xS = 60, xC = 330, yT = 50, yB = 160, ym = (yT + yB) / 2;
  schematicInto(svg, [["V", xS, yT, yB, "v"], ["L", xS, yT, 200, yT, "L"], ["R", 200, yT, xC, yT, "R"], ["W", xS, yB, xC, yB]]);
  plusMinus(svg, xS - 12, yT + 18, xS - 12, yB - 14);
  drawPart(svg, "C", xC, yT, xC, yB);
  label(svg, xC + 24, ym, "C", { anchor: "start" });
  const charges = el("g", {}, svg);
  const head = arrowMarker(svg, nextId("rl"), C.blue);
  const arrow = el("line", { x1: 170, y1: yB + 16, x2: 220, y2: yB + 16, stroke: C.blue, "marker-end": head, "stroke-linecap": "round" }, svg);
  label(svg, 195, yB + 32, "i = q̇", { color: C.blue, size: 15 });
  svg.update = ({ q = 0, i = 0 } = {}) => {
    charges.replaceChildren();
    const n = Math.round(Math.min(1, Math.abs(q) / qMax) * 5);
    for (let k = 0; k < n; k++) {
      sansText(charges, xC - 20 + k * 10, ym - 14, q >= 0 ? "+" : "−", { anchor: "middle", size: 12, color: C.blue, weight: 700 });
      sansText(charges, xC - 20 + k * 10, ym + 15, q >= 0 ? "−" : "+", { anchor: "middle", size: 12, color: C.blue, weight: 700 });
    }
    arrow.setAttribute("stroke-width", 0.6 + 4 * Math.min(1, Math.abs(i) / iMax));
    // The loop runs clockwise: along the bottom wire the current flows right to left.
    if (i >= 0) { arrow.setAttribute("x1", 220); arrow.setAttribute("x2", 170); } else { arrow.setAttribute("x1", 170); arrow.setAttribute("x2", 220); }
    arrow.setAttribute("visibility", Math.abs(i) / iMax > 0.02 ? "visible" : "hidden");
  };
  svg.update({});
  return svg;
}

// ===========================================================================
// Part 7. Simulations for the demos
// ===========================================================================

/** Deterministic pseudo-random numbers (mulberry32), so the noisy signal is the same on every load. */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/**
 * A slow sensor signal plus fast noise, filtered by an RC low-pass filter with
 * time constant tau = RC. Returns { t, clean, u, y }.
 */
export function noisySensor({ tau = 0.05, noise = 0.3, tEnd = 4, dt = 0.001, seed = 7 } = {}) {
  const rand = rng(seed);
  const n = Math.round(tEnd / dt) + 1;
  const t = new Array(n), clean = new Array(n), u = new Array(n), y = new Array(n);
  let held = 0;
  for (let k = 0; k < n; k++) {
    t[k] = k * dt;
    clean[k] = Math.sin(2 * Math.PI * 0.5 * t[k]) + 0.4 * Math.sin(2 * Math.PI * 1.3 * t[k] + 1);
    if (k % 4 === 0) held = (rand() + rand() + rand() - 1.5) * 2 * noise;     // noise refreshed every 4 ms
    u[k] = clean[k] + held;
  }
  // Exact discretization of tau y' = u - y with u held over each step.
  const a = Math.exp(-dt / tau);
  y[0] = clean[0];
  for (let k = 1; k < n; k++) y[k] = a * y[k - 1] + (1 - a) * u[k - 1];
  return { t, clean, u, y };
}

/** DC motor step response: full model (with L_a) and first-order model. */
export function motorStep({ Ra, La, J, b, K, E = 1, tEnd = 2, dt = 2e-5 }) {
  // States: i, omega, theta.  La di/dt = E - Ra i - K omega;  J domega/dt = K i - b omega.
  const n = Math.round(tEnd / dt), every = Math.max(1, Math.round(n / 1500));
  const t = [], i = [], w = [], th = [], wApprox = [];
  const Km = K / (Ra * b + K * K), Tm = (Ra * J) / (Ra * b + K * K);
  let x = [0, 0, 0];
  const f = (s) => [(E - Ra * s[0] - K * s[1]) / La, (K * s[0] - b * s[1]) / J, s[1]];
  for (let k = 0; k <= n; k++) {
    if (k % every === 0) { const tk = k * dt; t.push(tk); i.push(x[0]); w.push(x[1]); th.push(x[2]); wApprox.push(Km * E * (1 - Math.exp(-tk / Tm))); }
    const k1 = f(x), k2 = f(x.map((v, j) => v + (dt / 2) * k1[j])), k3 = f(x.map((v, j) => v + (dt / 2) * k2[j])), k4 = f(x.map((v, j) => v + dt * k3[j]));
    x = x.map((v, j) => v + (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
  }
  return { t, i, w, th, wApprox, Km, Tm, Te: La / Ra };
}
