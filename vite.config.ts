import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  base: mode === "offline" ? "./" : "/dojo-deckbuilder-v2/",
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rolldownOptions: {
      input: mode === "offline" ? undefined : { main: "index.html", playground: "playground/index.html" },
      output: {
        codeSplitting: {
          groups: [
            {
              name: "structured-effects",
              test: /app[\\/]data[\\/]card-effects\.json$/,
              priority: 20,
            },
            {
              name: "playtest",
              test: /app[\\/]playtest\.tsx$/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
}));
