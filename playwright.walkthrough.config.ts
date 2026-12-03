import { defineConfig } from "@playwright/test";
import localConfig from "./playwright.local.config";

export default defineConfig({ ...localConfig, testDir: "./tests/walkthrough", timeout: 180_000 });
