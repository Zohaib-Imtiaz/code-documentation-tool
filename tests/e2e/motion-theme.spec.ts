import { expect, test, type Page } from "@playwright/test";
import { visualScale as buttonScale } from "../helpers/press-feedback";

async function motionFixture(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__dvMotionRecords = [];
    const original = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      const effect = original.call(this, keyframes, options);
      if (typeof options === "object" && options.id === "dv-reveal")
        window.__dvMotionRecords.push({
          id: this.id,
          label: this.getAttribute("aria-label"),
          open: this.getAttribute("data-reveal-open"),
          inert: this.hasAttribute("inert"),
          hidden: this.getAttribute("aria-hidden"),
          frames: effect.effect instanceof KeyframeEffect ? effect.effect.getKeyframes() : [],
        });
      return effect;
    };
  });
  await page.goto("/playground/components");
  await expect(page.locator("[data-motion-fixtures]")).toBeVisible();
}

test("lazy-page loading status is centered while the application chunk is delayed", async ({
  page,
}) => {
  await page.route(/\/src\/app\/App\.tsx/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const loading = page.getByRole("main", { name: "Page loading" });
  await expect(loading).toBeVisible();
  const box = await loading.getByRole("status").boundingBox(),
    viewport = page.viewportSize()!;
  expect(box).not.toBeNull();
  expect(Math.abs(box!.y + box!.height / 2 - viewport.height / 2)).toBeLessThan(3);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(loading).toHaveCount(0);
});

test("saved light theme is applied before the lazy application mounts", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("directoryVisualizer.activeUser", "user_default");
    localStorage.setItem(
      "userSettings_user_default",
      JSON.stringify({ userId: "user_default", theme: "light" }),
    );
  });
  await page.route(/\/src\/app\/App\.tsx/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("main", { name: "Page loading" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("theme toggles synchronously recolor all regions without outstanding color transitions", async ({
  page,
}) => {
  await page.goto("/");
  for (const label of [/Switch to light theme/, /Switch to dark theme/, /Switch to light theme/]) {
    await page.getByRole("button", { name: label }).evaluate((element) => {
      (element as HTMLButtonElement).click();
      const root = document.documentElement;
      const colorTransitions = document
        .getAnimations()
        .filter(
          (animation) =>
            animation instanceof CSSTransition &&
            /color|background|border|shadow/.test(animation.transitionProperty),
        );
      if (colorTransitions.length) throw new Error("Theme switch started a color transition");
      for (const region of document.querySelectorAll(
        "header, main, [role='toolbar'], [role='log']",
      )) {
        if (
          getComputedStyle(region).getPropertyValue("--dv-bg") !==
          getComputedStyle(root).getPropertyValue("--dv-bg")
        )
          throw new Error("A region retained the previous theme palette");
      }
    });
    await expect(page.locator("html")).not.toHaveAttribute("data-theme-changing", "true");
  }
});

test("pointer press stays depressed until release, leaves hit targets fixed and activates once", async ({
  page,
}) => {
  await motionFixture(page);
  const fixture = page.locator("[data-motion-fixtures]"),
    press = fixture.getByRole("button", { name: "Press motion", exact: true }),
    none = fixture.getByRole("button", { name: "No button motion", exact: true });
  await press.evaluate((element) => {
    element.setAttribute("data-activations", "0");
    element.addEventListener("click", () =>
      element.setAttribute(
        "data-activations",
        String(Number(element.getAttribute("data-activations")) + 1),
      ),
    );
  });
  await press.scrollIntoViewIfNeeded();
  const before = await press.boundingBox(),
    adjacent = await none.boundingBox();
  await page.mouse.move(before!.x + before!.width / 2, before!.y + before!.height / 2);
  await page.mouse.down();
  await expect.poll(() => buttonScale(press)).toBe(0.9);
  await expect(press).toHaveAttribute("data-activations", "0");
  await page.waitForTimeout(250);
  expect(await buttonScale(press)).toBe(0.9);
  expect(await press.boundingBox()).toEqual(before);
  expect(await none.boundingBox()).toEqual(adjacent);
  await page.mouse.up();
  await expect(press).toHaveAttribute("data-activations", "1");
  await expect.poll(() => buttonScale(press)).toBe(1);
  await press.evaluate((element) => (element as HTMLButtonElement).click());
  await expect(press).toHaveAttribute("data-activations", "2");
  expect(await buttonScale(press)).toBe(1);
  await page.mouse.move(before!.x + before!.width / 2, before!.y + before!.height / 2);
  await page.mouse.down();
  await expect.poll(() => buttonScale(press)).toBe(0.9);
  await page.mouse.move(0, 0);
  await page.mouse.up();
  await expect.poll(() => buttonScale(press)).toBe(1);
  await expect(press).toHaveAttribute("data-activations", "2");
  const staticBox = await none.boundingBox();
  await page.mouse.move(staticBox!.x + staticBox!.width / 2, staticBox!.y + staticBox!.height / 2);
  await page.mouse.down();
  expect(await buttonScale(none)).toBe(1);
  await page.mouse.up();
});

for (const key of ["Space", "Enter"]) {
  test(`${key} holds button feedback until keyup and blur clears it`, async ({ page }) => {
    await motionFixture(page);
    const fixture = page.locator("[data-motion-fixtures]"),
      press = fixture.getByRole("button", { name: "Press motion", exact: true });
    await press.focus();
    await page.keyboard.down(key);
    await expect.poll(() => buttonScale(press)).toBe(0.9);
    await page.waitForTimeout(250);
    expect(await buttonScale(press)).toBe(0.9);
    await page.keyboard.up(key);
    await expect.poll(() => buttonScale(press)).toBe(1);
    await page.keyboard.down(key);
    await expect.poll(() => buttonScale(press)).toBe(0.9);
    await fixture.getByRole("button", { name: "No button motion", exact: true }).focus();
    await page.keyboard.up(key);
    await expect.poll(() => buttonScale(press)).toBe(1);
  });
}

for (const [triggerName, label, property] of [
  ["Expand popup", "Expand motion popup", "scale"],
  ["Fade popup", "Fade motion popup", "opacity"],
] as const) {
  test(`${triggerName} animates both entry and exit without trigger scaling`, async ({ page }) => {
    await motionFixture(page);
    const fixture = page.locator("[data-motion-fixtures]"),
      trigger = fixture.getByRole("button", { name: triggerName, exact: true });
    await trigger.click();
    const popup = fixture.getByRole("group", { name: label });
    await expect(popup).toBeVisible();
    await expect(trigger).toHaveAttribute("data-dv-animation", "none");
    const frames = await page.evaluate(
      (label) =>
        window.__dvMotionRecords.find((record) => record.label === label && record.open === "true")
          ?.frames,
      label,
    );
    expect(frames?.some((frame) => property in frame)).toBe(true);
    await trigger.click();
    const exiting = fixture.locator('[data-popover-surface][data-reveal-open="false"]');
    const exit = await page.evaluate(
      (label) =>
        window.__dvMotionRecords
          .filter((record) => record.label === label && record.open === "false")
          .at(-1),
      label,
    );
    expect(exit?.inert).toBe(true);
    expect(exit?.hidden).toBe("true");
    await expect(exiting).toHaveCount(0);
  });
}

test("static popup mounts and unmounts synchronously and has no reveal animation", async ({
  page,
}) => {
  await motionFixture(page);
  const fixture = page.locator("[data-motion-fixtures]"),
    trigger = fixture.getByRole("button", { name: "Static popup", exact: true });
  await trigger.click();
  const popup = fixture.getByRole("group", { name: "Static motion popup" });
  expect(await popup.evaluate((element) => element.getAnimations().length)).toBe(0);
  await trigger.click();
  await expect(
    fixture.locator('[data-popover-surface][aria-label="Static motion popup"]'),
  ).toHaveCount(0);
});

test("select caption and empty label-row area cannot open or reopen its popup", async ({
  page,
}) => {
  await motionFixture(page);
  const fixture = page.locator("[data-motion-fixtures]"),
    caption = fixture.getByText("Motion layer", { exact: true }),
    trigger = fixture.getByRole("button", { name: /Motion layer/ });
  await caption.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await caption.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await caption.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toHaveAttribute("data-dv-animation", "none");
  const geometry = await trigger.evaluate((element) => {
    const label = element.querySelector("[class*='singleValue']")!.getBoundingClientRect(),
      icon = element.querySelector("svg")!.getBoundingClientRect();
    return { labelRight: label.right, iconLeft: icon.left };
  });
  expect(geometry.iconLeft).toBeGreaterThanOrEqual(geometry.labelRight);
});

test("disclosure smoothly changes height, makes closed fields inert and survives rapid reversals", async ({
  page,
}) => {
  await motionFixture(page);
  const fixture = page.locator("[data-motion-fixtures]"),
    trigger = fixture.getByRole("button", { name: "Expand motion card", exact: true });
  await trigger.click();
  const id = await trigger.getAttribute("aria-controls"),
    body = fixture.locator(`[id="${id}"]`);
  await expect(body).toBeVisible();
  await expect(fixture.getByRole("textbox", { name: "Motion card input" })).toBeVisible();
  expect(
    await page.evaluate(
      (id) =>
        window.__dvMotionRecords.some(
          (record) => record.id === id && record.frames.some((frame) => "height" in frame),
        ),
      id,
    ),
  ).toBe(true);
  await trigger.evaluate((element) => {
    (element as HTMLButtonElement).click();
    (element as HTMLButtonElement).click();
  });
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await trigger.click();
  await expect(body).toHaveAttribute("inert", "");
  await expect(body).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("reduced-motion policy removes button, popup and disclosure playback", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await motionFixture(page);
  const fixture = page.locator("[data-motion-fixtures]");
  expect(
    await fixture.getByRole("button", { name: "Press motion", exact: true }).evaluate((element) => {
      (element as HTMLButtonElement).click();
      return element.getAnimations({ subtree: true }).length;
    }),
  ).toBe(0);
  await fixture.getByRole("button", { name: "Expand popup", exact: true }).click();
  expect(
    await fixture
      .getByRole("group", { name: "Expand motion popup" })
      .evaluate((element) => element.getAnimations().length),
  ).toBe(0);
  await page.keyboard.press("Escape");
  await fixture.getByRole("button", { name: "Expand motion card", exact: true }).click();
  const id = await fixture
    .getByRole("button", { name: "Expand motion card", exact: true })
    .getAttribute("aria-controls");
  expect(
    await fixture.locator(`[id="${id}"]`).evaluate((element) => element.getAnimations().length),
  ).toBe(0);
});

test("filters tags fill their column and editing captions keep controls closed", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load Sample Project", exact: true }).first().click();
  await page.getByRole("button", { name: /Filters/, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Filter Workspace", exact: true }),
    tags = dialog.getByRole("button", { name: /Content Tags/ });
  const dimensions = await tags.evaluate((element) => {
    const field = element.closest("[class*='field']")!,
      control = element.parentElement!;
    return {
      field: field.getBoundingClientRect().width,
      control: control.getBoundingClientRect().width,
    };
  });
  expect(Math.abs(dimensions.control - dimensions.field)).toBeLessThan(1);
  await dialog.getByText("Content Tags", { exact: true }).click();
  await expect(tags).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Escape");
  await page.getByRole("tree").getByRole("treeitem").first().click();
  await page.getByRole("button", { name: "Edit Details", exact: true }).click();
  const details = page.locator("#main-detail-card");
  for (const label of ["Architectural Layer", "Content Tags"]) {
    await details.getByText(label, { exact: true }).click();
    await expect(details.getByRole("button", { name: new RegExp(label) })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  }
});
