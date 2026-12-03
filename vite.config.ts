import { defineConfig } from "vite";
import { demoConfig } from "./demo/config.ts";
import { workshopKit } from "./src/vite.ts";

// Builds the demo page, the way a workshop builds its own pages.
export default defineConfig({
  base: "./",
  plugins: [workshopKit(demoConfig)],
});
