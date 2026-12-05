// Transfer functions for the demos: polynomial algebra, poles and zeros,
// block-diagram combinations, and time responses.
// A polynomial is an array of coefficients in descending powers of s,
// so [1, 3, 2] is s^2 + 3s + 2. A transfer function is { num, den }.

/** Remove leading zeros (keeps at least one coefficient). */
function trim(p) {
  let i = 0;
  while (i < p.length - 1 && Math.abs(p[i]) < 1e-14) i++;
  return p.slice(i);
}

export function polyAdd(a, b) {
  const n = Math.max(a.length, b.length), out = new Array(n).fill(0);
  a.forEach((v, i) => { out[n - a.length + i] += v; });
  b.forEach((v, i) => { out[n - b.length + i] += v; });
  return trim(out);
}

export function polyMul(a, b) {
  const out = new Array(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => { out[i + j] += x * y; }));
  return trim(out);
}

export const polyScale = (a, k) => a.map((v) => v * k);

/** Evaluate a polynomial at a real or complex s ([re, im]). */
export function polyEval(p, s) {
  if (typeof s === "number") return p.reduce((acc, c) => acc * s + c, 0);
  let re = 0, im = 0;
  for (const c of p) { const r = re * s[0] - im * s[1] + c; im = re * s[1] + im * s[0]; re = r; }
  return [re, im];
}

/** Roots of a polynomial, as [re, im] pairs, by the Durand-Kerner method. */
export function roots(p) {
  p = trim(p);
  const n = p.length - 1;
  if (n < 1) return [];
  const a = p.map((c) => c / p[0]);
  const mul = (x, y) => [x[0] * y[0] - x[1] * y[1], x[0] * y[1] + x[1] * y[0]];
  const div = (x, y) => { const d = y[0] * y[0] + y[1] * y[1]; return [(x[0] * y[0] + x[1] * y[1]) / d, (x[1] * y[0] - x[0] * y[1]) / d]; };
  const ev = (z) => a.reduce((acc, c) => { const m = mul(acc, z); return [m[0] + c, m[1]]; }, [0, 0]);
  const R = 1 + Math.max(...a.slice(1).map(Math.abs));
  let z = Array.from({ length: n }, (_, k) => [R * Math.cos((2 * Math.PI * k) / n + 0.4), R * Math.sin((2 * Math.PI * k) / n + 0.4)]);
  for (let it = 0; it < 500; it++) {
    let moved = 0;
    z = z.map((zi, i) => {
      let den = [1, 0];
      z.forEach((zj, j) => { if (j !== i) den = mul(den, [zi[0] - zj[0], zi[1] - zj[1]]); });
      const step = div(ev(zi), den);
      moved = Math.max(moved, Math.hypot(...step));
      return [zi[0] - step[0], zi[1] - step[1]];
    });
    if (moved < 1e-13) break;
  }
  // Repeated roots converge slowly; replace each tight cluster by its mean.
  const used = new Array(n).fill(false);
  z = z.map((zi, i) => {
    if (used[i]) return null;
    const group = [];
    z.forEach((zj, j) => { if (!used[j] && Math.hypot(zi[0] - zj[0], zi[1] - zj[1]) < 2e-3) { used[j] = true; group.push(zj); } });
    const m = [group.reduce((s, g) => s + g[0], 0) / group.length, group.reduce((s, g) => s + g[1], 0) / group.length];
    return group.map(() => m);
  }).filter(Boolean).flat();
  // Clean up round-off: snap tiny imaginary parts and pair conjugates.
  return z.map(([re, im]) => [Math.abs(re) < 1e-10 ? 0 : re, Math.abs(im) < 1e-4 ? 0 : im])
    .sort((u, v) => u[0] - v[0] || v[1] - u[1]);
}

export const tf = (num, den) => ({ num: trim(num), den: trim(den) });
export const series = (g, h) => tf(polyMul(g.num, h.num), polyMul(g.den, h.den));
export const parallel = (g, h) => tf(polyAdd(polyMul(g.num, h.den), polyMul(h.num, g.den)), polyMul(g.den, h.den));
/** Negative feedback of g with h in the feedback path: g / (1 + g h). */
export const feedback = (g, h = tf([1], [1])) =>
  tf(polyMul(g.num, h.den), polyAdd(polyMul(g.den, h.den), polyMul(g.num, h.num)));
export const poles = (g) => roots(g.den);
export const zeros = (g) => roots(g.num);
/** G(0), the steady-state gain of a stable system for a unit step. */
export const dcGain = (g) => polyEval(g.num, 0) / polyEval(g.den, 0);

/**
 * Response of a proper transfer function to an input u(t) from rest,
 * using a controllable canonical state-space model and RK4.
 * Returns { t, y }.
 */
export function lsim(g, u, { tEnd = 10, dt = 0.002 } = {}) {
  const den = trim(g.den), lead = den[0];
  const n = den.length - 1;
  let num = trim(g.num);
  if (num.length > den.length) throw new Error("lsim needs a proper transfer function");
  const a = den.map((c) => c / lead);
  num = num.map((c) => c / lead);
  while (num.length < den.length) num.unshift(0);
  const d = num[0];
  // Strictly proper part: b(s) = num(s) - d a(s), degree n - 1.
  const b = num.map((c, i) => c - d * a[i]).slice(1);   // coefficients of s^(n-1) .. s^0
  const N = Math.max(2, Math.round(tEnd / dt) + 1);
  const t = new Float64Array(N), y = new Float64Array(N);
  // State x = [x1 .. xn], x1' = x2, ..., xn' = -a_n x1 - ... - a_1 xn + u; y = sum b_(n-i) x_i + d u.
  let x = new Array(n).fill(0);
  const f = (xs, uu) => {
    const out = new Array(n);
    for (let i = 0; i < n - 1; i++) out[i] = xs[i + 1];
    let acc = uu;
    for (let i = 0; i < n; i++) acc -= a[n - i] * xs[i];
    out[n - 1] = acc;
    return out;
  };
  const out = (xs, uu) => {
    let acc = d * uu;
    for (let i = 0; i < n; i++) acc += b[n - 1 - i] * xs[i];
    return acc;
  };
  // RK4 is unstable once dt times the fastest pole's speed passes about 2.8. For a stiff
  // system (a fast pole next to a slow one, which sets tEnd), step instead with the exact
  // zero-order-hold map x <- Phi x + Gam u, with Phi and Gam from one matrix exponential.
  const fastest = n ? Math.max(0, ...roots(den).map(([re, im]) => Math.hypot(re, im))) : 0;
  let zoh = null;
  if (n && fastest * dt > 1.5) {
    const M = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i < n - 1; i++) M[i][i + 1] = dt;
    for (let i = 0; i < n; i++) M[n - 1][i] = -a[n - i] * dt;
    M[n - 1][n] = dt;
    const E = expm(M);
    zoh = { Phi: E.slice(0, n).map((row) => row.slice(0, n)), Gam: E.slice(0, n).map((row) => row[n]) };
  }
  for (let k = 0; k < N; k++) {
    const tk = k * dt;
    t[k] = tk;
    y[k] = n ? out(x, u(tk)) : d * u(tk);
    if (!n || k === N - 1) continue;
    if (zoh) {
      const uk = u(tk + dt / 2);
      x = zoh.Phi.map((row, i) => row.reduce((s, v, j) => s + v * x[j], 0) + zoh.Gam[i] * uk);
      continue;
    }
    const add = (p, q, h) => p.map((v, i) => v + h * q[i]);
    const k1 = f(x, u(tk)), k2 = f(add(x, k1, dt / 2), u(tk + dt / 2));
    const k3 = f(add(x, k2, dt / 2), u(tk + dt / 2)), k4 = f(add(x, k3, dt), u(tk + dt));
    x = x.map((v, i) => v + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
  }
  return { t, y };
}

export const stepResponse = (g, opts) => lsim(g, () => 1, opts);

/** Matrix exponential by scaling and squaring with a Taylor series (small dense matrices). */
function expm(A) {
  const n = A.length;
  const mul = (P, Q) => P.map((row) => Q[0].map((_, j) => row.reduce((s, v, k) => s + v * Q[k][j], 0)));
  const norm = Math.max(...A.map((row) => row.reduce((s, v) => s + Math.abs(v), 0)));
  const sq = Math.max(0, Math.ceil(Math.log2(norm || 1)) + 1);
  const As = A.map((row) => row.map((v) => v / 2 ** sq));
  let E = As.map((row, i) => row.map((_, j) => (i === j ? 1 : 0)));
  let term = E;
  for (let k = 1; k <= 16; k++) {
    term = mul(term, As).map((row) => row.map((v) => v / k));
    E = E.map((row, i) => row.map((v, j) => v + term[i][j]));
  }
  for (let k = 0; k < sq; k++) E = mul(E, E);
  return E;
}

/**
 * Impulse response of a strictly proper transfer function from rest.
 * An impulse puts the controllable canonical state at x(0+) = [0, ..., 0, 1].
 */
export function impulseResponse(g, { tEnd = 10, dt = 0.002 } = {}) {
  const den = trim(g.den), num = trim(g.num);
  if (num.length >= den.length) throw new Error("impulseResponse needs a strictly proper transfer function");
  // The impulse response of N/D equals the step response of s N / D.
  return lsim(tf(polyMul(num, [1, 0]), den), () => 1, { tEnd, dt });
}

/** Text for a polynomial, such as "s² + 3s + 2". */
export function polyText(p, v = "s") {
  p = trim(p);
  const sup = ["", "", "²", "³", "⁴", "⁵", "⁶"];
  const n = p.length - 1;
  const fmtc = (c) => Number(Math.abs(c).toPrecision(3)).toString();
  const parts = [];
  p.forEach((c, i) => {
    const k = n - i;
    if (Math.abs(c) < 1e-12) return;
    const mag = Math.abs(c);
    const coef = k > 0 && Math.abs(mag - 1) < 1e-12 ? "" : fmtc(c);
    const term = k === 0 ? fmtc(c) : `${coef}${v}${sup[k] ?? "^" + k}`;
    parts.push({ neg: c < 0, term });
  });
  if (!parts.length) return "0";
  return parts.map((q, i) => (i === 0 ? (q.neg ? "−" : "") + q.term : (q.neg ? " − " : " + ") + q.term)).join("");
}

/** Text for a transfer function, such as "(s + 1)/(s² + 3s + 2)". */
export function tfText(g) {
  const wrap = (p) => (trim(p).filter((c) => Math.abs(c) > 1e-12).length > 1 ? `(${polyText(p)})` : polyText(p));
  const den = trim(g.den);
  if (den.length === 1 && Math.abs(den[0] - 1) < 1e-12) return polyText(g.num);
  return `${wrap(g.num)} / ${wrap(g.den)}`;
}
