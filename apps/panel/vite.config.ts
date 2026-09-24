import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { visualizer } from "rollup-plugin-visualizer";
import { defineConfig, type PluginOption } from "vite";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(process.env.ANALYZE_BUNDLE === "true" ? [
      visualizer({ filename: "bundle-report.html", gzipSize: true, brotliSize: true }) as PluginOption,
      visualizer({ filename: "bundle-report.json", template: "raw-data", gzipSize: true, brotliSize: true }) as PluginOption,
    ] : []),
  ],
  envDir: "../..",
  server: { port: 5173 },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          query: ["@tanstack/react-query", "zustand"],
          forms: ["zod", "react-hook-form", "@hookform/resolvers"],
        },
      },
    },
  },
});
