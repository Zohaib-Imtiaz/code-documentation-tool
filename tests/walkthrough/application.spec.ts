import { expect, test } from "@playwright/test";

test("continuous application walkthrough in one tab", async ({ page }) => {
  await page.goto("/");
  await test.step("load the sample and inspect the tree", async () => {
    await page.getByRole("button", { name: "Load Sample Project", exact: true }).first().click();
    await expect(page.getByRole("tree", { name: "Workspace tree", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Expand All", exact: true }).click();
    await page.getByRole("treeitem").last().click();
    await expect(page.getByRole("button", { name: "Edit Details", exact: true })).toBeVisible();
  });
  await test.step("open and close workspace filters", async () => {
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Filter Workspace", exact: true });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  });
  await test.step("review tags and the work queue", async () => {
    await page.getByRole("button", { name: "Manage Tags", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Manage Architectural Layers & Content Tags", exact: true })
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await page.getByRole("button", { name: "Open documentation work queue", exact: true }).click();
    const pane = page.getByRole("complementary", { name: "Documentation Work Queue", exact: true });
    await expect(pane).toBeVisible();
    await pane.getByRole("button", { name: /Close/ }).click();
  });
  await test.step("change language and return to English", async () => {
    await page.getByRole("button", { name: /Open user settings/ }).click();
    const dialog = page.getByRole("dialog", { name: "User Settings", exact: true });
    await dialog.getByRole("button", { name: /^Interface language/ }).click();
    await page.getByRole("option", { name: "اردو", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^انٹرفیس کی زبان/ })
      .click();
    await page.getByRole("option", { name: "English", exact: true }).click();
    await dialog.getByRole("button", { name: "Close dialog", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  });
  await test.step("switch interface themes", async () => {
    await page.getByRole("button", { name: "Switch to light theme", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Switch to dark theme", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });
});
