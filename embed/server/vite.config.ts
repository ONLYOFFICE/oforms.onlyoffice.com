// Builds server/index.ts into one file for Node. The website's handlers come
// from ../src until the Next site is retired; then they move here.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: r("."),
  resolve: {
    alias: { "@src": r("../../src"), "@/public": r("../../public") },
  },
  build: {
    ssr: r("./index.ts"),
    outDir: r("../dist-server"),
    emptyOutDir: true,
    target: "node22",
    // src/config/languages.js is CommonJS.
    commonjsOptions: {
      include: [/node_modules/, /src\/config\/languages\.js$/],
    },
  },
});
