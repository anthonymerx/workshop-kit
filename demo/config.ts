import type { KitConfig } from "../src/settings.ts";

/** The demo registers one of everything a workshop can register. */
export const demoConfig: KitConfig = {
  workshop: "workshop-kit-demo",
  themes: [{ id: "lamplight", label: "Lamplight", scheme: "dark" }],
  reading: [
    { id: "original", label: "Greek", sample: "σημεῖον", lang: "grc" },
    { id: "transliteration", label: "Transliteration", sample: "sēmeîon" },
    { id: "translation", label: "English", sample: "a point" },
  ],
  typeface: { standard: "Serif", alternative: "Sans-serif" },
  sound: true,
  options: [
    {
      id: "construction",
      label: "Construction lines",
      type: "toggle",
      default: true,
      hint: "The dashed lines a geometer draws first.",
    },
    {
      id: "numerals",
      label: "Numerals",
      type: "choice",
      default: "arabic",
      choices: [
        { value: "arabic", label: "Arabic (3, 4, 5)" },
        { value: "greek", label: "Greek (γʹ, δʹ, εʹ)" },
      ],
    },
  ],
};
