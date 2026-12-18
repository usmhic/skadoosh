import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Relative asset paths so the same build runs from a web server, a Docker image, or inside the
// Tauri shells for macOS, Windows, Android and iOS.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(process.env.PLAY_PORT ?? 5180),
    strictPort: true,
    // The leaderboard API, from `pnpm serve` running beside the dev server.
    proxy: { "/api": "http://localhost:5181" },
  },
  preview: { port: Number(process.env.PLAY_PORT ?? 5180) },
  build: { target: "es2022" },
});
