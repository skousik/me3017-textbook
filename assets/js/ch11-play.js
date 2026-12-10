// Chapter 11 (Thermal and Fluid Systems): keep a house warm through a cold night by switching its furnace.
// Every color comes from palette.js through me3017.js. Do not write hex colors here.

import { C, el, sansText } from "./me3017.js";
import { svgBox, button, controlRow, note, checkbox, animator, pathOf, keys } from "./play.js";

/**
 * Two-node house (SI units). The air and furniture (Ca) exchange heat with the walls (Cw) through R1,
 * the walls lose heat to the outdoors through R2, and leaks and windows lose heat from the air through Rl.
 */
export const HOUSE = { Ca: 4e6, Cw: 2e7, R1: 1 / 1500, R2: 1 / 150, Rl: 1 / 60, qMax: 8000, night: 12 * 3600, lo: 19, hi: 22 };

/** Outdoor temperature (deg C) at time t (s) after 6 pm: a steady fall, and a cold front around 1 am. */
export function outdoor(t) {
  const h = t / 3600;
  return 4 - (10 * h) / 12 - 5 / (1 + Math.exp(-(h - 7) / 0.4));
}

export const houseState = () => ({ t: 0, th: 20, tw: 18, on: false, inBand: 0, energy: 0 });

/** One step of dt seconds. The furnace is on or off. */
export function houseStep(s, on, dt) {
  const { Ca, Cw, R1, R2, Rl, qMax, lo, hi } = HOUSE;
  const to = outdoor(s.t);
  const q = on ? qMax : 0;
  const dth = (q - (s.th - s.tw) / R1 - (s.th - to) / Rl) / Ca;
  const dtw = ((s.th - s.tw) / R1 - (s.tw - to) / R2) / Cw;
  s.th += dth * dt;
  s.tw += dtw * dt;
  if (s.th >= lo && s.th <= hi) s.inBand += dt;
  s.energy += (q * dt) / 3.6e6;   // kWh
  s.on = on;
  s.t += dt;
  return s;
}

/** The whole night under a thermostat that turns on below lo + 1 and off above hi - 1, for comparison. */
export function thermostatNight({ dt = 10 } = {}) {
  const s = houseState();
  let on = false;
  while (s.t < HOUSE.night) {
    if (s.th < HOUSE.lo + 1) on = true;
    else if (s.th > HOUSE.hi - 1) on = false;
    houseStep(s, on, dt);
  }
  return { share: s.inBand / HOUSE.night, energy: s.energy };
}

/** Color of a room at temperature th: blue when cold, cream when comfortable, orange when hot. */
function roomColor(th) {
  if (th < HOUSE.lo) return { fill: C.blue, op: Math.min(0.55, 0.12 + 0.09 * (HOUSE.lo - th)) };
  if (th > HOUSE.hi) return { fill: C.orange, op: Math.min(0.55, 0.12 + 0.09 * (th - HOUSE.hi)) };
  return { fill: C.gold_light, op: 0.6 };
}

const clockText = (t) => {
  const m = Math.floor((18 * 60 + t / 60) % (24 * 60));
  const hh = Math.floor(m / 60), mm = m % 60;
  const h12 = ((hh + 11) % 12) + 1;
  return `${h12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "am" : "pm"}`;
};

export function houseNightDemo({ width = 640, height = 320 } = {}) {
  const root = document.createElement("div");
  root.className = "me-play";
  const SPEED = 480;   // the 12-hour night lasts 90 s
  const best = thermostatNight();

  const svg = svgBox(width, height, "A house on a cold night, with a furnace in the basement that the reader switches on and off");
  svg.classList.add("me-light-scene");   // a night sky in both themes
  const ground = height - 40;
  el("rect", { x: 0, y: 0, width, height: ground, fill: C.navy }, svg);
  el("rect", { x: 0, y: ground, width, height: height - ground, fill: C.gray, opacity: 0.5 }, svg);
  el("circle", { cx: 186, cy: 112, r: 16, fill: C.cream, opacity: 0.9 }, svg);
  for (let k = 0; k < 18; k++) el("circle", { cx: (k * 137) % width, cy: 12 + ((k * 53) % 90), r: 1.2, fill: C.white, opacity: 0.6 }, svg);

  // House: two rooms upstairs, a basement with the furnace below the ground line.
  const hx = 230, hw = 210, hTop = 122, floor = ground;
  el("path", { d: `M${hx - 14},${hTop} L${hx + hw / 2},${hTop - 58} L${hx + hw + 14},${hTop} Z`, fill: C.gold_dark, stroke: C.black, "stroke-width": 1.5 }, svg);
  const wall = el("rect", { x: hx, y: hTop, width: hw, height: floor - hTop, fill: C.cream, stroke: C.black, "stroke-width": 6 }, svg);
  const room = el("rect", { x: hx + 3, y: hTop + 3, width: hw - 6, height: floor - hTop - 6 }, svg);
  el("rect", { x: hx + 20, y: hTop + 22, width: 46, height: 34, fill: C.navy, stroke: C.black, "stroke-width": 1.5 }, svg);
  el("rect", { x: hx + hw - 66, y: hTop + 22, width: 46, height: 34, fill: C.navy, stroke: C.black, "stroke-width": 1.5 }, svg);
  // Basement furnace with a flame.
  const bTop = ground + 2;
  el("rect", { x: hx, y: bTop, width: hw, height: height - bTop - 2, fill: C.gray_light, stroke: C.black, "stroke-width": 1.5 }, svg);
  el("rect", { x: hx + hw / 2 - 26, y: bTop + 4, width: 52, height: height - bTop - 10, rx: 3, fill: C.gray, stroke: C.black, "stroke-width": 1 }, svg);
  const flame = el("path", { d: `M${hx + hw / 2},${bTop + 8} q10,12 0,26 q-10,-14 0,-26 Z`, fill: C.buzz_gold, stroke: C.orange, "stroke-width": 1.5 }, svg);
  // Warm-air arrows from the furnace up into the rooms.
  const warm = el("g", { stroke: C.orange, "stroke-width": 2.5, fill: "none", "stroke-linecap": "round" }, svg);
  for (const x of [hx + 40, hx + hw - 40]) el("path", { d: `M${x},${floor - 6} q6,-14 0,-28 q-6,-14 0,-28`, opacity: 0.8 }, warm);
  // Heat leaking out through the walls: arrows whose width follows the loss.
  const leakL = el("line", { stroke: C.blue, "stroke-linecap": "round" }, svg);
  const leakR = el("line", { stroke: C.blue, "stroke-linecap": "round" }, svg);

  const inside = sansText(svg, hx + hw / 2, hTop + 90, "", { anchor: "middle", size: 22, weight: 700, color: C.navy });
  const wallTxt = sansText(svg, hx + hw / 2, hTop + 116, "", { anchor: "middle", size: 12.5, color: C.navy });
  const clockT = sansText(svg, 12, 20, "", { size: 16, color: C.white, weight: 700 });
  const outT = sansText(svg, 12, 44, "", { size: 15, color: C.white });
  const energyT = sansText(svg, 12, 66, "", { size: 15, color: C.white });
  const status = sansText(svg, width - 12, 20, "", { anchor: "end", size: 16, weight: 700 });
  const bandT = sansText(svg, width - 12, 44, "", { anchor: "end", size: 13, color: C.white });
  const bandT2 = sansText(svg, width - 12, 64, "", { anchor: "end", size: 13, color: C.white });
  const furnT = sansText(svg, hx + hw / 2 + 36, bTop + 24, "", { size: 12.5, color: C.black, weight: 700 });

  // Chart of the whole night: comfort band, outdoor, wall, and indoor temperatures.
  const plot = svgBox(width, 180, "Indoor, wall, and outdoor temperatures over the night, with the comfort band shaded");
  const px0 = 54, px1 = width - 70, py0 = 12, py1 = 140, tLo = -14, tHi = 26;
  const PX = (t) => px0 + ((px1 - px0) * t) / HOUSE.night;
  const PY = (v) => py1 - ((py1 - py0) * (Math.max(tLo, Math.min(tHi, v)) - tLo)) / (tHi - tLo);
  el("rect", { x: px0, y: PY(HOUSE.hi), width: px1 - px0, height: PY(HOUSE.lo) - PY(HOUSE.hi), fill: C.gold_light, opacity: 0.7 }, plot);
  for (const v of [-10, 0, 10, 20]) {
    el("line", { x1: px0, y1: PY(v), x2: px1, y2: PY(v), stroke: C.gray_light, "stroke-width": 1 }, plot);
    sansText(plot, px0 - 6, PY(v), `${v}`, { anchor: "end", size: 12, color: C.gray });
  }
  for (let h = 0; h <= 12; h += 3) sansText(plot, PX(h * 3600), py1 + 14, clockText(h * 3600), { anchor: "middle", size: 12, color: C.gray });
  el("text", { x: 14, y: (py0 + py1) / 2, transform: `rotate(-90 14 ${(py0 + py1) / 2})`, "text-anchor": "middle", "font-size": 12, fill: C.gray, "font-family": "Roboto, sans-serif" }, plot).textContent = "temperature (°C)";
  const outPts = [];
  for (let t = 0; t <= HOUSE.night; t += 600) outPts.push([t, outdoor(t)]);
  el("path", { d: pathOf(outPts, PX, PY), fill: "none", stroke: C.purple, "stroke-width": 2 }, plot);
  sansText(plot, px1 + 6, PY(outdoor(HOUSE.night)), "outdoors", { size: 12, color: C.purple });
  sansText(plot, px1 + 6, PY((HOUSE.lo + HOUSE.hi) / 2), "comfort", { size: 12, color: C.gold_dark });
  const wLine = el("path", { fill: "none", stroke: C.gray, "stroke-width": 1.5, "stroke-dasharray": "5,4" }, plot);
  const aLine = el("path", { fill: "none", stroke: C.orange, "stroke-width": 2.5 }, plot);
  const onBar = el("g", {}, plot);
  sansText(plot, px0, py1 + 32, "orange: indoor air · dashed: walls · gold ticks: furnace on", { size: 12, color: C.gray });

  // Controls.
  const row = controlRow(root);
  const startB = button(row, "Start the night", () => reset(true));
  const furnB = button(row, "Furnace off", () => { if (!auto.checked) furnace = !furnace; });
  const auto = checkbox(row, "let a thermostat switch it", false, () => {});
  const row2 = controlRow(root);
  note(row2, `Keep the indoor air between ${HOUSE.lo} and ${HOUSE.hi} °C from 6 pm to 6 am. Click the furnace button, or press the space bar, to switch the furnace. The night lasts 90 seconds.`);

  let s = houseState(), furnace = false, running = false, done = false, aPts = [], wPts = [], lastTick = -1;
  keys(root, (k) => { if (k === " " && running && !auto.checked) furnace = !furnace; });

  function reset(start) {
    s = houseState(); furnace = false; done = false; aPts = [[0, s.th]]; wPts = [[0, s.tw]]; lastTick = -1;
    onBar.replaceChildren();
    running = start;
    if (start) startB.textContent = "Restart";
    go();
  }

  function draw() {
    const to = outdoor(s.t);
    const rc = roomColor(s.th);
    room.setAttribute("fill", rc.fill); room.setAttribute("fill-opacity", rc.op);
    wall.setAttribute("stroke", s.tw < HOUSE.lo - 2 ? C.blue : C.black);
    flame.setAttribute("visibility", s.on ? "visible" : "hidden");
    warm.setAttribute("visibility", s.on ? "visible" : "hidden");
    furnT.textContent = s.on ? "ON" : "off";
    const loss = (s.th - to) / HOUSE.Rl + (s.tw - to) / HOUSE.R2;
    const w = Math.max(0.5, Math.min(9, loss / 600));
    for (const [line, x0, x1] of [[leakL, hx - 6, hx - 46], [leakR, hx + hw + 6, hx + hw + 46]]) {
      line.setAttribute("x1", x0); line.setAttribute("x2", x1);
      line.setAttribute("y1", hTop + 70); line.setAttribute("y2", hTop + 70);
      line.setAttribute("stroke-width", w.toFixed(1));
    }
    inside.textContent = `${s.th.toFixed(1)} °C`;
    wallTxt.textContent = `walls ${s.tw.toFixed(1)} °C`;
    clockT.textContent = clockText(s.t);
    outT.textContent = `outdoors ${to.toFixed(1)} °C`;
    energyT.textContent = `furnace used ${s.energy.toFixed(1)} kWh`;
    const share = s.t > 0 ? Math.round((100 * s.inBand) / s.t) : 100;
    bandT.textContent = `comfortable ${share}% of the night so far`;
    bandT2.textContent = "";
    if (done) {
      const mine = Math.round((100 * s.inBand) / HOUSE.night);
      status.textContent = "Morning!";
      status.setAttribute("fill", C.gold);
      bandT.textContent = `you: comfortable ${mine}% of the night, ${s.energy.toFixed(0)} kWh`;
      bandT2.textContent = `thermostat (${HOUSE.lo + 1} to ${HOUSE.hi - 1} °C): ${Math.round(100 * best.share)}%, ${best.energy.toFixed(0)} kWh`;
    } else if (!running) { status.textContent = "Press Start the night"; status.setAttribute("fill", C.white); }
    else if (s.th < HOUSE.lo) { status.textContent = "Too cold"; status.setAttribute("fill", C.gold_light); }
    else if (s.th > HOUSE.hi) { status.textContent = "Too warm"; status.setAttribute("fill", C.orange); }
    else { status.textContent = "Comfortable"; status.setAttribute("fill", C.gold); }
    furnB.textContent = auto.checked ? "Thermostat in charge" : furnace ? "Furnace on" : "Furnace off";
    furnB.classList.toggle("me-play-on", s.on);
    aLine.setAttribute("d", pathOf(aPts, PX, PY));
    wLine.setAttribute("d", pathOf(wPts, PX, PY));
  }

  const go = animator(svg, (dt) => {
    if (running && !done) {
      const steps = Math.max(1, Math.round((dt * SPEED) / 10));
      const h = (dt * SPEED) / steps;
      for (let k = 0; k < steps && s.t < HOUSE.night; k++) {
        if (auto.checked) {
          if (s.th < HOUSE.lo + 1) furnace = true;
          else if (s.th > HOUSE.hi - 1) furnace = false;
        }
        houseStep(s, furnace, h);
      }
      const tick = Math.floor(s.t / 300);
      if (tick !== lastTick) {
        lastTick = tick;
        aPts.push([s.t, s.th]); wPts.push([s.t, s.tw]);
        if (s.on) el("rect", { x: PX(s.t) - 1, y: py1 - 6, width: Math.max(1.5, PX(300) - PX(0)), height: 6, fill: C.gold }, onBar);
      }
      if (s.t >= HOUSE.night) { done = true; running = false; }
    }
    draw();
    return running;
  });

  reset(false);
  root.append(svg, plot);
  return root;
}
