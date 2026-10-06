import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],

  server: {
    port: 5714,

    hmr: {
      port: 5714,
    },

    watch: {
      usePolling: true,
    },
  },
});
