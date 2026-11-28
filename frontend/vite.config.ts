import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const backend = "http://localhost:5080";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": backend,
      "/signs": backend,
      "/pictograms": backend,
    },
  },
});
