// Builds server/index.ts into one file for Node.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: r("."),
  build: {
    ssr: r("./index.ts"),
    outDir: r("../dist-server"),
    emptyOutDir: true,
    target: "node22",
    // config/languages.js is CommonJS.
    commonjsOptions: {
      include: [/node_modules/, /server\/config\/languages\.js$/],
    },
  },
});
