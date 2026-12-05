// Shared helpers for the playable demos that open each chapter.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { el } from "./me3017.js";

/** A responsive <svg> with a fixed viewBox and an accessible title. */
export function svgBox(width, height, title) {
  const svg = el("svg", { width: "100%", viewBox: `0 0 ${width} ${height}`, role: "img" });
  svg.style.display = "block";
  svg.style.maxWidth = `${width}px`;
  svg.style.userSelect = "none";
  el("title", {}, svg).textContent = title;
  return svg;
}

/** Point in SVG user units under a pointer event. */
export function svgPoint(svg, ev) {
  const p = svg.createSVGPoint();
  p.x = ev.clientX; p.y = ev.clientY;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}

export function button(parent, text, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "me-play-btn";
  b.textContent = text;
  b.addEventListener("click", onClick);
  parent.appendChild(b);
  return b;
}

/**
 * A button that acts while it is held, for a mouse or a finger.
 * onChange(true) fires on press and onChange(false) on release. The press stays
 * held if the finger slides off the button, and a long press does not open the
 * text-selection menu.
 */
export function holdButton(parent, text, onChange) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "me-play-btn me-play-hold";
  b.textContent = text;
  let down = false;
  const release = () => {
    if (!down) return;
    down = false;
    b.classList.remove("me-play-held");
    onChange(false);
  };
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (e.button > 0) return;
    try { b.setPointerCapture(e.pointerId); } catch { /* a pointer the browser no longer tracks */ }
    down = true;
    b.classList.add("me-play-held");
    onChange(true);
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(ev, release);
  b.addEventListener("contextmenu", (e) => e.preventDefault());
  parent.appendChild(b);
  return b;
}

export function controlRow(root) {
  const row = document.createElement("div");
  row.className = "me-play-row";
  root.appendChild(row);
  return row;
}

export function note(parent, text) {
  const s = document.createElement("span");
  s.className = "me-play-note";
  s.textContent = text;
  parent.appendChild(s);
  return s;
}

export function checkbox(parent, text, checked = false, onChange = () => {}) {
  const lab = document.createElement("label");
  lab.className = "me-play-check";
  const box = document.createElement("input");
  box.type = "checkbox";
  box.checked = checked;
  box.addEventListener("change", () => onChange(box.checked));
  lab.append(box, ` ${text}`);
  parent.appendChild(lab);
  return box;
}

/**
 * A labeled range slider with a live value readout.
 * Returns the <input>; read .valueAsNumber, and onInput fires on every move.
 */
export function slider(parent, text, { min, max, step, value, format = (v) => String(v), onInput = () => {} }) {
  const lab = document.createElement("label");
  lab.className = "me-play-slider";
  const name = document.createElement("span");
  name.textContent = text;
  const input = document.createElement("input");
  Object.assign(input, { type: "range", min, max, step, value });
  const out = document.createElement("span");
  out.className = "me-play-value";
  const sync = () => { out.textContent = format(input.valueAsNumber); };
  input.addEventListener("input", () => { sync(); onInput(input.valueAsNumber); });
  sync();
  lab.append(name, input, out);
  parent.appendChild(lab);
  input.set = (v) => { input.value = v; sync(); };
  return input;
}

/**
 * A requestAnimationFrame loop that runs step(dt) while step returns true,
 * and pauses while the figure is off screen or hidden. Returns start().
 */
export function animator(node, step) {
  let running = false, last = 0, visible = true;
  const frame = (now) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible) { running = false; return; }
    if (step(dt)) requestAnimationFrame(frame);
    else running = false;
  };
  const start = () => {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
      if (visible) start();
    }).observe(node);
  }
  return start;
}

/**
 * Track which keys are held while the pointer is over (or focus is inside) root.
 * Returns a Set of held key names (e.g. "ArrowUp", " "). Arrow keys and space
 * do not scroll the page while root has focus.
 */
export function keys(root, onDown = () => {}) {
  const held = new Set();
  root.tabIndex = 0;
  root.classList.add("me-play-focus");
  const grab = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "];
  root.addEventListener("keydown", (e) => {
    if (grab.includes(e.key)) e.preventDefault();
    if (!held.has(e.key)) onDown(e.key);
    held.add(e.key);
  });
  root.addEventListener("keyup", (e) => held.delete(e.key));
  root.addEventListener("blur", () => held.clear());
  root.addEventListener("pointerdown", () => root.focus({ preventScroll: true }));
  return held;
}

/** A polyline path string from points in world units, through the maps X and Y. */
export function pathOf(pts, X, Y) {
  return pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("");
}
