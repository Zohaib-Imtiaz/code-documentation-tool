import { defineConfig, devices } from "@playwright/test";
import baseConfig from "./playwright.config";

const channel = process.env.PLAYWRIGHT_CHANNEL ?? "chrome";
if (channel !== "chrome" && channel !== "msedge")
  throw new Error("PLAYWRIGHT_CHANNEL must be chrome or msedge.");
const slowMo = Number(process.env.PLAYWRIGHT_SLOW_MO ?? "200");
if (!Number.isFinite(slowMo) || slowMo < 0)
  throw new Error("PLAYWRIGHT_SLOW_MO must be a finite non-negative number of milliseconds.");

export default defineConfig({
  ...baseConfig,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    ...baseConfig.use,
    headless: false,
    trace: "retain-on-failure",
    launchOptions: { slowMo },
  },
  projects: [
    {
      name: "installed-browser",
      use: { ...devices[channel === "msedge" ? "Desktop Edge" : "Desktop Chrome"], channel },
    },
  ],
});
