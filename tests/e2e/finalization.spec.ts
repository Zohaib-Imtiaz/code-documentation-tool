import { holdPress, visualScale } from "../helpers/press-feedback";
import { expect, test, type Page } from "@playwright/test";

async function loadSample(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Load Sample Project/ }).click();
  await expect(page.locator('[data-node-path="open-deck-monorepo"]')).toBeVisible();
}

async function saveSnapshot(page: Page, intent: string): Promise<void> {
  await page.getByRole("button", { name: /Version Management/ }).click();
  await page.getByRole("menuitem", { name: /Save \/ New Version/ }).click();
  const dialog = page.getByRole("dialog", { name: "Save New Version Snapshot" });
  await dialog.getByLabel("Intended Goal (Optional)").fill(intent);
  await dialog.getByRole("button", { name: /Save Snapshot/ }).click();
  await page
    .getByRole("dialog", { name: "Snapshot saved" })
    .getByRole("button", { name: "OK" })
    .click();
}

test("header dropdown variants align with other actions without top-offset patches", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/");
  const header = page.locator("header").first();
  const reference = await header.getByRole("button", { name: /Load Sample Project/ }).boundingBox();
  expect(reference).not.toBeNull();
  for (const name of [/Workspace Sync/, /Version Management/, /File Options/]) {
    const trigger = header.getByRole("button", { name }),
      box = await trigger.boundingBox();
    expect(box).not.toBeNull();
    expect(Math.abs(box!.y + box!.height / 2 - reference!.y - reference!.height / 2)).toBeLessThan(
      0.6,
    );
    await expect(trigger).toHaveAttribute("data-dv-animation", "none");
  }
});

test("icon restoration keeps its dropdown trigger stable and preserves the nested preset Select", async ({
  page,
}) => {
  await page.goto("/");
  await loadSample(page);
  await page.evaluate(async () => {
    const path = "/src/state/application-store.ts";
    const { applicationStore } = await import(path);
    applicationStore.setState((state: { ui: object }) => ({
      ...state,
      ui: {
        ...state.ui,
        iconHydration: {
          status: "loading",
          packId: "existing-pack",
          message: "Loading custom icons…",
          missingAssets: 0,
        },
      },
    }));
  });
  const trigger = page.getByRole("button", { name: "Icon Theme", exact: true });
  await expect(trigger).toHaveAttribute("data-state", "idle");
  await expect(trigger).not.toHaveAttribute("aria-busy", "true");
  await expect(page.getByText("Loading custom icons…", { exact: true })).toHaveCount(0);
  await holdPress(page, trigger);
  expect(await visualScale(trigger)).toBe(1);
  await page.mouse.up();
  const panel = page.getByRole("dialog", { name: "Icon Theme Settings" });
  const preset = panel.getByRole("button", { name: /Icon Theme Preset/ });
  await expect(preset).toBeVisible();
  await preset.click();
  await page.getByRole("option", { name: "Lucide Outline", exact: true }).click();
  await expect(
    panel.getByRole("button", { name: /Icon Theme Preset.*Lucide Outline/ }),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: "Manage Custom Icons", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

for (const theme of ["dark", "light"] as const) {
  test(`Select minimums match their dropdowns and chips grow together in ${theme}`, async ({
    page,
  }) => {
    await page.goto("/");
    if (theme === "light")
      await page.getByRole("button", { name: /Switch to light theme/ }).click();
    await page.evaluate(async () => {
      const path = "/tests/helpers/FinalizationFixtures.tsx";
      const { mountSelectSizingFixture } = await import(path);
      const container = document.createElement("div");
      container.style.cssText =
        "position:fixed;top:120px;left:16px;width:640px;max-width:calc(100vw - 32px);z-index:100;background:var(--dv-surface)";
      document.body.append(container);
      mountSelectSizingFixture(container);
    });
    const fixture = page.getByRole("region", { name: "Select sizing fixtures" });
    await expect(fixture).toBeVisible();
    for (const label of ["Minimum single", "Minimum multiple", "Fill single"]) {
      const trigger = fixture.getByRole("button", { name: new RegExp(`^${label}`) });
      const width = await trigger.evaluate((element) => {
        const root = element.closest<HTMLElement>("[data-popover-root]")!;
        return {
          actual: root.getBoundingClientRect().width,
          minimum: parseFloat(getComputedStyle(root).getPropertyValue("--dv-dropdown-min-width")),
        };
      });
      expect(width.actual).toBeGreaterThanOrEqual(width.minimum - 0.5);
      await trigger.click();
      const root = trigger.locator('xpath=ancestor::*[@data-popover-root="true"][1]');
      const popup = root.locator("[data-popover-surface]");
      expect(Math.abs((await popup.boundingBox())!.width - width.actual)).toBeLessThan(0.6);
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
    }
    const multi = fixture.getByRole("button", { name: /^Minimum multiple/ });
    const before = await multi.evaluate(
      (element) => element.closest("[data-popover-root]")!.getBoundingClientRect().width,
    );
    await multi.click();
    for (const name of ["Frontend", "Domain", "Infrastructure", "Configuration"])
      await fixture.getByRole("option", { name, exact: true }).click();
    const root = multi.locator('xpath=ancestor::*[@data-popover-root="true"][1]');
    const grown = (await root.boundingBox())!.width;
    expect(grown).toBeGreaterThan(before + 10);
    expect(
      Math.abs((await root.locator("[data-popover-surface]").boundingBox())!.width - grown),
    ).toBeLessThan(0.6);
    await page.keyboard.press("Escape");
    for (const name of ["Frontend", "Domain", "Infrastructure", "Configuration"])
      await fixture.getByRole("button", { name: `Remove ${name}`, exact: true }).click();
    await expect
      .poll(async () => Math.abs((await root.boundingBox())!.width - before))
      .toBeLessThan(0.6);
  });
}

test("Manage Tags keeps a flush frame and inset rule content while its disclosure expands without press scaling", async ({
  page,
}) => {
  await page.goto("/");
  await loadSample(page);
  await page.getByRole("button", { name: "Manage Tags", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Manage Architectural Layers & Content Tags" });
  for (const kind of ["layer", "content"]) {
    const card = dialog.locator(`[data-tag-rule-kind="${kind}"] [data-expandable-card]`).first();
    await expect(card).toHaveAttribute("data-padding", "none");
    const disclosure = card.locator("button[aria-expanded]");
    await holdPress(page, disclosure);
    expect(await visualScale(disclosure)).toBe(1);
    await page.mouse.up();
    await expect(disclosure).toHaveAttribute("aria-expanded", "true");
    expect(await card.evaluate((element) => getComputedStyle(element).padding)).toBe("0px");
    const frame = (await card.boundingBox())!,
      firstInput = card.getByRole("textbox").first();
    await expect(firstInput).toBeVisible();
    const input = (await firstInput.boundingBox())!;
    expect(input.x - frame.x).toBeGreaterThanOrEqual(10);
    expect(frame.x + frame.width - input.x - input.width).toBeGreaterThanOrEqual(10);
    await expect(card.locator("input:not([type='color'])")).toHaveCount(3);
    await disclosure.click();
    await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  }
});

test("version cards start active and expanded, descend newest first and restore the original snapshot index", async ({
  page,
}) => {
  await page.goto("/");
  await loadSample(page);
  for (const intent of ["First snapshot", "Second snapshot", "Third snapshot"])
    await saveSnapshot(page, intent);
  const openHistory = async (): Promise<void> => {
    await page.getByRole("button", { name: /Version Management/ }).click();
    await page.getByRole("menuitem", { name: "Version History", exact: true }).click();
  };
  await openHistory();
  const history = page.getByRole("dialog", { name: "Version History Snapshots" }),
    disclosures = history.locator("button[aria-pressed]");
  await expect(disclosures).toHaveCount(3);
  expect(await disclosures.locator("strong").allTextContents()).toEqual(["v3.0", "v2.0", "v1.0"]);
  await expect(disclosures.first()).toHaveAttribute("aria-expanded", "true");
  await expect(
    history.getByRole("log", { name: "v3.0 activity preview", exact: true }),
  ).toBeVisible();
  expect(
    await history
      .locator("[data-expandable-card]")
      .evaluateAll((cards) => cards.every((card) => card.getAttribute("data-padding") === "none")),
  ).toBe(true);
  const fullActivity = history.getByRole("button", { name: /View Activity Log/ });
  await fullActivity.click();
  const activity = page.getByRole("dialog", { name: "v3.0 — Full Activity Log", exact: true });
  await expect(
    activity.getByRole("log", { name: "v3.0 full activity log", exact: true }),
  ).toBeVisible();
  await activity.getByRole("button", { name: "Close Activity Log", exact: true }).click();
  await disclosures.last().click();
  await expect(
    history.getByRole("log", { name: "v1.0 activity preview", exact: true }),
  ).toBeVisible();
  await history.getByRole("button", { name: "Load Selected Version", exact: true }).click();
  await expect(page.locator("#version-badge")).toHaveText("v1.0");
  await openHistory();
  expect(await disclosures.locator("strong").allTextContents()).toEqual(["v3.0", "v2.0", "v1.0"]);
  await expect(disclosures.last()).toHaveAttribute("aria-expanded", "true");
  await expect(
    history.getByRole("log", { name: "v1.0 activity preview", exact: true }),
  ).toBeVisible();
});
