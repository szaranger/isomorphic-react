import path from "node:path";
import { defineConfig } from "vitest/config";
import { isomorphicReact } from "./packages/vite-plugin/src/index.js";

const r = (p: string) => path.resolve(import.meta.dirname, p);

export default defineConfig({
  plugins: [isomorphicReact()],
  resolve: {
    alias: {
      "@szaranger/isomorphic-react/client": r("packages/client/src/index.ts"),
      "@szaranger/isomorphic-react-core": r("packages/core/src/index.ts"),
      "@szaranger/isomorphic-react-routing": r("packages/routing/src/index.tsx"),
      "@szaranger/isomorphic-react-server": r("packages/server/src/index.ts"),
      "@szaranger/isomorphic-react-client": r("packages/client/src/index.ts"),
      "@szaranger/isomorphic-react-adapter-node": r("packages/adapter-node/src/index.ts"),
      "@szaranger/isomorphic-react-vite": r("packages/vite-plugin/src/index.ts"),
    },
  },
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx"],
  },
});


