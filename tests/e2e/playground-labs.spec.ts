import { expect, test, type Locator, type Page } from "@playwright/test";
import fs from "node:fs";

const components = [
  ...new Set(
    fs
      .readdirSync("src/components", { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== "shared")
      .flatMap((entry) =>
        fs
          .readdirSync(`src/components/${entry.name}`)
          .filter((file) => file.endsWith(".tsx"))
          .map((file) => file.slice(0, -4)),
      )
      .concat("MultiSelect", "AlertDialog"),
  ),
].sort();
const features = [
  "Header",
  "Toolbar",
  "Worktree",
  "Node Details",
  "Filters",
  "Add Node",
  "Manage Tags",
  "Version History",
  "Save Version",
  "User Settings",
  "Documentation Queue",
  "Activity Log",
  "Workspace Connect",
  "Workspace Sync",
];

async function choose(lab: Locator, name: string): Promise<void> {
  const editor = lab.getByRole("complementary", { name: "Component prop editor" });
  await editor.getByRole("button", { name: /^Component\b/ }).click();
  await editor
    .getByRole("listbox", { name: "Component", exact: true })
    .getByRole("option", { name, exact: true })
    .click();
}
async function property(lab: Locator, name: string, value: string): Promise<void> {
  const editor = lab.getByRole("complementary", { name: "Component prop editor" });
  await editor.getByRole("button", { name: new RegExp(`^${name}\\b`) }).click();
  await editor
    .getByRole("listbox", { name, exact: true })
    .getByRole("option", { name: value, exact: true })
    .click();
}
async function labs(page: Page): Promise<Locator> {
  await page.goto("/playground/components");
  return page.locator("[data-component-lab]");
}
async function feature(page: Page, name: string): Promise<Locator> {
  await page.goto(`/playground/features?feature=${encodeURIComponent(name)}`);
  return page.locator("[data-feature-preview]");
}
async function settleReveal(surface: Locator): Promise<void> {
  await expect
    .poll(() =>
      surface.evaluate((element) =>
        element
          .getAnimations()
          .every((animation) => animation.id !== "dv-reveal" || animation.playState !== "running"),
      ),
    )
    .toBe(true);
}

for (const name of components) {
  test(`interactive ${name} preview supplies consumer code`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const lab = await labs(page);
    await choose(lab, name);
    await expect(
      lab.getByRole("region", { name: "Live component preview", exact: true }),
    ).toBeVisible();
    const code = lab.getByRole("region", { name: "Copyable React code", exact: true });
    await expect(code).toContainText("export default function Example()");
    await expect(code).toContainText(name === "MultiSelect" ? "Select" : name);
    expect(errors).toEqual([]);
  });
}

test("prop changes, icon slots, reset and copy use the same consumer example", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          (window as Window & { copiedExample?: string }).copiedExample = text;
        },
      },
    }),
  );
  const lab = await labs(page);
  await property(lab, "variant", "warning");
  await lab.getByRole("textbox", { name: "label", exact: true }).fill("Review changes");
  const preview = lab.getByRole("region", { name: "Live component preview", exact: true });
  await expect(preview.getByRole("button", { name: "Review changes" })).toBeVisible();
  await expect(preview.getByRole("button").locator("svg")).toHaveCount(1);
  const source = await lab.getByRole("region", { name: "Copyable React code" }).textContent();
  expect(source).toContain('variant={"warning"}');
  expect(source).toContain('startIcon={<Icon name="save" />}');
  await lab.getByRole("button", { name: "Copy code", exact: true }).click();
  expect(
    await page.evaluate(() => (window as Window & { copiedExample?: string }).copiedExample),
  ).toBe(source);
  await expect(page.getByRole("status").filter({ hasText: "React example copied." })).toBeVisible();
  await lab.getByRole("button", { name: "Reset props" }).click();
  await expect(preview.getByRole("button", { name: "Save changes" })).toBeVisible();
});

test("clipboard failure is actionable local feedback", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw new Error("Permission denied");
        },
      },
    }),
  );
  const lab = await labs(page);
  await lab.getByRole("button", { name: "Copy code" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Clipboard is unavailable" }),
  ).toBeVisible();
  await expect(lab.getByRole("region", { name: "Copyable React code" })).toContainText(
    "export default function Example()",
  );
});

for (const theme of ["light", "dark"]) {
  for (const mode of ["Select", "MultiSelect"]) {
    test(`${mode} search has one contained focus ring and nonshrinking scroll options in ${theme}`, async ({
      page,
    }) => {
      const lab = await labs(page);
      await choose(lab, mode);
      if ((await page.locator("html").getAttribute("data-theme")) !== theme)
        await page.getByRole("button", { name: /^(Light|Dark)$/ }).click();
      await lab.getByRole("checkbox", { name: "searchable", exact: true }).check();
      await lab.getByRole("spinbutton", { name: "maxDropdownHeight", exact: true }).fill("128");
      const preview = lab.getByRole("region", { name: "Live component preview" });
      await preview.getByRole("button", { name: /^Configured selection:/ }).click();
      const search = preview.getByRole("textbox", {
        name: "Search Configured selection",
        exact: true,
      });
      await expect(search).toBeFocused();
      const popup = preview.locator("[data-popover-surface]");
      await settleReveal(popup);
      const anchor = preview.locator("[data-popover-root]"),
        anchorBox = await anchor.boundingBox(),
        popupBox = await popup.boundingBox();
      expect(Math.abs(anchorBox!.width - popupBox!.width)).toBeLessThan(1.1);
      const focus = await search.evaluate((input) => ({
        own: getComputedStyle(input).outlineOffset,
        shadow: getComputedStyle(input).boxShadow,
        parent: getComputedStyle(input.parentElement!).outlineStyle,
        panel: getComputedStyle(input.parentElement!.parentElement!).outlineStyle,
      }));
      expect(parseFloat(focus.own)).toBeLessThanOrEqual(-2);
      expect(focus.shadow).toBe("none");
      expect(focus.parent).toBe("none");
      expect(focus.panel).toBe("none");
      const list = preview.getByRole("listbox", { name: "Configured selection", exact: true });
      expect(await list.evaluate((element) => element.tagName)).toBe("UL");
      expect(
        await list
          .getByRole("option")
          .evaluateAll((items) =>
            items.every(
              (item) => item.tagName === "LI" && item.getBoundingClientRect().height >= 31.9,
            ),
          ),
      ).toBe(true);
      const dimensions = await list.evaluate((element) => ({
        height: element.clientHeight,
        scroll: element.scrollHeight,
      }));
      expect(dimensions.height).toBeLessThanOrEqual(128);
      expect(dimensions.scroll).toBeGreaterThan(dimensions.height);
      await search.fill("not-a-real-option");
      await expect(list.getByRole("option")).toHaveCount(0);
      await expect(preview.getByRole("status")).toHaveText("No options found.");
      expect(await list.evaluate((element) => element.clientHeight)).toBe(0);
      await page.keyboard.press("Escape");
      await expect(preview.getByRole("button", { name: /^Configured selection:/ })).toBeFocused();
    });
  }
}

for (const placement of [
  "bottom-left",
  "bottom-center",
  "bottom-right",
  "top-left",
  "top-center",
  "top-right",
  "left-center",
  "right-center",
]) {
  test(`Select placement ${placement} is editable and minimum trigger width equals popup width`, async ({
    page,
  }) => {
    const lab = await labs(page);
    await choose(lab, "Select");
    await property(lab, "placement", placement);
    const preview = lab.getByRole("region", { name: "Live component preview" }),
      trigger = preview.getByRole("button", { name: /^Configured selection:/ });
    await trigger.click();
    const popup = preview.locator("[data-popover-surface]");
    await expect(popup).toBeVisible();
    await settleReveal(popup);
    const box = await trigger.boundingBox(),
      panel = await popup.boundingBox();
    expect(box).not.toBeNull();
    expect(panel).not.toBeNull();
    expect(Math.abs(box!.width - panel!.width)).toBeLessThan(1.1);
    if (placement.startsWith("bottom"))
      expect(panel!.y).toBeGreaterThanOrEqual(box!.y + box!.height);
    if (placement.startsWith("top"))
      expect(panel!.y + panel!.height).toBeLessThanOrEqual(box!.y + 1);
    if (placement === "left-center")
      expect(panel!.x + panel!.width).toBeLessThanOrEqual(box!.x + 1);
    if (placement === "right-center") expect(panel!.x).toBeGreaterThanOrEqual(box!.x + box!.width);
    await expect(lab.getByRole("region", { name: "Copyable React code" })).toContainText(
      `placement={"${placement}"}`,
    );
  });
}

test("multiselect chip removal updates both preview and controlled consumer source", async ({
  page,
}) => {
  const lab = await labs(page);
  await choose(lab, "MultiSelect");
  const preview = lab.getByRole("region", { name: "Live component preview" });
  await preview.getByRole("button", { name: "Remove Frontend" }).click();
  await expect(preview.getByRole("button", { name: "Remove Frontend" })).toHaveCount(0);
  await expect(preview.getByRole("button", { name: "Remove Backend" })).toBeVisible();
  await expect(lab.getByRole("textbox", { name: "selection", exact: true })).toHaveValue("backend");
  await expect(lab.getByRole("region", { name: "Copyable React code" })).toContainText(
    'useState<readonly string[]>(["backend"])',
  );
});

test("Card padding and Disclosure flush geometry do not depend on selection or expansion", async ({
  page,
}) => {
  const lab = await labs(page);
  await choose(lab, "Card");
  await property(lab, "padding", "none");
  const preview = lab.getByRole("region", { name: "Live component preview" });
  for (const state of ["default", "selected", "success"]) {
    await property(lab, "state", state);
    expect(
      await preview
        .locator("section")
        .evaluate((element) =>
          ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"].map((key) =>
            getComputedStyle(element).getPropertyValue(
              key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
            ),
          ),
        ),
    ).toEqual(["0px", "0px", "0px", "0px"]);
  }
  await choose(lab, "ExpandableCard");
  for (const state of ["default", "selected", "success"]) {
    await property(lab, "state", state);
    const card = preview.locator("[data-expandable-card]");
    for (const expanded of [false, true]) {
      await lab.getByRole("checkbox", { name: "expanded", exact: true }).setChecked(expanded);
      expect(await card.evaluate((element) => getComputedStyle(element).padding)).toBe("0px");
      expect(
        await card
          .locator("[aria-expanded]")
          .evaluate((element) => getComputedStyle(element).padding),
      ).toBe("0px");
    }
  }
});

test("Snackbar pauses expiry for pointer, keyboard focus and hidden tabs and never steals focus", async ({
  page,
}) => {
  const lab = await labs(page);
  await choose(lab, "Snackbar");
  await page.clock.install();
  await lab.getByRole("spinbutton", { name: "duration", exact: true }).fill("5000");
  const preview = lab.getByRole("region", { name: "Live component preview" }),
    notification = preview.locator("[data-snackbar]");
  await notification.hover();
  await page.clock.fastForward(6000);
  await expect(notification).not.toHaveAttribute("aria-hidden", "true");
  const action = notification.getByRole("button", { name: "Undo" });
  await action.focus();
  await page.mouse.move(0, 0);
  await page.clock.fastForward(6000);
  await expect(action).toBeFocused();
  await expect(notification).not.toHaveAttribute("aria-hidden", "true");
  await preview.getByRole("button", { name: "Show snackbar" }).focus();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.fastForward(6000);
  await expect(notification).not.toHaveAttribute("aria-hidden", "true");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.fastForward(6000);
  await expect(preview.getByRole("button", { name: "Show snackbar" })).toBeFocused();
  await expect(lab.getByRole("checkbox", { name: "open", exact: true })).not.toBeChecked();
});

for (const name of features) {
  test(`feature playground isolates ${name}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const preview = await feature(page, name);
    await expect(preview).toHaveCount(1);
    await expect(preview).toHaveAttribute("data-feature-preview", name);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(page.locator("#tree-container")).toHaveCount(0);
    if (name !== "Node Details")
      await expect(page.locator("#detail-pane-container")).toHaveCount(0);
    if (name !== "Toolbar") await expect(page.locator("#search-input")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test("details edits and reset affect only the selected feature fixture", async ({ page }) => {
  const preview = await feature(page, "Node Details");
  const before = await page.evaluate(async () => {
    const url = "/src/state/application-store.ts";
    const module = await import(/* @vite-ignore */ url);
    return JSON.stringify(module.applicationStore.getSnapshot());
  });
  await preview.getByRole("button", { name: "Edit Details", exact: true }).click();
  await preview.getByRole("textbox", { name: "Node Name", exact: true }).fill("Renamed.tsx");
  await preview.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(preview.getByRole("heading", { name: "Renamed.tsx" })).toBeVisible();
  const after = await page.evaluate(async () => {
    const url = "/src/state/application-store.ts";
    const module = await import(/* @vite-ignore */ url);
    return JSON.stringify(module.applicationStore.getSnapshot());
  });
  expect(after).toBe(before);
  await page.getByRole("button", { name: "Reset fixture" }).click();
  await expect(preview.getByRole("heading", { name: "App.tsx" })).toBeVisible();
});

for (const name of ["Filters", "Add Node"]) {
  test(`${name} pairs layer and tags in columns and becomes one column on a narrow viewport`, async ({
    page,
  }) => {
    await feature(page, name);
    await page.getByRole("button", { name: `Open ${name}`, exact: true }).click();
    const dialog = page.getByRole("dialog", {
      name: name === "Filters" ? "Filter Workspace" : "Add New Directory Node",
      exact: true,
    });
    const layer = dialog
        .getByRole("button", { name: /^Architectural Layer\b/ })
        .locator("xpath=ancestor::*[@data-popover-root][1]"),
      tags = dialog
        .getByRole("button", { name: /^Content Tags\b/ })
        .locator("xpath=ancestor::*[@data-popover-root][1]");
    const left = await layer.boundingBox(),
      right = await tags.boundingBox();
    expect(right!.x).toBeGreaterThan(left!.x + left!.width);
    expect(Math.abs(left!.y - right!.y)).toBeLessThan(2);
    await page.setViewportSize({ width: 390, height: 844 });
    const narrowLeft = await layer.boundingBox(),
      narrowRight = await tags.boundingBox();
    expect(Math.abs(narrowLeft!.x - narrowRight!.x)).toBeLessThan(2);
    expect(narrowRight!.y).toBeGreaterThan(narrowLeft!.y);
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(
      true,
    );
  });
}

test("add-node Enter submission and required-name feedback remain functional", async ({ page }) => {
  await feature(page, "Add Node");
  await page.getByRole("button", { name: "Open Add Node" }).click();
  const dialog = page.getByRole("dialog", { name: "Add New Directory Node" }),
    input = dialog.getByRole("textbox", { name: "Node Name", exact: true });
  await input.press("Enter");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await input.fill("NewFile.ts");
  await input.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("log", { name: "Feature playground events" })).toContainText(
    "Added NewFile.ts",
  );
});

test("version history starts with the active version expanded, sorts descending and keeps every card flush", async ({
  page,
}) => {
  await feature(page, "Version History");
  await page.getByRole("button", { name: "Open Version History" }).click();
  const dialog = page.getByRole("dialog", { name: "Version History Snapshots" }),
    cards = dialog.locator("[data-expandable-card]");
  expect(await cards.locator("[aria-expanded] strong").allTextContents()).toEqual([
    "v3.0",
    "v2.0",
    "v1.0",
  ]);
  await expect(cards.first().locator("[aria-expanded]")).toHaveAttribute("aria-expanded", "true");
  for (const index of [0, 1, 2]) {
    const card = cards.nth(index);
    if (index > 0) await card.locator("[aria-expanded]").click();
    expect(await card.evaluate((element) => getComputedStyle(element).padding)).toBe("0px");
    expect(
      await card
        .locator("[aria-expanded]")
        .evaluate((element) => getComputedStyle(element).padding),
    ).toBe("0px");
    await expect(card.getByRole("button", { name: /View Activity Log/ })).toBeVisible();
  }
});
