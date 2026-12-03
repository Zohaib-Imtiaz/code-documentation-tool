import { expect, test, type Locator, type Page } from "@playwright/test";

/** Freezes only inline pane playback so intermediate layout and reversals can be measured deterministically. */
async function prepare(page: Page, width = 1280, theme = "dark"): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const result = animate.call(this, frames, options);
      if (
        typeof options === "object" &&
        options.id === "dv-reveal" &&
        this.hasAttribute("data-pane-slot")
      )
        result.pause();
      return result;
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Load Sample Project", exact: true }).first().click();
  await page.evaluate((value) => {
    document.documentElement.dataset.theme = value;
  }, theme);
}

/** Seeks the active pane animation and returns the rendered layout after style/layout resolution. */
async function measure(slot: Locator, fraction: number) {
  return slot.evaluate((element, value) => {
    const effect = element.getAnimations().find((animation) => animation.id === "dv-reveal");
    if (!effect?.effect) throw new Error("Expected a retained pane layout animation");
    effect.currentTime = Number(effect.effect.getComputedTiming().duration) * value;
    const rect = element.getBoundingClientRect(),
      tree = document.getElementById("tree-container")!.getBoundingClientRect();
    const details = document.getElementById("detail-pane-container")!.getBoundingClientRect();
    const main = element.closest("main")!;
    return {
      width: rect.width,
      height: rect.height,
      treeX: tree.x,
      treeWidth: tree.width,
      detailsWidth: details.width,
      scrollX: main.scrollLeft,
      transform: getComputedStyle(element.querySelector("aside")!).transform,
    };
  }, fraction);
}

/** Completes the current animation through its real lifecycle callback. */
async function finish(slot: Locator): Promise<void> {
  await slot.evaluate((element) => {
    element
      .getAnimations()
      .find((animation) => animation.id === "dv-reveal")
      ?.finish();
  });
}

for (const width of [1280, 900, 390])
  for (const theme of ["light", "dark"]) {
    test(`queue opens and closes monotonically without horizontal workspace scrolling at ${width}px in ${theme}`, async ({
      page,
    }) => {
      await prepare(page, width, theme);
      const trigger = page.getByRole("button", { name: "Docs Queue", exact: true });
      const treeBefore = await page.locator("#tree-container").boundingBox();
      await trigger.click();
      const slot = page.locator('[data-pane-slot="true"]'),
        search = slot.getByRole("searchbox", { name: "Search documentation work queue" });
      await expect(slot).toHaveAttribute("data-reveal-open", "true");
      await expect(search).toBeFocused();
      const entry = [];
      for (const value of [0, 0.25, 0.5, 0.75, 1]) entry.push(await measure(slot, value));
      const axis = width > 700 ? "width" : "height";
      expect(entry[0][axis]).toBeLessThan(1);
      expect(entry.at(-1)![axis]).toBeGreaterThan(100);
      for (let index = 0; index < entry.length; index++) {
        const frame = entry[index];
        expect(frame.scrollX).toBe(0);
        expect(frame.transform).toBe("none");
        expect(Math.abs(frame.treeX - treeBefore!.x)).toBeLessThan(1);
        expect(Math.abs(frame.treeWidth - treeBefore!.width)).toBeLessThan(1);
        if (index) {
          expect(frame[axis]).toBeGreaterThanOrEqual(entry[index - 1][axis]);
          expect(frame.detailsWidth).toBeLessThanOrEqual(entry[index - 1].detailsWidth + 1);
        }
      }
      await finish(slot);
      await expect.poll(() => slot.evaluate((element) => element.getAnimations().length)).toBe(0);
      await search.press("Escape");
      await expect(slot).toHaveAttribute("data-reveal-open", "false");
      await expect(slot).toHaveAttribute("inert", "");
      await expect(slot).toHaveAttribute("aria-hidden", "true");
      const exit = [];
      for (const value of [0, 0.25, 0.5, 0.75, 1]) exit.push(await measure(slot, value));
      for (let index = 1; index < exit.length; index++) {
        expect(exit[index][axis]).toBeLessThanOrEqual(exit[index - 1][axis]);
        expect(exit[index].detailsWidth + 1).toBeGreaterThanOrEqual(exit[index - 1].detailsWidth);
        expect(exit[index].scrollX).toBe(0);
      }
      await finish(slot);
      await expect(slot).toHaveCount(0);
      await expect(trigger).toBeFocused();
    });
  }

test("queue reversals continue from the currently displayed width and stale exits cannot remove a reopened pane", async ({
  page,
}) => {
  await prepare(page);
  const trigger = page.getByRole("button", { name: "Docs Queue", exact: true });
  await trigger.click();
  const slot = page.locator('[data-pane-slot="true"]');
  const opening = await measure(slot, 0.45);
  await page.evaluate(async () => {
    const path = "/src/runtime/documentation-controller.ts";
    (await import(/* @vite-ignore */ path)).documentationController.closeQueue();
  });
  await expect(slot).toHaveAttribute("data-reveal-open", "false");
  expect(Math.abs((await measure(slot, 0)).width - opening.width)).toBeLessThan(1);
  const closing = await measure(slot, 0.5);
  await trigger.evaluate((element) => (element as HTMLButtonElement).click());
  await expect(slot).toHaveAttribute("data-reveal-open", "true");
  expect(Math.abs((await measure(slot, 0)).width - closing.width)).toBeLessThan(1);
  await finish(slot);
  await expect(slot).toHaveCount(1);
  await expect(slot).not.toHaveAttribute("inert");
  await expect(
    slot.getByRole("searchbox", { name: "Search documentation work queue" }),
  ).toBeFocused();
});

for (const policy of ["reduce", "none"] as const) {
  test(`queue motion policy ${policy} closes immediately without hiding workspace content`, async ({
    page,
  }) => {
    if (policy === "reduce") await page.emulateMedia({ reducedMotion: "reduce" });
    await prepare(page);
    if (policy === "none")
      await page
        .locator("html")
        .evaluate((element) => element.setAttribute("data-dv-animation", "none"));
    await page.getByRole("button", { name: "Docs Queue", exact: true }).click();
    const slot = page.locator('[data-pane-slot="true"]');
    await expect(
      slot.getByRole("searchbox", { name: "Search documentation work queue" }),
    ).toBeFocused();
    expect(await slot.evaluate((element) => element.getAnimations().length)).toBe(0);
    await page.keyboard.press("Escape");
    await expect(slot).toHaveCount(0);
    await expect(page.getByRole("tree", { name: "Workspace tree", exact: true })).toBeVisible();
    expect(
      await page
        .locator("main")
        .first()
        .evaluate((element) => element.scrollLeft),
    ).toBe(0);
  });
}
