import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { APP } from "../../packages/core/src/app";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate", // new deploys reach your phone automatically
      manifest: {
        name: APP.name,
        short_name: APP.shortName,
        display: "standalone",
        start_url: "/",
        background_color: "#0b0f14",
        theme_color: "#0b0f14",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      workbox: {
        // Never cache API responses - live scores must always be fresh.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    // Local dev: forward /api to `wrangler dev` (port 8787).
    proxy: { "/api": "http://localhost:8787" },
  },
});
