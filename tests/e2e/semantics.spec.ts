import { expect, test, type Locator, type Page } from "@playwright/test";

async function assertDomContracts(page: Page): Promise<void> {
  const errors = await page.evaluate(() => {
    const problems: string[] = [],
      ids = new Map<string, Element[]>();
    for (const element of document.querySelectorAll("[id]"))
      ids.set(element.id, [...(ids.get(element.id) ?? []), element]);
    for (const [id, elements] of ids)
      if (elements.length !== 1) problems.push(`Duplicate id: ${id}`);
    for (const element of document.querySelectorAll("*")) {
      for (const attr of [
        "aria-labelledby",
        "aria-describedby",
        "aria-controls",
        "aria-activedescendant",
      ]) {
        for (const id of (element.getAttribute(attr) ?? "").split(/\s+/).filter(Boolean)) {
          const target = ids.get(id)?.[0];
          if (!target) problems.push(`${attr} missing ${id}`);
          else if (
            attr === "aria-activedescendant" &&
            (!element.contains(target) || target.getAttribute("aria-disabled") === "true")
          )
            problems.push(`Invalid active descendant: ${id}`);
        }
      }
      if (element instanceof HTMLLabelElement && element.htmlFor && !element.control)
        problems.push(`Unassociated label: ${element.textContent}`);
      if (
        element instanceof HTMLButtonElement &&
        element.querySelector("button, input, select, textarea, a[href]")
      )
        problems.push("Nested interactive button content");
      if (
        element.getAttribute("aria-modal") === "true" &&
        (!(element instanceof HTMLDialogElement) || !element.open || !element.matches(":modal"))
      )
        problems.push("Modal claims lack native containment");
    }
    return problems;
  });
  expect(errors).toEqual([]);
}
async function activeText(tree: Locator): Promise<string> {
  return tree.evaluate(
    (element) =>
      document
        .getElementById(element.getAttribute("aria-activedescendant") ?? "")
        ?.textContent?.trim() ?? "",
  );
}

for (const route of ["/", "/playground/features", "/playground/components"]) {
  test(`unique IDs, label targets and closed dialog semantics on ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("main").first()).toBeVisible();
    await expect(page.locator("dialog")).toHaveCount(0);
    await assertDomContracts(page);
    expect(
      await page
        .locator("header")
        .first()
        .evaluate((element) => Boolean(element.closest("dialog"))),
    ).toBe(false);
  });
}

for (const theme of ["dark", "light"]) {
  for (const label of [
    "Single Select",
    "Searchable Select",
    "MultiSelect",
    "Searchable MultiSelect",
  ]) {
    test(`${label} restores focus and has valid popup references in ${theme}`, async ({ page }) => {
      await page.goto("/playground/components");
      if (theme === "light") await page.getByRole("button", { name: /Light$/ }).click();
      const trigger = page.getByRole("button", { name: new RegExp(`^${label}\\b`) });
      await trigger.focus();
      await trigger.press("ArrowDown");
      const listbox = page.getByRole("listbox", { name: label, exact: true });
      await expect(listbox).toBeVisible();
      await assertDomContracts(page);
      if (label.startsWith("Searchable")) {
        const search = page.getByRole("textbox", { name: `Search ${label}`, exact: true });
        await expect(search).toBeFocused();
        await search.fill("Backend");
        await search.press("Enter");
      } else {
        await listbox.press("ArrowDown");
        await listbox.press("Enter");
      }
      if (label.includes("MultiSelect")) {
        await expect(listbox.getByRole("option", { name: /Backend/ })).toHaveAttribute(
          "aria-selected",
          "true",
        );
        await page.keyboard.press("Escape");
      }
      await expect(trigger).toBeFocused();
      await expect(listbox).toHaveCount(0);
      await assertDomContracts(page);
    });
  }
}

test("Select Tab leaves the popup; search Shift+Tab leaves backwards without body focus", async ({
  page,
}) => {
  await page.goto("/playground/components");
  const single = page.getByRole("button", { name: /^Single Select\b/ });
  await single.click();
  await page.getByRole("listbox", { name: "Single Select", exact: true }).press("Tab");
  const searchable = page.getByRole("button", { name: /^Searchable Select\b/ });
  await expect(searchable).toBeFocused();
  await searchable.click();
  await page
    .getByRole("textbox", { name: "Search Searchable Select", exact: true })
    .press("Shift+Tab");
  await expect(single).toBeFocused();
  await expect(page.getByRole("listbox")).toHaveCount(0);
});
test("removing the last chip keeps a visible keyboard focus target", async ({ page }) => {
  await page.goto("/playground/components");
  const card = page.getByRole("article", { name: "MultiSelect", exact: true });
  const remove = card.getByRole("button", { name: "Remove Frontend", exact: true });
  await remove.focus();
  await remove.press("Enter");
  await expect(remove).toHaveCount(0);
  await expect(card.getByRole("button", { name: /^MultiSelect\b/ })).toBeFocused();
});
test("one Escape dismisses a nested Select and the next dismisses its Dropdown", async ({
  page,
}) => {
  await page.goto("/playground/components");
  await page.getByRole("button", { name: "Open nested controls", exact: true }).click();
  const choice = page.getByRole("button", { name: /^Nested choice\b/ });
  await choice.click();
  await page.getByRole("textbox", { name: "Search Nested choice", exact: true }).press("Escape");
  await expect(choice).toBeFocused();
  await expect(page.getByRole("button", { name: "Open nested modal", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(choice).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Open nested controls", exact: true }),
  ).toBeFocused();
});
test("clicking an unrelated popover does not count as inside the first popover", async ({
  page,
}) => {
  await page.goto("/playground/components");
  await page.getByRole("button", { name: "Open nested controls", exact: true }).click();
  const generic = page.getByRole("button", { name: "Generic dropdown", exact: true });
  await generic.focus();
  await generic.press("Enter");
  await page.getByRole("status").filter({ hasText: "Dropdown content" }).click();
  await expect(page.getByRole("button", { name: /^Nested choice\b/ })).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Dropdown content" })).toBeVisible();
});
test("native dialog focus excludes hidden ancestors/disabled fieldsets and close synchronizes React", async ({
  page,
}) => {
  await page.goto("/playground/components");
  const opener = page.getByRole("button", { name: "Open focus fixture", exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Focus fixture", exact: true }),
    close = dialog.getByRole("button", { name: "Close dialog", exact: true });
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    dialog.getByRole("textbox", { name: "Visible focus field", exact: true }),
  ).toBeFocused();
  await close.focus();
  await close.press("Shift+Tab");
  await expect(
    dialog.getByRole("button", { name: "Native close fixture", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await assertDomContracts(page);
  await dialog.getByRole("button", { name: "Dialog choice", exact: false }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Native close fixture", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
});
test("a nested native modal closes first and returns focus to its parent popup", async ({
  page,
}) => {
  await page.goto("/playground/components");
  await page.getByRole("button", { name: "Open nested controls", exact: true }).click();
  const opener = page.getByRole("button", { name: "Open nested modal", exact: true });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Nested modal", exact: true });
  await expect(dialog).toBeVisible();
  await assertDomContracts(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});
test("overlay pane is a native modal, contains Tab and prevents background focus", async ({
  page,
}) => {
  await page.goto("/playground/components");
  const opener = page.getByRole("button", { name: "Open side pane", exact: true });
  await opener.click();
  const pane = page.getByRole("dialog", { name: "Review queue", exact: true });
  await expect(pane).toBeVisible();
  expect(
    await pane.evaluate(
      (element) => element instanceof HTMLDialogElement && element.matches(":modal"),
    ),
  ).toBe(true);
  const escaped = await opener.evaluate((element) => {
    (element as HTMLElement).focus();
    return document.activeElement === element;
  });
  expect(escaped).toBe(false);
  const close = pane.getByRole("button", { name: "Close Review queue", exact: true });
  await close.focus();
  await close.press("Shift+Tab");
  await expect(pane.getByRole("button", { name: "Open queue item", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(pane).toHaveCount(0);
  await expect(opener).toBeFocused();
});
test("inline pane Escape is scoped to its own content", async ({ page }) => {
  await page.goto("/playground/components");
  await page.getByRole("button", { name: "Open inline fixture pane", exact: true }).click();
  const pane = page.getByRole("complementary", { name: "Inline fixture pane", exact: true });
  const outside = page.getByRole("textbox", { name: "Outside pane editor", exact: true });
  await outside.focus();
  await outside.press("Escape");
  await expect(pane).toBeVisible();
  await expect(outside).toBeFocused();
  await pane.getByRole("textbox", { name: "Inline pane editor", exact: true }).press("Escape");
  await expect(pane).toHaveCount(0);
});
test("tree batches sibling expansion and recovers from collapse and deletion", async ({ page }) => {
  await page.goto("/playground/components");
  const tree = page.getByRole("tree", { name: "Recovery fixture tree", exact: true });
  await tree.focus();
  await expect.poll(() => activeText(tree)).toBe("Alpha folder");
  await tree.press("*");
  await expect(tree.getByRole("treeitem", { name: "Alpha child", exact: true })).toBeVisible();
  await expect(tree.getByRole("treeitem", { name: "Beta child", exact: true })).toBeVisible();
  await tree.press("ArrowRight");
  await tree.press("Space");
  await page.getByRole("button", { name: "Remove selected fixture child", exact: true }).click();
  await expect.poll(() => activeText(tree)).toBe("Alpha folder");
  await expect(tree.getByRole("treeitem", { name: "Alpha child", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Collapse fixture folders", exact: true }).click();
  await assertDomContracts(page);
  await tree.focus();
  await tree.press("b");
  await expect.poll(() => activeText(tree)).toBe("Beta folder");
});
test("FileInput has one visible tab entry and announces a selected filename", async ({ page }) => {
  await page.goto("/playground/components");
  const card = page.getByRole("article", { name: "File input", exact: true });
  const input = card.locator('input[type="file"]'),
    button = card.getByRole("button", { name: /Choose fixture$/ });
  await expect(input).toHaveAttribute("tabindex", "-1");
  await button.focus();
  await expect(button).toBeFocused();
  await input.setInputFiles({
    name: "fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(card.locator('[aria-live="polite"]')).toHaveText("fixture.json");
  await expect(button).toBeFocused();
  await assertDomContracts(page);
});

for (const route of ["/"]) {
  test(`feature fields, required name and nested filter Escape on ${route}`, async ({ page }) => {
    await page.goto(route);
    await page.getByRole("button", { name: /Load Sample Project/ }).click();
    await page.getByRole("button", { name: /Add Node/ }).click();
    const add = page.getByRole("dialog", { name: "Add New Directory Node", exact: true });
    await expect(add.getByRole("textbox", { name: "Node Name", exact: true })).toHaveAttribute(
      "required",
      "",
    );
    await assertDomContracts(page);
    await add.getByRole("button", { name: "Insert Node", exact: true }).click();
    await expect(add.getByRole("textbox", { name: "Node Name", exact: true })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /Filters/ }).click();
    const filters = page.getByRole("dialog", { name: "Filter Workspace", exact: true });
    await filters.getByRole("button", { name: /^Content Tags\b/ }).click();
    await assertDomContracts(page);
    await page.keyboard.press("Escape");
    await expect(filters).toBeVisible();
    await expect(filters.getByRole("button", { name: /^Content Tags\b/ })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(filters).toHaveCount(0);
  });
  test(`virtual tree retains a tab entry after scrolling and has complete position metadata on ${route}`, async ({
    page,
  }) => {
    await page.goto(route);
    const treeData = {
      name: "wide",
      path: "wide",
      type: "folder",
      children: Array.from({ length: 1000 }, (_, index) => ({
        name: `file-${String(index).padStart(4, "0")}.ts`,
        path: `wide/file-${String(index).padStart(4, "0")}.ts`,
        type: "file",
      })),
    };
    await page.getByLabel("Import workspace JSON").setInputFiles({
      name: "wide.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ treeData })),
    });
    const tree = page.getByRole("tree", { name: "Workspace tree", exact: true });
    await tree.focus();
    await tree.press("End");
    const last = tree.locator('[data-node-path="wide/file-0999.ts"]');
    await expect(last).toBeVisible();
    await expect(last).toHaveAttribute("aria-posinset", "1000");
    await expect(last).toHaveAttribute("aria-setsize", "1000");
    await expect(tree).toBeFocused();
    expect(await tree.getByRole("treeitem").count()).toBeLessThan(150);
    await assertDomContracts(page);
    await tree.evaluate((element) => {
      element.scrollTop = element.scrollHeight / 2;
    });
    await page.getByRole("separator", { name: "Resize workspace explorer", exact: true }).focus();
    await page.keyboard.press("Shift+Tab");
    await expect(tree).toBeFocused();
    await expect(last).toBeVisible();
    await page.getByRole("button", { name: "Collapse All", exact: true }).click();
    await tree.focus();
    await tree.press("Space");
    await expect(tree.getByRole("treeitem")).toHaveCount(1);
    await assertDomContracts(page);
  });
}
