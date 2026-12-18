import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Relative asset paths so the same build runs from a web server, a Docker image, or inside the
// Tauri shells for macOS, Windows, Android and iOS.
const API = process.env.PLAY_API ?? "http://localhost:8080";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(process.env.PLAY_PORT ?? 5180),
    strictPort: true,
    // The API and sign-in, from `pnpm serve` (apps/play-server) running beside the dev server.
    proxy: { "/api": API },
  },
  preview: { port: Number(process.env.PLAY_PORT ?? 5180), proxy: { "/api": API } },
  build: {
    target: "es2022",
    // Fonts stay files: the server's content policy allows fonts from this site only, not data: URLs.
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
  },
});
