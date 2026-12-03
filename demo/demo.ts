import "../src/tokens.css";
import "../src/kit.css";
import "./demo.css";
import { startSettings } from "../src/dom.ts";
import { el, mountSettings } from "../src/panel.ts";
import { mountFooter, mountMoreWorkshops, mountShelfMark, type ShelfSnapshot } from "../src/shelf.ts";
import { demoConfig } from "./config.ts";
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
  repository: "https://github.com/antonsoo/workshop-kit",
  sources: "https://github.com/antonsoo/workshop-kit#credits",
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
