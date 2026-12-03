import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  server: {
    port: 3000,
    host: "0.0.0.0",
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "@components": path.resolve(import.meta.dirname, "./src/components"),
      "@app": path.resolve(import.meta.dirname, "./src/components/app"),
      "@grid": path.resolve(import.meta.dirname, "./src/components/grid"),
      "@list": path.resolve(import.meta.dirname, "./src/components/list"),
      "@tiers": path.resolve(import.meta.dirname, "./src/components/tier"),
      "@tile": path.resolve(import.meta.dirname, "./src/components/tile"),
      "@library": path.resolve(import.meta.dirname, "./src/components/library"),
      "@ui": path.resolve(import.meta.dirname, "./src/components/ui"),
    },
  },
  css: {
    transformer: "postcss",
  },
  build: {
    target: "esnext",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "motion",
              test: /node_modules[\\/](motion|framer-motion)[\\/]/,
            },
            { name: "dnd", test: /node_modules[\\/]@dnd-kit[\\/]/ },
            { name: "export", test: /node_modules[\\/]html-to-image[\\/]/ },
          ],
        },
      },
    },
  },
});
