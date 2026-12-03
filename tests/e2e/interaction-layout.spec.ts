import { visualScale } from "../helpers/press-feedback";
import { expect, test, type Locator, type Page } from "@playwright/test";

async function fixture(page: Page): Promise<Locator> {
  await page.goto("/playground/components");
  await page.evaluate(async () => {
    const path = "/tests/helpers/mount-interaction-fixtures.ts";
    const { mountInteractionFixtures } = await import(path);
    const container = document.createElement("div");
    container.style.cssText =
      "position:fixed;top:16px;left:16px;width:440px;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);overflow:auto;z-index:1000;padding:16px;background:var(--dv-surface)";
    document.body.append(container);
    mountInteractionFixtures(container);
  });
  return page.getByRole("region", { name: "Boundary interaction fixtures" });
}

async function edgeClick(page: Page, control: Locator, corner: number): Promise<void> {
  await control.scrollIntoViewIfNeeded();
  const box = await control.boundingBox();
  expect(box).not.toBeNull();
  const left = corner % 2 === 0,
    top = corner < 2;
  // Three pixels inside avoids the clipped pixels outside rounded corners.
  await page.mouse.move(box!.x + (left ? 3 : box!.width - 3), box!.y + (top ? 3 : box!.height - 3));
  await page.mouse.down();
  if ((await control.getAttribute("data-press-feedback")) === "true") {
    const reduced = await page.evaluate(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    await expect.poll(() => visualScale(control)).toBe(reduced ? 1 : 0.9);
  }
  await page.mouse.up();
}

test("border clicks and repeated clicks during 0.9 visual press activate exactly once on buttons and cards", async ({
  page,
}) => {
  const region = await fixture(page);
  for (const [name, count] of [
    ["Edge button", "Button activations"],
    ["Edge card", "Card activations"],
  ]) {
    const control = region.getByRole("button", { name, exact: true }),
      before = await control.boundingBox();
    for (let corner = 0; corner < 4; corner++) {
      await edgeClick(page, control, corner);
      await expect(region.getByLabel(count)).toHaveText(String(corner + 1));

      expect(await control.evaluate((element) => getComputedStyle(element).transform)).toBe("none");
      await expect.poll(() => visualScale(control)).toBe(1);
      expect(await control.boundingBox()).toEqual(before);
    }
    await control.focus();
    await page.keyboard.press("Enter");
    await expect(region.getByLabel(count)).toHaveText("5");
    await control.focus();
    await page.keyboard.press("Space");
    await expect(region.getByLabel(count)).toHaveText("6");
  }
});

test("native drag cancellation and disabled/loading/nested actions keep their own activation behavior", async ({
  page,
}) => {
  const region = await fixture(page),
    button = region.getByRole("button", { name: "Edge button", exact: true });
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 10, box.y + box.height + 10);
  await page.mouse.up();
  await expect(region.getByLabel("Button activations")).toHaveText("0");
  for (const name of ["Disabled edge button", "Loading edge button"])
    await edgeClick(page, region.getByRole("button", { name, exact: true }), 0);
  await expect(region.getByLabel("Button activations")).toHaveText("0");
  await region.getByRole("button", { name: "Nested action", exact: true }).click();
  await expect(region.getByLabel("Nested activations")).toHaveText("1");
  await expect(region.getByLabel("Card activations")).toHaveText("0");
});

test("single and multiple Select, disclosure and menu item borders trigger their actual action", async ({
  page,
}) => {
  const region = await fixture(page);
  for (const name of ["Boundary single", "Boundary multiple"]) {
    const control = region.getByRole("button", { name: new RegExp(`^${name}`) });
    const target = name.endsWith("multiple")
      ? control
          .locator("xpath=ancestor::*[@data-popover-root][1]")
          .locator("[class*='multiTrigger']")
      : control;
    for (let corner = 0; corner < 4; corner++) {
      await edgeClick(page, target, corner);
      await expect(control).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Escape");
      await expect(control).toHaveAttribute("aria-expanded", "false");
    }
  }
  const disclosure = region.getByRole("button", { name: "Edge disclosure", exact: true });
  for (let corner = 0; corner < 4; corner++) {
    await edgeClick(page, disclosure, corner);
    await expect(disclosure).toHaveAttribute("aria-expanded", corner % 2 === 0 ? "true" : "false");
  }
  for (let corner = 0; corner < 4; corner++) {
    await region.getByRole("button", { name: "Edge menu", exact: true }).click();
    await edgeClick(page, region.getByRole("menuitem", { name: "Edge menu item" }), corner);
    await expect(region.getByLabel("Menu activations")).toHaveText(String(corner + 1));
  }
});

test("motion opt-out policy keeps both semantic and visual surfaces motionless", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const region = await fixture(page);
  const control = region.getByRole("button", { name: "Edge button", exact: true });
  await edgeClick(page, control, 0);
  await expect(region.getByLabel("Button activations")).toHaveText("1");
  expect(await visualScale(control)).toBe(1);
});

for (const theme of ["light", "dark"]) {
  test(`Filters use their full tag column and aligned help above the controls in ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/playground/features?feature=Filters");
    if ((await page.locator("html").getAttribute("data-theme")) !== theme)
      await page.getByRole("button", { name: /^(Light|Dark)$/ }).click();
    await page.getByRole("button", { name: "Open Filters", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Filter Workspace" });
    const tags = dialog.getByRole("button", { name: /^Content Tags/ }),
      layer = dialog.getByRole("button", { name: /^Architectural Layer/ });
    const geometry = await tags.evaluate((element) => {
      const root = element.closest("[data-popover-root]")!,
        field = root.parentElement!,
        help = document.getElementById(element.getAttribute("aria-describedby")!)!;
      return {
        root: root.getBoundingClientRect().toJSON(),
        field: field.getBoundingClientRect().toJSON(),
        help: help.getBoundingClientRect().toJSON(),
      };
    });
    expect(Math.abs(geometry.root.width - geometry.field.width)).toBeLessThan(1);
    expect(geometry.help.bottom).toBeLessThanOrEqual(geometry.root.top);
    const layerBox = await layer.boundingBox();
    expect(Math.abs(layerBox!.y - geometry.root.y)).toBeLessThan(1);
    await tags.click();
    const popup = tags
      .locator("xpath=ancestor::*[@data-popover-root][1]")
      .locator("[data-popover-surface]");
    await expect
      .poll(async () => Math.abs((await popup.boundingBox())!.width - geometry.root.width))
      .toBeLessThan(1);
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    );
  });

  test(`Tag rule content has an inset, standard-size actions and a flush disclosure frame in ${theme}`, async ({
    page,
  }) => {
    await page.goto("/playground/features?feature=Manage%20Tags");
    if ((await page.locator("html").getAttribute("data-theme")) !== theme)
      await page.getByRole("button", { name: /^(Light|Dark)$/ }).click();
    await page.getByRole("button", { name: "Open Manage Tags", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Manage Architectural Layers & Content Tags" });
    for (const kind of ["layer", "content"]) {
      const card = dialog.locator(`[data-tag-rule-kind="${kind}"] [data-expandable-card]`).first(),
        disclosure = card.locator("button[aria-expanded]");
      expect(await card.evaluate((element) => getComputedStyle(element).padding)).toBe("0px");
      const box = (await disclosure.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(32);
      const remove = card.getByRole("button", { name: /^Remove/ }),
        removeBox = (await remove.boundingBox())!,
        cardBox = (await card.boundingBox())!;
      expect(removeBox.height).toBeGreaterThanOrEqual(32);
      expect(cardBox.x + cardBox.width - removeBox.x - removeBox.width).toBeGreaterThanOrEqual(8);
      expect(removeBox.y - cardBox.y).toBeGreaterThanOrEqual(4);
      await disclosure.click();
      const firstInput = card.getByRole("textbox").first();
      await expect(firstInput).toBeVisible();
      const inputBox = (await firstInput.boundingBox())!;
      expect(inputBox.x - cardBox.x).toBeGreaterThanOrEqual(10);
      expect(cardBox.x + cardBox.width - inputBox.x - inputBox.width).toBeGreaterThanOrEqual(10);
      expect(await card.evaluate((element) => getComputedStyle(element).padding)).toBe("0px");
    }
  });

  for (const width of [1920, 1100, 390]) {
    test(`version content and comparison controls fit without overlap at ${width}px in ${theme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/playground/features?feature=Version%20History");
      if ((await page.locator("html").getAttribute("data-theme")) !== theme)
        await page.getByRole("button", { name: /^(Light|Dark)$/ }).click();
      await page.getByRole("button", { name: "Open Version History", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Version History Snapshots" }),
        cards = dialog.locator("[data-expandable-card]");
      await expect(cards.first().locator("button[aria-expanded]")).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      expect(await cards.locator("[aria-expanded] strong").allTextContents()).toEqual([
        "v3.0",
        "v2.0",
        "v1.0",
      ]);
      const frame = (await cards.first().boundingBox())!,
        log = cards.first().getByRole("log"),
        logBox = (await log.boundingBox())!;
      expect(logBox.x - frame.x).toBeGreaterThanOrEqual(10);
      expect(frame.x + frame.width - logBox.x - logBox.width).toBeGreaterThanOrEqual(10);
      const compare = dialog.getByRole("region", { name: "Compare versions" });
      const controls = [
        compare.getByRole("button", { name: /^From/ }),
        compare.getByRole("button", { name: /^To/ }),
        compare.getByRole("button", { name: "Compare", exact: true }),
      ];
      const boxes = await Promise.all(controls.map((control) => control.boundingBox()));
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!,
            b = boxes[j]!;
          expect(
            a.x + a.width <= b.x ||
              b.x + b.width <= a.x ||
              a.y + a.height <= b.y ||
              b.y + b.height <= a.y,
          ).toBe(true);
        }
      expect(await compare.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      );
      await controls[2].click();
      await expect(compare.getByText("Added", { exact: true }).first()).toBeVisible();
      expect(await cards.first().evaluate((element) => getComputedStyle(element).padding)).toBe(
        "0px",
      );
    });
  }
}

test("Snackbar navigation exposes all tones and opens a configured, copyable prop editor", async ({
  page,
}) => {
  await page.goto("/playground/components");
  await page
    .getByRole("navigation", { name: "Playground sections" })
    .getByRole("link", { name: "Snackbar", exact: true })
    .click();
  const section = page.locator("#snackbars");
  await expect(section).toBeInViewport();
  for (const tone of ["neutral", "info", "success", "warning", "error"])
    await expect(section.getByText(`${tone}: Example notification`, { exact: true })).toBeVisible();
  await section
    .getByRole("link", { name: "Configure Snackbar props and copy its React example" })
    .click();
  const lab = page.locator("[data-component-lab]"),
    preview = lab.getByRole("region", { name: "Live component preview" });
  await expect(lab.getByRole("spinbutton", { name: "duration", exact: true })).toBeVisible();
  await expect(preview.getByRole("status")).toContainText("Your changes have been saved.");
  await expect(lab.getByRole("region", { name: "Copyable React code" })).toContainText(
    "components/Snackbar/Snackbar",
  );
});
