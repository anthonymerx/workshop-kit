import assert from "node:assert/strict";
import { test } from "node:test";
import {
  attributes,
  createStore,
  defaults,
  type KeyValueStorage,
  type KitConfig,
  load,
  resolve,
  sanitize,
  save,
  storageKey,
  themesOf,
} from "../src/settings.ts";

const config: KitConfig = {
  workshop: "testshop",
  themes: [
    { id: "bronze", label: "Bronze", scheme: "dark" },
    { id: "light", label: "Not allowed to replace Light", scheme: "dark" },
    { id: "Bad Id", label: "Invalid", scheme: "light" },
  ],
  reading: [
    { id: "original", label: "Chinese" },
    { id: "translation", label: "English" },
  ],
  typeface: { standard: "Serif", alternative: "Sans" },
  options: [
    { id: "grid", label: "Grid", type: "toggle", default: true },
    {
      id: "units",
      label: "Units",
      type: "choice",
      default: "bu",
      choices: [
        { value: "bu", label: "bu" },
        { value: "m", label: "metres" },
      ],
    },
  ],
};

class MemoryStorage implements KeyValueStorage {
  readonly map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

const light = { dark: false, reducedMotion: false };
const dark = { dark: true, reducedMotion: true };

test("the storage key is namespaced by workshop and versioned", () => {
  assert.equal(storageKey("haidao"), "officina:haidao:settings:v1");
});

test("registered themes join Light and Dark, but cannot replace them or use invalid ids", () => {
  assert.deepEqual(
    themesOf(config).map((theme) => [theme.id, theme.scheme]),
    [
      ["light", "light"],
      ["dark", "dark"],
      ["bronze", "dark"],
    ],
  );
});

test("defaults follow the device and show every layer", () => {
  const base = defaults(config);
  assert.equal(base.theme, "system");
  assert.equal(base.motion, "system");
  assert.equal(base.text, 1);
  assert.deepEqual(base.hidden, []);
  assert.deepEqual(base.options, { grid: true, units: "bu" });
});

test("sanitize keeps valid values and replaces everything else with defaults", () => {
  const s = sanitize(
    {
      theme: "bronze",
      text: 3,
      labels: 9,
      hidden: ["translation", "transliteration", "nonsense"],
      typeface: "alternative",
      motion: "reduced",
      sound: "yes",
      volume: 7,
      options: { grid: "no", units: "m", extra: 1 },
    },
    config,
  );
  assert.equal(s.theme, "bronze");
  assert.equal(s.text, 3);
  assert.equal(s.labels, 1, "an out-of-range step falls back");
  assert.deepEqual(s.hidden, ["translation"], "only registered layers can be hidden");
  assert.equal(s.typeface, "alternative");
  assert.equal(s.motion, "reduced");
  assert.equal(s.sound, true);
  assert.equal(s.volume, 1, "volume is clamped");
  assert.deepEqual(s.options, { grid: true, units: "m" });
  for (const junk of [null, 5, "x", [], { theme: 3 }, { theme: "system" }, { theme: "sepia" }])
    assert.equal(sanitize(junk, config).theme, "system");
});

test("hiding every layer is refused, so the source never vanishes", () => {
  assert.deepEqual(sanitize({ hidden: ["original", "translation"] }, config).hidden, []);
});

test("the alternative typeface needs a registered one", () => {
  assert.equal(sanitize({ typeface: "alternative" }, { workshop: "plain" }).typeface, "standard");
});

test("System is answered by the device", () => {
  const s = defaults(config);
  assert.deepEqual(resolve(s, config, light), { theme: "light", scheme: "light", motion: "full" });
  assert.deepEqual(resolve(s, config, dark), { theme: "dark", scheme: "dark", motion: "reduced" });
  const chosen = { ...s, theme: "bronze", motion: "full" as const };
  assert.deepEqual(resolve(chosen, config, light), { theme: "bronze", scheme: "dark", motion: "full" });
});

test("attributes describe the settings for CSS", () => {
  const s = sanitize({ theme: "dark", text: 2, hidden: ["original"], options: { units: "m" } }, config);
  assert.deepEqual(attributes(s, config, light), {
    "data-theme": "dark",
    "data-scheme": "dark",
    "data-motion": "full",
    "data-kit-text": "2",
    "data-kit-labels": "1",
    "data-kit-hide": "original",
    "data-kit-typeface": null,
    "data-opt-grid": "true",
    "data-opt-units": "m",
  });
});

test("only changes from the defaults are stored, and nothing at all when there are none", () => {
  const storage = new MemoryStorage();
  save(storage, config, { ...defaults(config), theme: "dark", text: 0 });
  assert.deepEqual(JSON.parse(storage.getItem(storageKey("testshop")) ?? ""), { theme: "dark", text: 0 });
  save(storage, config, defaults(config));
  assert.equal(storage.map.size, 0);
});

test("storage that throws or holds junk falls back to defaults", () => {
  const broken: KeyValueStorage = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("full");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };
  assert.deepEqual(load(broken, config), defaults(config));
  assert.doesNotThrow(() => save(broken, config, { ...defaults(config), theme: "dark" }));
  const junk = new MemoryStorage();
  junk.setItem(storageKey("testshop"), "{not json");
  assert.deepEqual(load(junk, config), defaults(config));
  assert.deepEqual(load(null, config), defaults(config));
});

test("a store persists changes, notifies listeners and resets", () => {
  const storage = new MemoryStorage();
  const store = createStore(config, storage);
  const seen: string[] = [];
  const stop = store.subscribe((s) => seen.push(s.theme));
  store.set({ theme: "bronze" });
  assert.equal(createStore(config, storage).get().theme, "bronze", "a new page load reads it back");
  store.set({ theme: "nonsense" });
  assert.equal(store.get().theme, "system");
  store.reset();
  stop();
  store.set({ theme: "dark" });
  assert.deepEqual(seen, ["bronze", "system", "system"]);
  storage.setItem(storageKey("testshop"), JSON.stringify({ theme: "bronze" }));
  store.reload();
  assert.equal(store.get().theme, "bronze", "reload picks up another tab's change");
});
