import { expect, test, type Page } from "@playwright/test";
import { directory } from "../helpers/integrity-fixtures.js";

/** Connects disk adapter fixtures through the real scan and preview commands. */
async function connect(page: Page): Promise<void> {
  await page.addInitScript(`${directory.toString()}
    const root = directory("preview-workspace");
    root.file("empty.txt", ""); root.file("short.txt", "Short preview");
    root.file("long.txt", "A long preview line\\n".repeat(4000));
    root.file("image.svg", '<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="4000"><rect width="4000" height="4000" fill="blue"/></svg>');
    root.directory("folder").file("child.txt", "Child preview");
    Object.defineProperty(window, "showDirectoryPicker", { configurable: true, value: async () => root });
  `);
  await page.goto("/");
  await page.getByRole("button", { name: /Workspace Sync/ }).click();
  await page.getByRole("menuitem", { name: /Connect Workspace Disk/ }).click();
  await page
    .getByRole("dialog", { name: "Initialize Workspace Setup" })
    .getByRole("button", { name: /Scan & Auto-Build Directory Tree/ })
    .click();
  await expect(page.getByRole("dialog", { name: "Initialize Workspace Setup" })).toHaveCount(0);
  await expect(
    page.locator('#tree-container [data-node-path="preview-workspace/short.txt"]'),
  ).toBeVisible();
}

/** Measures fixed application chrome independently of preview content. */
async function chrome(page: Page) {
  return page.evaluate(() =>
    [
      document.querySelector("header")!,
      document.querySelector('nav[aria-label="Workspace toolbar"]')!,
      document.querySelector('nav[aria-label="Workspace navigation"]')!,
    ].map((element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }),
  );
}

for (const width of [1280, 900, 390])
  for (const theme of ["light", "dark"]) {
    test(`preview size cannot resize navigation at ${width}px in ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await connect(page);
      await page.evaluate((value) => {
        document.documentElement.dataset.theme = value;
      }, theme);
      await page.locator('#tree-container [data-node-path="preview-workspace/short.txt"]').click();
      await expect(page.getByRole("region", { name: "Text file preview" })).toHaveText(
        "Short preview",
      );
      const before = await chrome(page);
      for (const [name, preview] of [
        ["long.txt", "Text file preview"],
        ["empty.txt", "Empty file preview"],
        ["image.svg", "Preview of image.svg"],
        ["folder", ""],
        ["short.txt", "Text file preview"],
      ]) {
        await page.locator(`#tree-container [data-node-path="preview-workspace/${name}"]`).click();
        if (preview)
          await expect(page.getByRole("region", { name: preview, exact: true })).toBeAttached();
        if (name === "long.txt")
          await expect(page.getByRole("region", { name: preview })).toContainText(
            "A long preview line",
          );
        if (name === "image.svg")
          await expect(page.getByRole("img", { name, exact: true })).toHaveJSProperty(
            "complete",
            true,
          );
        const after = await chrome(page);
        for (let index = 0; index < before.length; index++)
          for (const key of ["x", "y", "width", "height"] as const)
            expect(Math.abs(after[index][key] - before[index][key])).toBeLessThan(1);
      }
    });
  }
