import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import reactCompilerOptions from "./react-compiler.config.json";

export default defineConfig({
  plugins: [react({ babel: { plugins: [["babel-plugin-react-compiler", reactCompilerOptions]] } })],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      animations: fileURLToPath(new URL("./src/animations", import.meta.url)),
      app: fileURLToPath(new URL("./src/app", import.meta.url)),
      components: fileURLToPath(new URL("./src/components", import.meta.url)),
      languages: fileURLToPath(new URL("./src/languages", import.meta.url)),
      defaults: fileURLToPath(new URL("./src/defaults", import.meta.url)),
      core: fileURLToPath(new URL("./src/core", import.meta.url)),
      features: fileURLToPath(new URL("./src/features", import.meta.url)),
      filesystem: fileURLToPath(new URL("./src/filesystem", import.meta.url)),
      playground: fileURLToPath(new URL("./src/playground", import.meta.url)),
      runtime: fileURLToPath(new URL("./src/runtime", import.meta.url)),
      shared: fileURLToPath(new URL("./src/shared", import.meta.url)),
      state: fileURLToPath(new URL("./src/state", import.meta.url)),
      styles: fileURLToPath(new URL("./src/styles", import.meta.url)),
      workers: fileURLToPath(new URL("./src/workers", import.meta.url)),
      user: fileURLToPath(new URL("./src/user", import.meta.url)),
    },
  },
  server: { host: "127.0.0.1" },
  build: { manifest: true },
});
