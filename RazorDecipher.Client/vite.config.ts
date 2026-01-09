import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "https://localhost:7287",
        changeOrigin: true,
        secure: false
      },
      "/Identity": {
        target: "https://localhost:7287",
        changeOrigin: true,
        secure: false
      }
    }
  }
});
