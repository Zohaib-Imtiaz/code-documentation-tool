import { expect, test, type Page } from "@playwright/test";

async function importFixture(page: Page, count = 10_000): Promise<void> {
  const treeData = {
    name: "worker-fixture",
    path: "worker-fixture",
    type: "folder",
    children: Array.from({ length: count }, (_, index) => ({
      name: `file-${index}.ts`,
      path: `worker-fixture/file-${index}.ts`,
      type: "file",
    })),
  };
  await page.getByRole("button", { name: /File Options/ }).click();
  await page.getByRole("menuitem", { name: /Import JSON/ }).click();
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "worker-fixture.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ treeData })),
    });
  await expect(page.locator("#node-count")).toHaveText(`${count + 1} items`);
}
for (const theme of ["light", "dark"]) {
  test(`${theme}: task variants expose unknown/counted progress and real worker completion`, async ({
    page,
  }) => {
    await page.goto("/playground/components");
    await page
      .getByRole("button", { name: theme === "light" ? "Light" : "Dark", exact: true })
      .click();
    const section = page.locator("#tasks");
    await expect(
      section.getByRole("progressbar", { name: "Progress example progress" }),
    ).not.toHaveAttribute("aria-valuenow");
    await expect(
      section.getByRole("progressbar", { name: "Counted example progress" }),
    ).toHaveAttribute("aria-valuenow", "2000");
    const workerStarted = page.waitForEvent("worker");
    await section.getByRole("button", { name: "Process 50,001 demo nodes" }).click();
    const worker = await workerStarted;
    expect(worker.url()).toContain("workspace.worker");
    const task = section.getByRole("region", { name: "Playground processing" });
    await expect(task).toHaveAttribute("data-task-status", "completed");
    await expect(task).toHaveAttribute("data-task-backend", "worker");
    await expect(task).toContainText("50,001 / 50,001 nodes");
    await task.getByRole("button", { name: "Dismiss Playground processing" }).focus();
    await page.keyboard.press("Enter");
    await expect(task).toHaveCount(0);
  });
}
test("large integrated import, documentation and newest search use workers", async ({ page }) => {
  const workers: string[] = [];
  page.on("worker", (worker) => workers.push(worker.url()));
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await importFixture(page);
  await expect(page.locator("#doc-health-badge")).toHaveText("Docs: 0%");
  const search = page.locator("#search-input");
  await search.fill("file-100");
  await search.fill("file-9999");
  await expect(page.getByRole("treeitem", { name: /file-9999.ts/ })).toHaveCount(1);
  await expect(page.getByRole("treeitem", { name: /file-100.ts/ })).toHaveCount(0);
  await search.fill("");
  await page.locator("#doc-health-badge").click();
  await expect(page.getByRole("dialog", { name: "Documentation Status" })).toBeVisible();
  expect(workers.length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
test("missing Worker has labelled fallback and still validates imports", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "Worker", { value: undefined, configurable: true });
  });
  await page.goto("/");
  await importFixture(page, 10_000);
  const panel = page.getByRole("complementary", { name: "Background processing" });
  await expect(panel.locator('[data-task-backend="fallback"]')).toBeVisible();
  await expect(panel).toContainText("Main-thread fallback");
  await expect(page.locator("#node-count")).toHaveText("10001 items");
});
test("cancelled worker computation retains app semantics and keyboard access", async ({ page }) => {
  // Delay delivering work to make cancellation deterministic while still constructing a native worker.
  await page.addInitScript(() => {
    const original = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message: unknown): void {
      window.setTimeout(() => original.call(this, message, { transfer: [] }), 500);
    };
  });
  await page.goto("/playground/components");
  const section = page.locator("#tasks");
  await section.getByRole("button", { name: "Process 50,001 demo nodes" }).click();
  const cancel = section.getByRole("button", { name: "Cancel Playground processing" });
  await cancel.focus();
  await page.keyboard.press("Enter");
  const task = section.getByRole("region", { name: "Playground processing" });
  await expect(task).toHaveAttribute("data-task-status", "cancelled");
  await expect(task.getByRole("progressbar")).toHaveCount(0);
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(section.getByRole("button", { name: "Process 50,001 demo nodes" })).toBeEnabled();
});
