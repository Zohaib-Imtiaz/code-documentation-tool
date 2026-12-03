import { expect, test, type Locator, type Page } from "@playwright/test";
import { installCopyFilesystem } from "../helpers/copy-filesystem";
import type { ApplicationState } from "state/application-store.d";

async function connect(page: Page, savedProfile = false): Promise<void> {
  await installCopyFilesystem(page, { savedProfile });
  await page.goto("/");
  await page.getByRole("button", { name: /Workspace Sync/ }).click();
  await page.getByRole("menuitem", { name: /Connect Workspace Disk/ }).click();
  await page
    .getByRole("dialog", { name: "Initialize Workspace Setup" })
    .getByRole("button", { name: /Load Sample Monorepo Template/ })
    .click();
  await expect(page.getByRole("dialog", { name: "Initialize Workspace Setup" })).toHaveCount(0);
}
async function beginCopy(page: Page): Promise<Locator> {
  await connect(page, true);
  await page.getByRole("button", { name: /Icon Theme/ }).click();
  await page.getByRole("button", { name: /Manage Custom Icons/ }).click();
  const dialog = page.getByRole("dialog", { name: "Manage Custom Icons", exact: true });
  await dialog.getByLabel("Pack nickname").fill("Test Icons");
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "theme.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        defaultFile: "./icons/file.svg",
        folderClosed: "./icons/folder.svg",
        folderOpen: "./icons/folder.svg",
      }),
    ),
  });
  await dialog.getByRole("button", { name: "Choose directory" }).click();
  await dialog.getByRole("button", { name: "Copy icon pack" }).click();
  await expect(dialog.getByRole("button", { name: "Minimize icon copying" })).toBeEnabled();
  await expect(dialog.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  return dialog;
}
async function state(page: Page): Promise<ApplicationState> {
  return page.evaluate(async () => {
    const path = "/src/state/application-store.ts";
    const module = await import(/* @vite-ignore */ path);
    return module.applicationStore.getSnapshot();
  });
}

test("first-time Settings shows no saved profile; explicit browser Save changes the comparison and survives reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Open user settings/ }).click();
  const dialog = page.getByRole("dialog", { name: "User Settings", exact: true });
  await expect(dialog).toContainText("first-time profile");
  await expect(dialog.getByRole("columnheader", { name: "Saved settings" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("userSettings_user_default"))).toBeNull();
  await dialog.getByRole("button", { name: "Save User Settings" }).click();
  await page.reload();
  await page.getByRole("button", { name: /Open user settings/ }).click();
  await expect(dialog.getByRole("columnheader", { name: "Saved in browser" })).toBeVisible();
  await expect(dialog).not.toContainText("Not saved yet");
});

test("Settings compares saved disk values with currently applied changes and writes the displayed values only on Save", async ({
  page,
}) => {
  await connect(page, true);
  await page.getByRole("button", { name: /Switch to light theme/ }).click();
  await page.getByRole("button", { name: /Open user settings/ }).click();
  const dialog = page.getByRole("dialog", { name: "User Settings", exact: true }),
    row = dialog.getByRole("row", { name: /Interface theme/ });
  await expect(dialog.getByRole("columnheader", { name: "Saved on disk" })).toBeVisible();
  await expect(row.locator("td").nth(0)).toHaveText("Dark");
  await expect(row.locator("td").nth(1)).toContainText("Light");
  await expect(row.locator("td").nth(1)).toContainText("Changed");
  expect((await state(page)).ui.preferences.savedProfile?.diskSettings?.theme).toBe("dark");
  await dialog.getByRole("button", { name: "Save User Settings" }).click();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(
          window.__copyFixtureRoot.directories
            .get("project_versions")!
            .files.get("user_user_default_settings.json")!.content,
        ).theme,
    ),
  ).toBe("light");
});

test("copy minimizes into a persistent bottom Snackbar, restores without duplication, and waits for explicit activation while theme changes remain applied", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const dialog = await beginCopy(page);
  await dialog.getByRole("button", { name: "Minimize icon copying" }).click();
  await expect(dialog).toHaveCount(0);
  const snackbar = page.locator('[data-snackbar="true"]');
  await expect(snackbar.getByRole("button", { name: "Restore dialog" })).toHaveCount(1);
  await expect(snackbar.getByRole("button", { name: "Cancel copy" })).toBeEnabled();
  await page.getByRole("button", { name: /Switch to light theme/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await snackbar.getByRole("button", { name: "Restore dialog" }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Pack nickname")).toHaveValue("Test Icons");
  await expect(dialog.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  await dialog.getByRole("button", { name: "Minimize icon copying" }).click();
  await page.getByRole("button", { name: /Open user settings/ }).click();
  const settingsDialog = page.getByRole("dialog", { name: "User Settings", exact: true });
  await settingsDialog.getByRole("button", { name: "Edit User ID", exact: true }).click();
  await settingsDialog.getByRole("textbox", { name: "User ID", exact: true }).fill("next_user");
  await page.evaluate(() => window.__copyFixtureRelease());
  await expect(snackbar).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  const ready = page.getByRole("alertdialog", { name: "Icon pack copied", exact: true });
  await expect(ready).toBeVisible();
  expect((await state(page)).user.settings.iconTheme).toBe("lucide");
  await ready.getByRole("button", { name: "Activate pack", exact: true }).click();
  await expect(ready).toHaveCount(0);
  await expect.poll(async () => (await state(page)).user.settings.iconTheme).toBe("custom");
  expect((await state(page)).user.settings.theme).toBe("light");
  expect((await state(page)).ui.feedback).toBeNull();
  await expect(settingsDialog).toBeVisible();
  await expect(settingsDialog.getByRole("textbox", { name: "User ID", exact: true })).toHaveValue(
    "next_user",
  );
  await expect(settingsDialog.getByRole("button", { name: "Save User Settings" })).toBeDisabled();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(
          window.__copyFixtureRoot.directories
            .get("project_versions")!
            .files.get("user_user_default_settings.json")!.content,
        ).theme,
    ),
  ).toBe("dark");
  expect(errors).toEqual([]);
});

test("minimized Cancel waits for cleanup, provides retry, and never activates an incomplete pack", async ({
  page,
}) => {
  const dialog = await beginCopy(page);
  await dialog.getByRole("button", { name: "Minimize icon copying" }).click();
  const snackbar = page.locator('[data-snackbar="true"]');
  await snackbar.getByRole("button", { name: "Cancel copy" }).click();
  await expect(snackbar.getByRole("button", { name: "Cancelling…" })).toBeDisabled();
  await page.evaluate(() => window.__copyFixtureRelease());
  await expect(snackbar).toContainText("Icon copying cancelled.");
  expect((await state(page)).user.settings.iconTheme).toBe("lucide");
  expect(
    await page.evaluate(
      () =>
        window.__copyFixtureRoot.directories
          .get("project_versions")!
          .directories.get("custom_icon_packs")!.directories.size,
    ),
  ).toBe(0);
  await snackbar.getByRole("button", { name: "Retry copy" }).click();
  await expect(snackbar).toHaveCount(0);
  const ready = page.getByRole("alertdialog", { name: "Icon pack copied", exact: true });
  await expect(ready).toBeVisible();
  expect((await state(page)).user.settings.iconTheme).toBe("lucide");
  await ready.getByRole("button", { name: "Activate pack", exact: true }).click();
  await expect.poll(async () => (await state(page)).user.settings.iconTheme).toBe("custom");
  await expect(dialog).toHaveCount(0);
});

test("rule deletion uses a trash icon, Cancel ignores suppression, and confirmed suppression affects only its feature fixture", async ({
  page,
}) => {
  await page.goto("/playground/features?feature=Manage%20Tags");
  const before = JSON.stringify(await state(page));
  await page.getByRole("button", { name: "Open Manage Tags", exact: true }).click();
  const manager = page.getByRole("dialog", { name: "Manage Architectural Layers & Content Tags" }),
    cards = manager.locator('[data-tag-rule-kind="content"]');
  const card = cards.first(),
    name = await card.getAttribute("data-tag-rule-name"),
    remove = card.getByRole("button", { name: /^Remove/ });
  await expect(remove.locator("svg.lucide-trash-2")).toHaveCount(1);
  await remove.click();
  const prompt = page.getByRole("alertdialog", { name: "Delete content tag?" });
  await expect(prompt.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
  await prompt.getByRole("checkbox").check();
  await prompt.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(manager.locator(`[data-tag-rule-name="${name}"]`)).toBeVisible();
  await remove.click();
  await expect(prompt.getByRole("checkbox")).not.toBeChecked();
  await prompt.getByRole("checkbox").check();
  await prompt.getByRole("button", { name: "Delete rule" }).click();
  await expect(
    manager.locator(`[data-tag-rule-kind="content"][data-tag-rule-name="${name}"]`),
  ).toHaveCount(0);
  const nextName = await cards.first().getAttribute("data-tag-rule-name");
  await cards
    .first()
    .getByRole("button", { name: /^Remove/ })
    .click();
  await expect(prompt).toHaveCount(0);
  await expect(
    manager.locator(`[data-tag-rule-kind="content"][data-tag-rule-name="${nextName}"]`),
  ).toHaveCount(0);
  expect(JSON.stringify(await state(page))).toBe(before);
});

test("Settings can re-enable the per-user deletion preference and Save persists that choice", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(async () => {
    const path = "/src/runtime/settings-runtime.ts";
    const module = await import(/* @vite-ignore */ path);
    module.setRuleDeletionConfirmation(false);
  });
  await page.getByRole("button", { name: /Open user settings/ }).click();
  const dialog = page.getByRole("dialog", { name: "User Settings", exact: true });
  const checkbox = dialog.getByRole("checkbox", {
    name: "Confirm before deleting a layer or content-tag rule",
  });
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await dialog.getByRole("button", { name: "Save User Settings" }).click();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("userSettings_user_default")!).confirmRuleDeletion,
    ),
  ).toBe(true);
});

for (const name of ["Select", "MultiSelect"]) {
  test(`${name}: normal, bold and italic option typography can be changed live and copied`, async ({
    page,
  }) => {
    await page.goto(`/playground/components?component=${name}`);
    const lab = page.locator("[data-component-lab]"),
      preview = lab.getByRole("region", { name: "Live component preview" });
    for (const value of ["normal", "bold", "italic"]) {
      const editor = lab.getByRole("complementary", { name: "Component prop editor" });
      await editor.getByRole("button", { name: /^optionTypography\b/ }).click();
      await editor.getByRole("option", { name: value, exact: true }).click();
      await preview.getByRole("button", { name: /Configured selection/ }).click();
      const label = page
        .getByRole("option", { name: "Frontend", exact: true })
        .locator("[data-option-typography]");
      await expect(label).toHaveAttribute("data-option-typography", value);
      await expect(label).toHaveCSS("font-weight", value === "bold" ? "700" : "400");
      await expect(label).toHaveCSS("font-style", value === "italic" ? "italic" : "normal");
      expect(await label.evaluate((element) => element.tagName)).toBe("SPAN");
      await page.keyboard.press("Escape");
      await expect(lab.getByRole("region", { name: "Copyable React code" })).toContainText(
        `optionTypography={"${value}"}`,
      );
    }
  });
}

test("the Filters conditions heading sits inside its Card border and retains an accessible group name", async ({
  page,
}) => {
  await page.goto("/playground/features?feature=Filters");
  await page.getByRole("button", { name: "Open Filters", exact: true }).click();
  const group = page.getByRole("group", { name: "Documentation and tagging conditions" }),
    heading = group.getByRole("heading", { name: "Documentation and tagging conditions" });
  const [outer, inner] = await Promise.all([group.boundingBox(), heading.boundingBox()]);
  expect(inner!.y).toBeGreaterThan(outer!.y);
  expect(inner!.y + inner!.height).toBeLessThan(outer!.y + outer!.height);
  await expect(group.locator("legend")).toHaveCount(0);
  await expect(group.getByRole("checkbox")).toHaveCount(3);
});
