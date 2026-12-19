import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    tsconfigPaths: true,
    alias: {
      moment: "moment/moment.js",
    },
  },
  build: {
    outDir: "build",
  },
  server: {
    port: 3001,
  },
  preview: {
    port: 3001,
  },
  css: {
    preprocessorOptions: {
      scss: {
        silenceDeprecations: [
          "import",
          "global-builtin",
          "color-functions",
        ],
        quietDeps: true,
      },
    },
  },
});
