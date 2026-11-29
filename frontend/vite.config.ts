import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // .NET API adresi. Varsayılan yerel backend, canlı demo betiği KOPRU_API ile başka porta yönlendirir.
  const api = loadEnv(mode, ".", "KOPRU_").KOPRU_API || "http://localhost:5000";

  return {
    plugins: [react()],
    // pdf.js sadece PDF seçilince yüklenir. Geliştirme sunucusu onu baştan paketlesin, yoksa ilk denemede sayfa yenilenir.
    optimizeDeps: { include: ["pdfjs-dist"] },
    server: {
      proxy: { "/api": api },
      // Mock veri depo kökündeki data/seed/ dosyalarını okur (backend ile aynı kaynak)
      fs: { allow: [".."] },
    },
    preview: {
      proxy: { "/api": api },
      // Cloudflare geçici tüneli (scripts/live-demo.sh) bu adreslerden gelir
      allowedHosts: [".trycloudflare.com"],
    },
  };
});
