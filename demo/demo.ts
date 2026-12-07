import "../src/tokens.css";
import "../src/kit.css";
import "./demo.css";
import { startSettings } from "../src/dom";
import { draggable, draggablePoint } from "../src/drag";
import { spring } from "../src/motion";
import { el, mountSettings } from "../src/panel";
import { mountFooter, mountMoreWorkshops, mountShelfMark, type ShelfSnapshot } from "../src/shelf";
import { circleTrack, lineTrack, turnTrack } from "../src/track";
import { demoConfig } from "./config";
import shelfData from "./shelf.json";

const shelf = shelfData as ShelfSnapshot;
const byId = (id: string) => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found;
};

const kit = startSettings(demoConfig);
mountSettings(byId("settings-host"), kit);
mountShelfMark(byId("shelf-mark"), shelf);
mountMoreWorkshops(byId("more"), shelf);
mountFooter(byId("footer"), shelf, {
  licence: "MIT",
  repository: "https://github.com/anthonymerx/workshop-kit",
  sources: "https://github.com/anthonymerx/workshop-kit#credits",
  language: "Ancient Greek",
});

const GREEK: Record<string, string> = { "side-a": "δʹ", "side-b": "γʹ", "side-c": "εʹ" };
const ARABIC: Record<string, string> = { "side-a": "4", "side-b": "3", "side-c": "5" };
const tokens = ["ground", "surface", "ink", "muted", "rule", "accent", "positive", "warning", "focus"];
byId("tokens").replaceChildren(
  ...tokens.map((name) =>
    el(
      "li",
      {},
      el("span", { class: `demo-chip demo-chip-${name}`, "aria-hidden": "true" }),
      el("code", {}, `--kit-${name}`),
    ),
  ),
);

const render = () => {
  const numerals = kit.store.get().options.numerals === "greek" ? GREEK : ARABIC;
  for (const [id, text] of Object.entries(numerals)) byId(id).textContent = text;
};
kit.onApply(render);
render();

let audio: AudioContext | undefined;
byId("tone").addEventListener("click", () => {
  const { sound, volume } = kit.store.get();
  const status = byId("tone-status");
  if (!sound) {
    status.textContent = "Sound is off in Settings.";
    return;
  }
  audio ??= new AudioContext();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = 440;
  gain.gain.setValueAtTime(0.2 * volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.6);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.6);
  status.textContent = `Played A4 at ${Math.round(volume * 100)}% volume.`;
});

// Direct manipulation: three draggables over a drawing that is rebuilt on every change.
const drag = { length: 4, angle: 60, point: { x: 600, y: 130 }, turn: 30 };
const LINE = { a: { x: 40, y: 190 }, b: { x: 260, y: 190 } };
const CIRCLE = { c: { x: 390, y: 130 }, r: 80 };
const REGION = { x: 520, y: 50, width: 160, height: 160 };
const drawDrag = () => {
  const end = { x: LINE.a.x + (drag.length / 10) * (LINE.b.x - LINE.a.x), y: LINE.a.y };
  const rad = (drag.angle * Math.PI) / 180;
  const hand = { x: CIRCLE.c.x + CIRCLE.r * Math.cos(rad), y: CIRCLE.c.y + CIRCLE.r * Math.sin(rad) };
  byId("drag-figure").innerHTML =
    `<svg viewBox="0 0 720 240" role="img" aria-label="A rod, a dial hand and a free point">
<line class="guide" x1="${LINE.a.x}" y1="${LINE.a.y}" x2="${LINE.b.x}" y2="${LINE.b.y}"/>
<line class="rod" x1="${LINE.a.x}" y1="${LINE.a.y}" x2="${end.x}" y2="${end.y}"/>
<circle class="mark" cx="${end.x}" cy="${end.y}" r="6"/>
<line class="tick" x1="${LINE.a.x + 110}" y1="${LINE.a.y - 8}" x2="${LINE.a.x + 110}" y2="${LINE.a.y + 8}"/>
<circle class="guide" cx="${CIRCLE.c.x}" cy="${CIRCLE.c.y}" r="${CIRCLE.r}"/>
<line class="rod" x1="${CIRCLE.c.x}" y1="${CIRCLE.c.y}" x2="${hand.x}" y2="${hand.y}"/>
<circle class="mark" cx="${hand.x}" cy="${hand.y}" r="6"/>
<rect class="guide" x="${REGION.x}" y="${REGION.y}" width="${REGION.width}" height="${REGION.height}"/>
<circle class="mark" cx="${drag.point.x}" cy="${drag.point.y}" r="6"/>
</svg>`;
  byId("drag-readout").textContent =
    `Rod ${drag.length} units; hand ${drag.angle}°; point (${drag.point.x}, ${drag.point.y})`;
};
drawDrag();
const dragSvg = () => byId("drag-figure").querySelector("svg");
draggable(byId("drag-host"), {
  track: lineTrack(LINE.a, LINE.b, 0, 10, 0.5),
  value: drag.length,
  label: "Rod length",
  space: dragSvg,
  snaps: [5],
  detent: 0.4,
  valueText: (v) => `${v} units`,
  onInput: (v) => {
    drag.length = v;
    drawDrag();
  },
});
draggable(byId("drag-host"), {
  track: circleTrack(CIRCLE.c, CIRCLE.r, 0, 360, 5),
  value: drag.angle,
  label: "Dial hand",
  space: dragSvg,
  valueText: (v) => `${v} degrees`,
  onInput: (v) => {
    drag.angle = v;
    drawDrag();
  },
});
draggablePoint(byId("drag-host"), {
  region: REGION,
  value: drag.point,
  step: 4,
  label: "Free point",
  space: dragSvg,
  valueText: (p) => `x ${p.x}, y ${p.y}`,
  onInput: (p) => {
    drag.point = p;
    drawDrag();
  },
});

// A block that turns: drag anywhere on it, or use the grip.
const drawTurn = () => {
  const r = (drag.turn * Math.PI) / 180;
  const corners = [0, 90, 180, 270].map((d) => {
    const a = r + (d * Math.PI) / 180;
    return { x: 180 + 70 * Math.cos(a), y: 70 + 26 * Math.sin(a) };
  });
  const top = corners.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const bottom = corners.map((p) => `${p.x.toFixed(1)},${(p.y + 70).toFixed(1)}`).join(" ");
  const sides = corners
    .map(
      (p) =>
        `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${p.x.toFixed(1)}" y2="${(p.y + 70).toFixed(1)}"/>`,
    )
    .join("");
  byId("turn-figure").innerHTML =
    `<svg viewBox="0 0 360 190" role="img" aria-label="A block turned ${drag.turn} degrees"><g class="block"><polygon points="${bottom}"/>${sides}<polygon points="${top}"/></g></svg>`;
};
drawTurn();
draggable(byId("turn-host"), {
  track: turnTrack(0, 360, 1, 0.5, true),
  value: drag.turn,
  label: "Turn the block",
  surface: () => byId("turn-figure"),
  anchor: () => {
    const box = byId("turn-figure").getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.bottom - 6 };
  },
  knobClass: "kit-knob-turn",
  valueText: (v) => `${v} degrees`,
  onInput: (v) => {
    drag.turn = v;
    drawTurn();
  },
});

byId("settle").addEventListener("click", () => {
  const weight = byId("settle-weight");
  const from = Number(weight.getAttribute("cx")) > 200 ? 320 : 40;
  void spring({ from, to: from === 40 ? 320 : 40, onUpdate: (x) => weight.setAttribute("cx", x.toFixed(2)) });
});
