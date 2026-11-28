import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // .NET API'nin yerel adresi. Backend kurulunca portu launchSettings.json ile eşleştir.
    proxy: { "/api": "http://localhost:5000" },
  },
});
