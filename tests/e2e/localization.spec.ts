import { expect, test, type Locator, type Page } from "@playwright/test";
import english from "languages/en.json" with { type: "json" };
import urdu from "languages/ur.json" with { type: "json" };

async function settingsDialog(page: Page, language: "en" | "ur" = "en"): Promise<Locator> {
  await page
    .getByRole("button", {
      name:
        language === "en"
          ? /Open user settings/
          : new RegExp(urdu["ui.open.user.settings.for.value"].replace("{p0}", ".+")),
    })
    .click();
  return page.getByRole("dialog", {
    name: language === "en" ? english["ui.user.settings"] : urdu["ui.user.settings"],
    exact: true,
  });
}

async function selectLanguage(
  dialog: Locator,
  language: "en" | "ur",
  current: "en" | "ur" = "en",
): Promise<void> {
  const label = current === "en" ? english["settings.language"] : urdu["settings.language"];
  await dialog.getByRole("button", { name: new RegExp(`^${label}`) }).click();
  await dialog
    .getByRole("option", { name: language === "en" ? "English" : "اردو", exact: true })
    .click();
}

test("language is an applied draft until Save, then restores before the application is displayed", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const dialog = await settingsDialog(page);
  await selectLanguage(dialog, "ur");
  await expect(page.locator("html")).toHaveAttribute("lang", "ur");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const translated = page.getByRole("dialog", { name: urdu["ui.user.settings"], exact: true });
  await expect(translated).toHaveAttribute("dir", "rtl");
  expect(await page.evaluate(() => localStorage.getItem("userSettings_user_default"))).toBeNull();
  await translated
    .getByRole("button", { name: urdu["ui.save.user.settings"], exact: true })
    .click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: urdu["ui.directory.visualizer"], exact: true }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const restored = await settingsDialog(page, "ur");
  await expect(
    restored.getByRole("button", { name: new RegExp(`^${urdu["settings.language"]}`) }),
  ).toContainText("اردو");
  await selectLanguage(restored, "en", "ur");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("dialog", { name: "User Settings", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a failed language asset request keeps English applied and can be retried in the dialog", async ({
  page,
}) => {
  await page.route("**/src/languages/ur.json", (route) => route.abort());
  await page.goto("/");
  const dialog = await settingsDialog(page);
  await selectLanguage(dialog, "ur");
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.unroute("**/src/languages/ur.json");
  await selectLanguage(dialog, "ur");
  await expect(
    page.getByRole("dialog", { name: urdu["ui.user.settings"], exact: true }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});

test("Urdu tree navigation and explorer resizing follow the reading direction", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load Sample Project", exact: true }).first().click();
  const dialog = await settingsDialog(page);
  await selectLanguage(dialog, "ur");
  await page
    .getByRole("dialog", { name: urdu["ui.user.settings"], exact: true })
    .getByRole("button", { name: urdu["ui.close.dialog"], exact: true })
    .click();
  const tree = page.getByRole("tree", { name: urdu["ui.workspace.tree"], exact: true });
  await tree.focus();
  await tree.press("Home");
  await tree.press("ArrowRight");
  const root = page.getByRole("treeitem").first();
  await expect(root).toHaveAttribute("aria-expanded", "false");
  await tree.press("ArrowLeft");
  await expect(root).toHaveAttribute("aria-expanded", "true");
  const handle = page.getByRole("separator", {
    name: urdu["ui.resize.workspace.explorer"],
    exact: true,
  });
  const size = Number(await handle.getAttribute("aria-valuenow"));
  await handle.press("ArrowLeft");
  await expect(handle).toHaveAttribute("aria-valuenow", String(size + 12));
  const bounds = await handle.boundingBox();
  if (!bounds) throw new Error("Explorer separator was not rendered");
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 40);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 - 30, bounds.y + 40);
  await page.mouse.up();
  await expect(handle).toHaveAttribute("aria-valuenow", String(size + 42));
});

for (const theme of ["light", "dark"] as const) {
  test(`User Settings close feedback stays circular in ${theme} mode`, async ({ page }) => {
    await page.addInitScript(
      (mode) =>
        localStorage.setItem(
          "userSettings_user_default",
          JSON.stringify({
            userId: "user_default",
            theme: mode,
            language: "en",
            iconTheme: "lucide",
          }),
        ),
      theme,
    );
    await page.goto("/");
    const dialog = await settingsDialog(page);
    const close = dialog.getByRole("button", { name: "Close dialog", exact: true });
    const box = await close.boundingBox();
    if (!box) throw new Error("Close button was not rendered");
    expect(Math.abs(box.width - box.height)).toBeLessThan(0.5);
    const surface = close.locator('[data-press-surface="true"]');
    const before = await surface.evaluate((element) => getComputedStyle(element).backgroundColor);
    await close.hover();
    await expect
      .poll(() => surface.evaluate((element) => getComputedStyle(element).backgroundColor))
      .not.toBe(before);
    expect(
      await close.evaluate((element) => parseFloat(getComputedStyle(element).borderRadius)),
    ).toBeGreaterThanOrEqual(box.width / 2);
    await close.click();
    await expect(dialog).toHaveCount(0);
  });
}
