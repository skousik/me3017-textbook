// Chapter 5 (State space): fly a drone through hoops with the arrow keys, and watch its state equation.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText } from "./me3017.js";
import { matrixHTML } from "./ch05.js";
import { svgBox, button, holdButton, controlRow, note, animator, keys, pathOf } from "./play.js";

/**
 * The drone near hover is a double integrator in each direction.
 * State z = (x, y, vx, vy), input u = (ux, uy) in m/s^2 from the arrow keys, and z' = A z + B u.
 */
export const DRONE = {
  a: 4, W: 40, H: 18, pad: 37, crash: 2.5, hoopR: 1.3, halfWidth: 1, touch: 0.25,
  hoops: [[9, 6], [17, 13], [24, 4], [31, 12]],
  A: [[0, 0, 1, 0], [0, 0, 0, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
  B: [[0, 0], [0, 0], [1, 0], [0, 1]],
};

/** z' = A z + B u, written out. */
export const droneDeriv = (z, u) => [z[2], z[3], u[0], u[1]];

/** One step of the double integrator, exact for a constant input over dt. */
export function droneStep(z, u, dt) {
  return [z[0] + z[2] * dt + 0.5 * u[0] * dt * dt, z[1] + z[3] * dt + 0.5 * u[1] * dt * dt, z[2] + u[0] * dt, z[3] + u[1] * dt];
}

export function hoopDemo({ width = 640, height = 300 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const { a, W, H, pad, crash, hoopR, halfWidth, touch, hoops, A, B } = DRONE;

  const svg = svgBox(width, height, "A drone flying through a course of hoops, seen from the side");
  svg.classList.add("me-panel");
  const S = 15, ox = 20, oy = height - 20;
  const X = (x) => ox + x * S, Y = (y) => oy - y * S;
  el("rect", { x: 0, y: 0, width, height, fill: C.white }, svg);
  el("rect", { x: 0, y: oy, width, height: height - oy, fill: C.gold_pale }, svg);
  el("line", { x1: 0, y1: oy, x2: width, y2: oy, stroke: C.gold_dark, "stroke-width": 2 }, svg);
  for (const [px, label] of [[3, "start"], [pad, "land"]]) {
    el("rect", { x: X(px - 1.4), y: oy - 4, width: 2.8 * S, height: 6, fill: C.gold, stroke: C.black, "stroke-width": 1 }, svg);
    sansText(svg, X(px), oy + 12, label, { anchor: "middle", size: 13, color: C.gray });
  }
  // Hoops, seen edge-on as rings on posts.
  const hoopNodes = hoops.map(([hx, hy], i) => {
    const g = el("g", {}, svg);
    el("line", { x1: X(hx), y1: Y(hy - hoopR), x2: X(hx), y2: oy, stroke: C.gray, "stroke-width": 3 }, g);
    const ring = el("ellipse", { cx: X(hx), cy: Y(hy), rx: 6, ry: hoopR * S, fill: "none", "stroke-width": 5 }, g);
    sansText(g, X(hx) + 12, Y(hy + hoopR) - 4, `${i + 1}`, { size: 14, color: C.gray, weight: 700 });
    return ring;
  });
  const trail = el("path", { fill: "none", stroke: C.blue, "stroke-width": 1.5, opacity: 0.6 }, svg);
  const best = el("path", { fill: "none", stroke: C.gray, "stroke-width": 1.2, "stroke-dasharray": "4,4" }, svg);

  // The drone and its thrust arrows.
  const drone = el("g", {}, svg);
  el("rect", { x: -16, y: -4, width: 32, height: 6, rx: 3, fill: C.navy }, drone);
  for (const sx of [-1, 1]) el("ellipse", { cx: sx * 16, cy: -7, rx: 10, ry: 2.5, fill: C.gray_light, stroke: C.black, "stroke-width": 1 }, drone);
  const thrust = {
    ArrowUp: el("path", { d: "M0,-12 V-30 M-5,-24 L0,-30 L5,-24", stroke: C.orange, "stroke-width": 3, fill: "none" }, drone),
    ArrowDown: el("path", { d: "M0,6 V24 M-5,18 L0,24 L5,18", stroke: C.orange, "stroke-width": 3, fill: "none" }, drone),
    ArrowLeft: el("path", { d: "M-20,0 H-38 M-32,-5 L-38,0 L-32,5", stroke: C.orange, "stroke-width": 3, fill: "none" }, drone),
    ArrowRight: el("path", { d: "M20,0 H38 M32,-5 L38,0 L32,5", stroke: C.orange, "stroke-width": 3, fill: "none" }, drone),
  };
  const status = sansText(svg, width - 14, 20, "", { anchor: "end", size: 16, weight: 700 });
  const banner = sansText(svg, width / 2, 150, "", { anchor: "middle", size: 28, weight: 700, color: C.correct });
  for (const [k, v] of [["stroke", C.white], ["stroke-width", 6], ["paint-order", "stroke"], ["stroke-linejoin", "round"]]) banner.setAttribute(k, v);
  const timeText = sansText(svg, 14, 20, "", { size: 15, color: C.black });

  // The state equation, live.
  const eq = document.createElement("div");
  eq.className = "me-readout";
  eq.style.overflowX = "auto";

  const row = controlRow(root);
  button(row, "Restart", () => restart());
  note(row, "Hold the arrow buttons, or click the scene and use the arrow keys. The arrows accelerate the drone up/down and left/right.");

  // Arrow keys and the on-screen pad both feed the same input.
  const press = () => { if (!started && !done) started = true; go(); };
  const held = keys(root, press);
  const padKeys = new Set();
  const padRow = controlRow(root);
  const grid = document.createElement("div");
  grid.className = "me-play-pad";
  padRow.appendChild(grid);
  for (const [k, label, cls, name] of [["ArrowUp", "▲", "me-pad-up", "up"], ["ArrowLeft", "◀", "me-pad-left", "left"], ["ArrowDown", "▼", "me-pad-down", "down"], ["ArrowRight", "▶", "me-pad-right", "right"]]) {
    const b = holdButton(grid, label, (down) => { if (down) { padKeys.add(k); press(); } else padKeys.delete(k); });
    b.classList.add(cls);
    b.setAttribute("aria-label", `accelerate ${name}`);
  }
  const isDown = (k) => held.has(k) || padKeys.has(k);
  let z, t, started, done, next, path, bestPath = null, bestTime = Infinity, lastEq = 0;

  function restart() {
    z = [3, 0, 0, 0]; t = 0; started = false; done = false; next = 0; path = [[3, 0]];
    banner.textContent = "";
    status.textContent = "Fly through hoop 1."; status.setAttribute("fill", C.black);
    draw(true);
  }

  const input = () => [
    (isDown("ArrowRight") ? a : 0) - (isDown("ArrowLeft") ? a : 0),
    (isDown("ArrowUp") ? a : 0) - (isDown("ArrowDown") ? a : 0),
  ];

  function draw(forceEq = false) {
    drone.setAttribute("transform", `translate(${X(z[0]).toFixed(1)},${Y(z[1]).toFixed(1)})`);
    for (const [k, node] of Object.entries(thrust)) node.style.display = isDown(k) && !done ? "" : "none";
    hoopNodes.forEach((ring, i) => ring.setAttribute("stroke", i < next ? C.correct : i === next ? C.gold : C.gray_light));
    trail.setAttribute("d", pathOf(path, X, Y));
    best.setAttribute("d", bestPath ? pathOf(bestPath, X, Y) : "");
    timeText.textContent = `time ${t.toFixed(1)} s${bestTime < Infinity ? `, best ${bestTime.toFixed(1)} s` : ""}`;
    // Rewrite the equation about ten times a second.
    if (forceEq || t - lastEq > 0.1 || t < lastEq) {
      lastEq = t;
      const u = done ? [0, 0] : input();
      const hot = (v) => (v !== 0 ? `<b style="color:${C.orange}">${v}</b>` : "0");
      eq.innerHTML = `<i>ż</i> = <i>Az</i> + <i>Bu</i>: ${matrixHTML(droneDeriv(z, u), { digits: 2 })} = ${matrixHTML(A)} ${matrixHTML(z, { digits: 2 })} + ${matrixHTML(B)} ${matrixHTML(u.map(hot))}`
        + `<br><span style="font-size:0.85em;color:${C.gray}">state <i>z</i> = (<i>x</i>, <i>y</i>, <i>v<sub>x</sub></i>, <i>v<sub>y</sub></i>) in m and m/s; input <i>u</i> in m/s² from the arrows</span>`;
    }
  }

  function finish(text, color, win) {
    done = true;
    status.textContent = text; status.setAttribute("fill", color);
    if (win) {
      banner.textContent = t < bestTime && bestTime < Infinity ? `New best: ${t.toFixed(1)} s!` : "Safe landing!";
      if (t < bestTime) { bestTime = t; bestPath = path.slice(); }
    }
    draw(true);
  }

  const go = animator(svg, (dt) => {
    if (done || !started) { draw(); return (held.size > 0 || padKeys.size > 0) && !done; }
    const sub = 0.005;
    for (let k = 0; k < Math.round(dt / sub) && !done; k++) {
      const prev = z;
      z = droneStep(z, input(), sub);
      t += sub;
      // Hoops: pass through the next one by crossing its x within its radius.
      if (next < hoops.length) {
        const [hx, hy] = hoops[next];
        if ((prev[0] - hx) * (z[0] - hx) <= 0 && prev[0] !== z[0]) {
          if (Math.abs(z[1] - hy) < hoopR) next++;
          else if (Math.abs(z[1] - hy) < hoopR + 0.4) { finish(`Clipped hoop ${next + 1}!`, C.orange, false); }
        }
      }
      // The post of any hoop, from the ground to the bottom of its ring.
      const post = hoops.findIndex(([hx, hy]) => Math.abs(z[0] - hx) < halfWidth && z[1] < hy - hoopR - 0.1);
      if (post >= 0 && !done) finish(`Hit the pole of hoop ${post + 1}!`, C.orange, false);
      if (done) break;
      // Walls and ceiling stop the drone; the ground ends the flight.
      if (z[0] < 0.5 || z[0] > W - 0.5) { z = [Math.max(0.5, Math.min(W - 0.5, z[0])), z[1], 0, z[3]]; }
      if (z[1] > H - 0.5) z = [z[0], H - 0.5, z[2], 0];
      const speed = Math.hypot(z[2], z[3]), overPad = Math.abs(z[0] - pad) < 1.4 + halfWidth / 2;
      // Slow flight just above the pad counts as a landing, since there is no gravity to pull the drone down.
      if (next === hoops.length && overPad && z[1] < touch && z[3] <= 0 && speed <= crash) {
        z = [z[0], 0, 0, 0];
        finish(`Landed in ${t.toFixed(1)} s!`, C.correct, true);
      } else if (z[1] < 0) {
        if (speed > crash) finish(`Crashed at ${speed.toFixed(1)} m/s!`, C.orange, false);
        else z = [z[0], 0, 0, 0]; // a gentle touchdown anywhere else just stops the drone
      }
      const last = path[path.length - 1];
      if (Math.hypot(z[0] - last[0], z[1] - last[1]) > 0.15) path.push([z[0], z[1]]);
    }
    if (next === hoops.length && !done) { status.textContent = "Now land on the pad."; status.setAttribute("fill", C.gold_dark); }
    else if (!done) { status.textContent = `Fly through hoop ${next + 1}.`; status.setAttribute("fill", C.black); }
    draw();
    return !done;
  });

  root.append(svg, padRow, eq); // the pad sits under the scene, within reach of a thumb
  restart();
  return root;
}
