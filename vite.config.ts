import { defineConfig } from "vite";
import { demoConfig } from "./demo/config";
import { workshopKit } from "./src/vite";

// Builds the demo page, the way a workshop builds its own pages.
export default defineConfig({
  base: "./",
  plugins: [workshopKit(demoConfig)],
});
