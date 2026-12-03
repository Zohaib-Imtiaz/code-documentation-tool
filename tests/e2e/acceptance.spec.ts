import { expect, test, type Page } from "@playwright/test";

async function semanticErrors(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const errors: string[] = [],
      seen = new Set<string>();
    for (const element of document.querySelectorAll<HTMLElement>("[id]")) {
      if (seen.has(element.id)) errors.push(`Duplicate id: ${element.id}`);
      seen.add(element.id);
    }
    for (const element of document.querySelectorAll<HTMLElement>(
      "[aria-controls], [aria-labelledby], [aria-describedby], [aria-activedescendant]",
    )) {
      for (const attribute of [
        "aria-controls",
        "aria-labelledby",
        "aria-describedby",
        "aria-activedescendant",
      ]) {
        for (const id of (element.getAttribute(attribute) ?? "")
          .trim()
          .split(/\s+/)
          .filter(Boolean)) {
          const target = document.getElementById(id);
          if (!target) errors.push(`${attribute}: missing ${id}`);
          if (
            target &&
            attribute === "aria-activedescendant" &&
            !element.contains(target) &&
            !(element.getAttribute("aria-controls") ?? "")
              .split(/\s+/)
              .some((owned) => document.getElementById(owned)?.contains(target))
          )
            errors.push(`Active descendant outside owner: ${id}`);
        }
      }
    }
    for (const label of document.querySelectorAll<HTMLLabelElement>("label[for]"))
      if (!document.getElementById(label.htmlFor))
        errors.push(`Disconnected label: ${label.htmlFor}`);
    for (const dialog of document.querySelectorAll("dialog"))
      if (!dialog.hasAttribute("open")) errors.push("Closed native dialog remains mounted");
    return errors;
  });
}

for (const route of ["/", "/playground/features", "/playground/components"]) {
  test(`live semantic references and overlay containment remain valid on ${route}`, async ({
    page,
  }) => {
    const failures: string[] = [];
    page.on("pageerror", (error) => failures.push(error.message));
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect.poll(() => semanticErrors(page)).toEqual([]);
    if (route === "/playground/components") {
      await page.getByRole("button", { name: "Open dialog", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Component dialog", exact: true });
      await expect(dialog).toBeVisible();
      await expect.poll(() => semanticErrors(page)).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    } else {
      if (route === "/playground/features") {
        await page.getByRole("button", { name: /^Feature\b/ }).click();
        await page.getByRole("option", { name: "Filters", exact: true }).click();
      }
      await page.getByRole("button", { name: /Filters/, exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Filter Workspace", exact: true });
      await expect(dialog).toBeVisible();
      await expect.poll(() => semanticErrors(page)).toEqual([]);
      await dialog.getByRole("button", { name: "Close dialog", exact: true }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page.locator("header")).not.toHaveCount(0);
      await expect(page.locator("dialog header")).toHaveCount(0);
    }
    expect(failures).toEqual([]);
  });
}

for (const theme of ["dark", "light"]) {
  test(`${theme}: narrow tree preserves fixed icons, readable labels and architecture metadata`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    if (theme === "light")
      await page.getByRole("button", { name: /Switch to light theme/ }).click();
    const child = {
      name: "a-very-long-component-file-name.ts",
      path: "root/deep/a-very-long-component-file-name.ts",
      type: "file",
      layer: "Frontend",
      contentTags: [],
    };
    await page.getByRole("button", { name: /File Options/ }).click();
    await page.getByRole("menuitem", { name: /Import JSON/ }).click();
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: "narrow-tree.json",
        mimeType: "application/json",
        buffer: Buffer.from(
          JSON.stringify({
            treeData: {
              name: "root",
              path: "root",
              type: "folder",
              children: [{ name: "deep", path: "root/deep", type: "folder", children: [child] }],
            },
            layers: { Frontend: "#5e81ac" },
          }),
        ),
      });
    await expect(page.locator("#node-count")).toHaveText("3 items");
    await page.getByRole("button", { name: "Expand All", exact: true }).click();
    const separator = page.getByRole("separator", { name: /Resize/ });
    await separator.focus();
    await separator.press("Home");
    const row = page.locator(
      '[role="treeitem"][data-node-path="root/deep/a-very-long-component-file-name.ts"]',
    );
    await expect(row).toBeVisible();
    const geometry = await row.evaluate((element) => {
      const content = element.querySelector('[aria-hidden="true"] ~ span')!;
      const slot = content.firstElementChild!,
        icon = slot.querySelector("svg")!;
      const label = slot.nextElementSibling!;
      const iconBox = icon.getBoundingClientRect(),
        labelBox = label.getBoundingClientRect();
      return {
        iconWidth: iconBox.width,
        labelWidth: labelBox.width,
        gap: labelBox.left - iconBox.right,
        fixed: getComputedStyle(slot).flexShrink,
        text: label.textContent,
      };
    });
    expect(geometry.iconWidth).toBeGreaterThanOrEqual(14);
    expect(geometry.labelWidth).toBeGreaterThan(0);
    expect(geometry.gap).toBeGreaterThan(0);
    expect(geometry.fixed).toBe("0");
    expect(geometry.text).toBe(child.name);
    await expect(row).toContainText("Frontend");
    await expect.poll(() => semanticErrors(page)).toEqual([]);
  });
}

test("preferences change immediately, save explicitly and survive reload only after Save", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Switch to light theme/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await page.evaluate(() => localStorage.getItem("userSettings_user_default"))).toBeNull();
  await expect(page.getByText("Preferences unsaved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Open user settings/ }).click();
  const dialog = page.getByRole("dialog", { name: "User Settings", exact: true });
  await expect(dialog).toContainText("Preferences have unsaved changes");
  await dialog.getByRole("button", { name: "Save User Settings", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: /Switch to dark theme/ }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("unsupported native directory access retains import and sample-workspace capability", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "showDirectoryPicker", { value: undefined, configurable: true });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Workspace Sync/ }).click();
  await page.getByRole("menuitem", { name: /Connect Workspace Disk/ }).click();
  const notice = page.getByRole("dialog", { name: "Workspace connection failed", exact: true });
  await expect(notice).toContainText("does not support local directory access");
  await notice.getByRole("button", { name: "Close dialog", exact: true }).click();
  await page.getByRole("button", { name: "Load Sample Project", exact: true }).first().click();
  await expect(page.locator("#node-count")).not.toHaveText("0 items");
});
