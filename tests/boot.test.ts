import assert from "node:assert/strict";
import { test } from "node:test";
import { BOOT_SOURCE, bootConfig, bootScript } from "../src/boot.ts";
import { attributes, type Environment, type KitConfig, load, storageKey } from "../src/settings.ts";

const config: KitConfig = {
  workshop: "boot",
  themes: [{ id: "lamplight", label: "Lamplight", scheme: "dark" }],
  reading: [
    { id: "original", label: "Greek" },
    { id: "transliteration", label: "Latin letters" },
  ],
  typeface: { standard: "Serif", alternative: "Sans" },
  options: [
    { id: "grid", label: "Grid", type: "toggle", default: false },
    {
      id: "units",
      label: "Units",
      type: "choice",
      default: "cubit",
      choices: [
        { value: "cubit", label: "Cubits" },
        { value: "metre", label: "Metres" },
      ],
    },
  ],
};

/** Runs the boot script against a fake window and returns the attributes it left on <html>. */
function runBoot(
  script: string,
  stored: string | null,
  env: Environment,
  initial: Record<string, string> = {},
) {
  const attrs = new Map(Object.entries(initial));
  const win = {
    document: {
      documentElement: {
        setAttribute: (name: string, value: string) => attrs.set(name, value),
        removeAttribute: (name: string) => attrs.delete(name),
      },
    },
    localStorage: {
      getItem: (key: string) => (key === storageKey(config.workshop) ? stored : null),
    },
    matchMedia: (query: string) => ({
      matches: query.includes("dark") ? env.dark : query.includes("reduce") ? env.reducedMotion : false,
    }),
  };
  new Function("window", script)(win);
  return Object.fromEntries(attrs);
}

function expected(stored: string | null, env: Environment) {
  const storage = { getItem: () => stored, setItem() {}, removeItem() {} };
  const attrs = attributes(load(storage, config), config, env);
  return Object.fromEntries(Object.entries(attrs).filter(([, value]) => value !== null));
}

const STORED: (string | null)[] = [
  null,
  "",
  "not json",
  "5",
  "[]",
  "null",
  '"dark"',
  "{}",
  '{"theme":"dark"}',
  '{"theme":"light","motion":"full"}',
  '{"theme":"lamplight","motion":"reduced","text":0,"labels":3}',
  '{"theme":"system"}',
  '{"theme":"sepia","text":4,"labels":-1}',
  '{"theme":"__proto__","text":1.5,"labels":"2"}',
  '{"theme":"toString"}',
  '{"hidden":["original"]}',
  '{"hidden":["original","transliteration"]}',
  '{"hidden":["translation","original","original"]}',
  '{"hidden":"original"}',
  '{"typeface":"alternative"}',
  '{"typeface":"bold"}',
  '{"options":{"grid":true,"units":"metre"}}',
  '{"options":{"grid":"true","units":"furlong","other":1}}',
  '{"options":[1,2]}',
  '{"options":null,"motion":"sometimes"}',
];

test("the boot script sets exactly the attributes the page would", () => {
  const script = bootScript(config);
  for (const stored of STORED) {
    for (const env of [
      { dark: false, reducedMotion: false },
      { dark: true, reducedMotion: false },
      { dark: false, reducedMotion: true },
      { dark: true, reducedMotion: true },
    ]) {
      assert.deepEqual(
        runBoot(script, stored, env),
        expected(stored, env),
        `stored ${stored} with ${JSON.stringify(env)}`,
      );
    }
  }
});

test("the boot script removes stale attributes it does not set", () => {
  const out = runBoot(
    bootScript(config),
    "{}",
    { dark: false, reducedMotion: false },
    {
      "data-kit-hide": "original",
      "data-kit-typeface": "alternative",
      lang: "en",
    },
  );
  assert.equal(out["data-kit-hide"], undefined);
  assert.equal(out["data-kit-typeface"], undefined);
  assert.equal(out.lang, "en", "attributes the kit does not own are untouched");
});

test("the boot script survives storage and matchMedia that throw", () => {
  const attrs = new Map<string, string>();
  const win = {
    document: {
      documentElement: {
        setAttribute: (n: string, v: string) => attrs.set(n, v),
        removeAttribute: (n: string) => attrs.delete(n),
      },
    },
    get localStorage(): never {
      throw new Error("SecurityError");
    },
    matchMedia: () => {
      throw new Error("unsupported");
    },
  };
  new Function("window", bootScript(config))(win);
  assert.equal(attrs.get("data-theme"), "light");
  assert.equal(attrs.get("data-motion"), "full");
});

test("the inline script cannot be closed early by a workshop value", () => {
  const script = bootScript({ ...config, workshop: "x</script><script>alert(1)" });
  assert.ok(!script.includes("</script"));
});

test("the compact config matches the workshop's registration", () => {
  const compact = bootConfig(config);
  assert.deepEqual(compact.t, { light: "light", dark: "dark", lamplight: "dark" });
  assert.deepEqual(compact.l, ["original", "transliteration"]);
  assert.deepEqual(compact.o, { grid: [true, false], units: ["cubit", "metre"] });
  assert.ok(BOOT_SOURCE.startsWith("function (c, w)"));
});
