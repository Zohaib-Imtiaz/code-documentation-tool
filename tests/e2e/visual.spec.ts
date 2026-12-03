import { holdPress, visualScale } from "../helpers/press-feedback";
import { expect, test } from "@playwright/test";

test.describe("Sequence 4 visual contracts", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/playground/components");
  });

  test("bundles all presets as SVGs and keeps decorative icons out of accessible names", async ({
    page,
  }) => {
    const fixtures = page.getByRole("article", { name: "SVG icon fixtures" });
    await expect(fixtures.getByRole("img", { name: "Settings illustration" })).toBeVisible();
    for (const name of ["lucide", "outline", "compact", "material"]) {
      const row = fixtures.locator(`[data-icon-preset="${name}"]`);
      await expect(row.locator("svg")).toHaveCount(2);
      await expect(row.locator("svg path").first()).toHaveAttribute("d", /.+/);
      await expect(row.locator("svg").first()).toHaveAttribute("aria-hidden", "true");
    }
    await expect(
      page.getByRole("button", { name: "Refresh data", exact: true }),
    ).toHaveAccessibleName("Refresh data");
  });

  test("a changed Avatar source recovers after a failed image", async ({ page }) => {
    const fixture = page.getByRole("article", { name: "Avatar recovery" });
    const avatar = fixture.getByRole("img", { name: "Recovery fixture" });
    await expect(avatar).toHaveText("RF");
    await fixture.getByRole("button", { name: "Use valid avatar image" }).click();
    await expect(avatar.locator("img")).toBeVisible();
    await expect
      .poll(() =>
        avatar
          .locator("img")
          .evaluate(
            (element) =>
              element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0,
          ),
      )
      .toBe(true);
  });

  test("stacked disclosure, selected state and independent actions use one shared contract", async ({
    page,
  }) => {
    const fixture = page.getByRole("article", { name: "Disclosure variants" });
    const disclosure = fixture.getByRole("button", { name: "Stacked selected disclosure" });
    await expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await expect(disclosure).toHaveAttribute("aria-pressed", "true");
    await fixture.getByRole("button", { name: "Sibling action" }).click();
    await expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await expect(fixture.getByRole("status", { name: "Sibling action count" })).toHaveText("1");
    await disclosure.focus();
    await page.keyboard.press("Space");
    await expect(disclosure).toHaveAttribute("aria-expanded", "true");
    await expect(fixture.getByText("Shared version-card details.")).toBeVisible();
    await expect(fixture.getByRole("button", { name: "Disabled disclosure" })).toBeDisabled();
    await page.keyboard.press("Enter");
    await expect(fixture.getByText("Shared version-card details.")).toBeHidden();
  });

  for (const theme of ["dark", "light"] as const) {
    test(`${theme}: custom badges retain 4.5:1 computed contrast and card presses keep layout fixed`, async ({
      page,
    }) => {
      if (theme === "light") await page.getByRole("button", { name: "Light", exact: true }).click();
      const fixture = page.getByRole("article", { name: "Shared field variants" });
      for (const name of ["Pale custom badge", "Dark custom badge", "Nordic custom badge"]) {
        const ratio = await fixture.getByText(name, { exact: true }).evaluate((element) => {
          const style = getComputedStyle(element);
          const luminance = (color: string): number => {
            const channels = (color.match(/[\d.]+/g) ?? [])
              .slice(0, 3)
              .map(Number)
              .map((value) => value / 255)
              .map((value) =>
                value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
              );
            return channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722;
          };
          const foreground = luminance(style.color),
            background = luminance(style.backgroundColor);
          return (
            (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
          );
        });
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      }
      const card = fixture.getByRole("button", { name: "Interactive card action" });
      await card.scrollIntoViewIfNeeded();
      const sibling = fixture.getByText("Pale custom badge");
      const before = await sibling.boundingBox();
      await holdPress(page, card);
      await expect.poll(() => visualScale(card)).toBe(0.9);
      const after = await sibling.boundingBox();
      expect(after?.x).toBe(before?.x);
      expect(after?.y).toBe(before?.y);
      await page.mouse.up();
      await expect.poll(() => visualScale(card)).toBe(1);
    });
  }

  test("reduced motion disables physical scaling on shared buttons and cards", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const name of ["Primary", "Interactive card action"]) {
      const button = page.getByRole("button", { name, exact: true });
      await holdPress(page, button);
      expect(await visualScale(button)).toBe(1);
      await page.mouse.up();
    }
  });

  test("forced colors keeps tree selection and keyboard focus visible", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    const tree = page.getByRole("tree", { name: "Component fixture tree" });
    await tree.focus();
    await page.keyboard.press("Space");
    const selected = tree.getByRole("treeitem", { selected: true });
    await expect(selected).toHaveCSS("outline-style", "solid");
    expect(
      await selected.evaluate((element) => parseFloat(getComputedStyle(element).outlineWidth)),
    ).toBeGreaterThanOrEqual(2);
    await expect(tree).toBeFocused();
  });
});
