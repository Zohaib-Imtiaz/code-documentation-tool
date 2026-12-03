import { expect, test, type Page } from "@playwright/test";

async function importLargeFolder(page: Page): Promise<void> {
  const treeData = {
    name: "root",
    path: "root",
    type: "folder",
    description: "Repository",
    purpose: "Test",
    children: Array.from({ length: 1000 }, (_, index) => ({
      name: `file-${String(index).padStart(4, "0")}.ts`,
      path: `root/file-${String(index).padStart(4, "0")}.ts`,
      type: "file",
      description: "",
      purpose: "",
      layer: "Frontend",
      contentTags: ["Source"],
    })),
  };
  await page.getByRole("button", { name: /File Options/ }).click();
  await page.getByRole("menuitem", { name: /Import JSON/ }).click();
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "performance-fixture.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          treeData,
          layers: { Frontend: "#5e81ac" },
          contentTags: { Source: "#a3be8c" },
        }),
      ),
    });
  await expect(page.locator("#node-count")).toHaveText("1001 items");
}

for (const theme of ["dark", "light"]) {
  test(`${theme}: compact disclosure owns its padding and buttons use fixed icon slots`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/playground/components");
    if (theme === "light") await page.getByRole("button", { name: "Light", exact: true }).click();
    const disclosure = page.getByRole("button", { name: "Compact rule disclosure" });
    const id = await disclosure.getAttribute("aria-controls");
    await expect(page.locator(`[id="${id}"]`)).toHaveCSS("padding-top", "6px");
    await expect(disclosure).toHaveCSS("min-height", "26px");
    await disclosure.focus();
    await disclosure.press("Space");
    await expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await page.goto("/");
    if (theme === "light" && (await page.locator("html").getAttribute("data-theme")) !== "light")
      await page.getByRole("button", { name: /Switch to light theme/ }).click();
    for (const name of [/Load Sample Project/, /Workspace Sync/, /Manage Tags/]) {
      const button = page.getByRole("button", { name }).first();
      const slots = await button.evaluate((element) => {
        const icon = element.querySelector("svg")!;
        const slot = icon.parentElement!;
        const label = slot.nextElementSibling!;
        return {
          separated: label !== icon.parentElement && !label.querySelector("svg"),
          gap: label.getBoundingClientRect().left - slot.getBoundingClientRect().right,
          shrink: getComputedStyle(slot).flexShrink,
        };
      });
      expect(slots.separated).toBe(true);
      expect(slots.gap).toBeGreaterThan(0);
      expect(slots.shrink).toBe("0");
    }
    await page.getByRole("button", { name: /Manage Tags/ }).click();
    const dialog = page.getByRole("dialog", { name: /Manage Architectural Layers/ });
    const card = dialog.locator('[data-tag-rule-name="Frontend"]');
    const trigger = card.getByRole("button").first();
    await trigger.click();
    const bodyId = await trigger.getAttribute("aria-controls");
    await expect(dialog.locator(`[id="${bodyId}"]`)).toHaveCSS("padding-top", "6px");
    const close = dialog.getByRole("button", { name: "Close dialog", exact: true });
    expect(
      await close.evaluate((element) => {
        const button = element.getBoundingClientRect(),
          icon = element.querySelector("svg")!.getBoundingClientRect();
        return (icon.left + icon.right - button.left - button.right) / 2;
      }),
    ).toBeCloseTo(0, 1);
  });
}

for (const route of ["/"]) {
  test(`large folder pagination and virtual queue keep nodes reachable on ${route}`, async ({
    page,
  }) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await page.goto(route);
    await importLargeFolder(page);
    const contents = page.locator("#contents-card");
    await expect(contents.getByRole("status")).toHaveText("1–40 of 1000 items");
    await expect(contents.locator("[data-folder-content-path]")).toHaveCount(40);
    await contents.getByRole("button", { name: "Next contents" }).focus();
    await page.keyboard.press("Enter");
    await expect(contents.getByRole("status")).toHaveText("41–80 of 1000 items");
    await contents.getByRole("button", { name: "Previous contents" }).click();
    await page.getByRole("button", { name: "Docs Queue", exact: true }).click();
    const list = page.getByRole("list", { name: "Documentation work items" });
    await expect(list.getByRole("listitem").first()).toHaveAttribute("aria-setsize", "1001");
    expect(await list.locator("button").count()).toBeLessThan(40);
    const first = list.locator('button[tabindex="0"]');
    await first.focus();
    await page.keyboard.press("End");
    await expect(list.locator('button[tabindex="0"]')).toBeFocused();
    await expect(
      list.getByRole("listitem").filter({ has: list.locator('button[tabindex="0"]') }),
    ).toHaveAttribute("aria-posinset", "1001");
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    await expect(list.locator('button[tabindex="0"]')).toHaveAttribute("aria-current", "true");
    expect(await list.locator("button").count()).toBeLessThan(40);
    expect(errors).toEqual([]);
  });
}

test("application bootstrap and application route do not request playground chunks", async ({
  page,
}) => {
  // This dev-server guard complements check:bundle, which checks the actual production graph.
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Add Node", exact: true })).toBeVisible();
  expect(urls.some((url) => url.includes("/src/playground/"))).toBe(false);
});
