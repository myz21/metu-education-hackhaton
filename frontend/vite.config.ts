import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the app under /<repo>/; set via VITE_BASE in CI
  base: process.env.VITE_BASE ?? "/",
  plugins: [react()],
  server: {
    // .NET API'nin yerel adresi. Backend kurulunca portu launchSettings.json ile eşleştir.
    proxy: { "/api": "http://localhost:5000" },
  },
});
