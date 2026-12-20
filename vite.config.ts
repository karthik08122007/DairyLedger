import { VitePWA } from "vite-plugin-pwa";
export default {
  esbuild: { jsx: "automatic" as const },
  plugins: [
    VitePWA({
      registerType: "prompt",
      manifest: {
        name: "DairyLedger",
        short_name: "DairyLedger",
        start_url: "/",
        scope: "/",
        display: "standalone",
        theme_color: "#213bb5",
        background_color: "#f5f7fc",
        icons: [192, 512, 512].map((n, i) => ({
          src: "/" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
          purpose: i === 2 ? "maskable" : "any",
        })),
      },
      workbox: {
        importScripts:["/push.js"],globPatterns: ["**/*.{js,css,html,png,woff2}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api/],
      },
    }),
  ],
};

