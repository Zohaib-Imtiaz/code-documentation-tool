import { holdPress, visualScale } from "../helpers/press-feedback";
import { expect, test } from "@playwright/test";

test.describe("Component Playground", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/playground/components");
    await expect(page.getByRole("heading", { name: "Component Playground" })).toBeVisible();
  });

  test("exposes the requested Button variants and states", async ({ page }) => {
    for (const name of [
      "Primary",
      "Secondary",
      "Default",
      "Text",
      "Danger",
      "Warning",
      "Success",
    ]) {
      await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
    }
    const loading = page.locator("#buttons").getByRole("button", { name: "Save changes" });
    await loading.click();
    await expect(loading).toHaveAttribute("aria-busy", "true");
    await expect(loading).toHaveAttribute("aria-disabled", "true");
    await expect(page.getByRole("button", { name: "Disabled action" })).toBeDisabled();
  });

  test("presses the button visual surface to 0.9 without scaling its native hit target", async ({
    page,
  }) => {
    const button = page.getByRole("button", { name: "Primary", exact: true });
    const sibling = page.getByRole("button", { name: "Secondary", exact: true });
    await button.scrollIntoViewIfNeeded();
    const siblingBefore = await sibling.boundingBox();
    const before = await button.boundingBox();
    await holdPress(page, button);
    await expect.poll(() => visualScale(button)).toBe(0.9);
    expect(await button.evaluate((element) => getComputedStyle(element).transform)).toBe("none");
    expect(await button.boundingBox()).toEqual(before);
    const siblingDuring = await sibling.boundingBox();
    expect(siblingDuring?.x).toBe(siblingBefore?.x);
    expect(siblingDuring?.y).toBe(siblingBefore?.y);
    await page.mouse.up();
    await expect.poll(() => visualScale(button)).toBe(1);
  });

  test("programmatic activation does not replay a physical press after release", async ({
    page,
  }) => {
    const button = page.getByRole("button", { name: "Primary", exact: true });
    await button.evaluate((element) => (element as HTMLButtonElement).click());
    expect(await visualScale(button)).toBe(1);
  });

  test("lays out component examples as four cards per row on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    const positions = await page
      .locator("#foundations .component-card-grid > .component-card")
      .evaluateAll((elements) =>
        elements.slice(0, 4).map((element) => {
          const rect = element.getBoundingClientRect();
          return { left: Math.round(rect.left), top: Math.round(rect.top) };
        }),
      );
    expect(new Set(positions.map((position) => position.left)).size).toBe(4);
    expect(new Set(positions.map((position) => position.top)).size).toBe(1);
  });

  test("keeps menu semantics separate from form popovers", async ({ page }) => {
    await page.getByRole("button", { name: "Workspace actions" }).click();
    const menu = page.getByRole("menu", { name: "Workspace actions" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Connect workspace" })).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Connect workspace" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem", { name: "Rescan workspace" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await page.getByRole("button", { name: "Open dialog" }).click();
    await expect(page.getByRole("dialog", { name: "Component dialog" })).toBeVisible();
  });

  test("keeps generic dropdown content out of menu semantics", async ({ page }) => {
    await page.getByRole("button", { name: "Generic dropdown" }).click();
    await expect(page.getByRole("status", { name: "Dropdown content" })).toBeVisible();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByText("Dropdown content")).toBeHidden();
  });

  test("supports dialog focus restoration and escape", async ({ page }) => {
    const trigger = page.getByRole("button", { name: "Open dialog" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Component dialog" });
    await expect(dialog).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    const viewport = page.viewportSize();
    expect(dialogBox).not.toBeNull();
    expect(viewport).not.toBeNull();
    expect(
      Math.abs((dialogBox?.x ?? 0) + (dialogBox?.width ?? 0) / 2 - (viewport?.width ?? 0) / 2),
    ).toBeLessThan(3);
    expect(
      Math.abs((dialogBox?.y ?? 0) + (dialogBox?.height ?? 0) / 2 - (viewport?.height ?? 0) / 2),
    ).toBeLessThan(3);
    await expect(dialog.getByRole("textbox", { name: "Dialog value" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("exposes alert dialog semantics and an explicit action", async ({ page }) => {
    await page.getByRole("button", { name: "Open alert dialog" }).click();
    const alert = page.getByRole("alertdialog", { name: "Discard draft?" });
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("button", { name: "Discard draft" })).toBeVisible();
    await page.getByRole("button", { name: "Keep draft" }).click();
    await expect(alert).toBeHidden();
  });

  test("supports single, searchable, and multiple selection", async ({ page }) => {
    const single = page.getByRole("button", { name: /^Single Select\b/ });
    await single.click();
    const singleList = page.getByRole("listbox", { name: "Single Select" }).first();
    await expect(singleList).toBeVisible();
    await singleList.press("ArrowDown");
    await singleList.press("Enter");
    await expect(single).toContainText("Backend");

    const searchable = page.getByRole("button", { name: /^Searchable Select\b/ });
    await searchable.click();
    const search = page.getByRole("textbox", { name: "Search Searchable Select" });
    await search.fill("docs");
    await expect(page.getByRole("option", { name: /Documentation/ })).toBeVisible();
    await page.keyboard.press("Escape");

    await single.click();
    const selectedOption = page.getByRole("option", { name: /Backend/ });
    await expect(selectedOption.locator('[data-select-color-indicator="true"]')).toHaveCSS(
      "background-color",
      "rgb(34, 197, 94)",
    );
    await expect(selectedOption.locator('[data-select-check="true"] svg')).toHaveCount(1);
    const selectedBackground = await selectedOption.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    expect(selectedBackground).not.toBe("rgba(0, 0, 0, 0)");
    await page.keyboard.press("Escape");

    const multiple = page.getByRole("button", { name: /^MultiSelect\b/ });
    const removeFrontend = page
      .getByRole("article", { name: "MultiSelect", exact: true })
      .getByRole("button", { name: "Remove Frontend" });
    await expect(removeFrontend).toBeVisible();
    await removeFrontend.click();
    await expect(removeFrontend).toBeHidden();
    await expect(multiple).toHaveAccessibleName(/Select…/);
    await multiple.click();
    const multiList = page.getByRole("listbox", { name: "MultiSelect" });
    await expect(multiList).toHaveAttribute("aria-multiselectable", "true");
    await multiList.press("ArrowDown");
    await multiList.press("Space");
    await expect(
      page
        .getByRole("article", { name: "MultiSelect", exact: true })
        .getByRole("button", { name: "Remove Backend" }),
    ).toBeVisible();

    for (const [label, placement] of [
      ["Single bottom-right", "bottom-right"],
      ["Searchable top-left", "top-left"],
      ["Multiple left-center", "left-center"],
      ["Searchable multiple right-center", "right-center"],
    ] as const) {
      const trigger = page.getByRole("button", { name: label });
      await trigger.click();
      await expect(
        page.locator(`[data-popover-surface][data-requested-placement="${placement}"]`),
      ).toBeVisible();
      await page.keyboard.press("Escape");
    }
  });

  test("keeps long Select option sets inside a scrollable maximum height", async ({ page }) => {
    await page.getByRole("button", { name: /^Single Select\b/ }).click();
    const listbox = page.getByRole("listbox", { name: "Single Select" });
    const metrics = await listbox.evaluate((element) => ({
      clientHeight: element.clientHeight,
      scrollHeight: element.scrollHeight,
      maxHeight: getComputedStyle(element).maxHeight,
      overflowY: getComputedStyle(element).overflowY,
    }));
    expect(metrics.overflowY).toBe("auto");
    expect(metrics.maxHeight).not.toBe("none");
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);
  });

  test("applies light-theme tokens to selection controls and tree selection", async ({ page }) => {
    const single = page.getByRole("button", { name: /^Single Select\b/ });
    const darkBackground = await single
      .locator(":scope > [data-press-surface]")
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    await page.getByRole("button", { name: "Light", exact: true }).click();
    await expect(page.locator("body")).toHaveClass(/light-mode/);
    const lightBackground = await single
      .locator(":scope > [data-press-surface]")
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(lightBackground).not.toBe(darkBackground);

    const tree = page.getByRole("tree", { name: "Component fixture tree" });
    await tree.focus();
    await page.keyboard.press("Space");
    const selected = tree.getByRole("treeitem", { selected: true });
    await expect(selected).toBeVisible();
    await expect(selected).toHaveCSS("color", "rgb(15, 23, 42)");
    await expect(page.getByRole("log", { name: "Component playground activity log" })).toHaveCSS(
      "background-color",
      "rgb(236, 239, 244)",
    );
  });

  test("uses a simple non-rotating hover treatment for dialog close buttons", async ({ page }) => {
    await page.getByRole("button", { name: "Open dialog" }).click();
    const close = page
      .getByRole("dialog", { name: "Component dialog" })
      .getByRole("button", { name: "Close dialog" });
    await close.hover();
    const rotation = await close.evaluate((element) => {
      const transform = getComputedStyle(element).transform;
      const matrix = transform === "none" ? new DOMMatrix() : new DOMMatrix(transform);
      return { b: matrix.b, c: matrix.c };
    });
    expect(Math.abs(rotation.b)).toBeLessThan(0.001);
    expect(Math.abs(rotation.c)).toBeLessThan(0.001);
  });

  test("renders and dismisses all eight popup placements", async ({ page }) => {
    const placements = [
      "bottom-left",
      "bottom-center",
      "bottom-right",
      "top-left",
      "top-center",
      "top-right",
      "left-center",
      "right-center",
    ];
    for (const placement of placements) {
      const trigger = page.getByRole("button", { name: placement, exact: true });
      await expect(trigger.locator("..")).toHaveCSS("position", "relative");
      await trigger.click();
      const popup = page.locator(`[data-popover-surface][data-requested-placement="${placement}"]`);
      await expect(popup).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(popup).toBeHidden();
    }
  });

  test("formats event log entries with date, user, and message", async ({ page }) => {
    await page.getByRole("button", { name: "Primary", exact: true }).click();
    await expect(
      page.getByRole("log", { name: "Component playground activity log" }),
    ).toContainText(/\d{4}-\d{2}-\d{2} \d{2}:\d{2} \| user_default : primary clicked/);
  });

  test("provides a keyboard-operable tree composite", async ({ page }) => {
    const tree = page.getByRole("tree", { name: "Component fixture tree" });
    await expect(tree.getByRole("treeitem").first()).toContainText("Core");
    await expect(tree.getByRole("treeitem").filter({ hasText: "Button.tsx" })).toContainText("UI");
    await expect(tree).not.toContainText("Selected");
    await tree.focus();
    await expect(tree).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("End");
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    await expect(tree).toHaveAttribute("aria-activedescendant", /item-/);
  });

  test("preserves field associations across native controls", async ({ page }) => {
    const workspace = page.getByLabel("Workspace name");
    await expect(workspace).toHaveValue("directory-visualizer");
    await expect(workspace).toHaveAttribute("aria-describedby", /description/);
    await expect(page.getByLabel("Include generated files")).toBeVisible();
    await expect(page.getByLabel("Theme color")).toHaveAttribute("type", "color");
    await expect(page.getByRole("button", { name: /Choose fixture$/ })).toBeVisible();
    await expect(page.getByText("No file selected")).toBeVisible();
    await page.getByRole("button", { name: "Open side pane" }).click();
    const pane = page.getByRole("dialog", { name: "Review queue" });
    await expect(pane).toBeVisible();
    await expect(pane.getByRole("button", { name: "Close Review queue" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(pane).toBeHidden();
    await page.getByRole("button", { name: "Open side pane" }).click();
    await expect(pane).toBeVisible();
    await page.getByRole("button", { name: "Close Review queue" }).click();
    await expect(pane).toBeHidden();
    await expect(page.getByRole("button", { name: "Open side pane" })).toBeFocused();
  });

  test("keeps disclosure state and sibling actions independent", async ({ page }) => {
    const disclosure = page.getByRole("button", { name: /Expandable rule card/ });
    await expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await disclosure.click();
    await expect(disclosure).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByText("This details region is controlled by a disclosure button."),
    ).toBeVisible();
    await page.getByRole("button", { name: "Edit" }).click();
    await disclosure.click();
    await expect(
      page.getByText("This details region is controlled by a disclosure button."),
    ).toBeHidden();
  });

  test("resizes panes by keyboard within explicit limits", async ({ page }) => {
    const separator = page.getByRole("separator", { name: "Resize playground explorer" });
    await expect(separator).toHaveAttribute("aria-valuenow", "220");
    await separator.focus();
    await page.keyboard.press("ArrowRight");
    await expect(separator).toHaveAttribute("aria-valuenow", "232");
    await page.keyboard.press("End");
    await expect(separator).toHaveAttribute("aria-valuenow", "360");
    await page.keyboard.press("ArrowRight");
    await expect(separator).toHaveAttribute("aria-valuenow", "360");
    await page.keyboard.press("Home");
    await expect(separator).toHaveAttribute("aria-valuenow", "160");
  });
});
