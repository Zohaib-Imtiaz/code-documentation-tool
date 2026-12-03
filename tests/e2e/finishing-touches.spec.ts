import { expect, test, type Locator, type Page } from "@playwright/test";
import { installCopyFilesystem } from "../helpers/copy-filesystem";
import type { IconCopyTaskState } from "state/icon-copy-store.d";

/** Starts a gated native-adapter copy through production controls, allowing deterministic minimize/completion checks. */
async function beginCopy(page: Page): Promise<Locator> {
  await installCopyFilesystem(page, { savedProfile: true });
  await page.goto("/");
  await page.getByRole("button", { name: /Workspace Sync/ }).click();
  await page.getByRole("menuitem", { name: /Connect Workspace Disk/ }).click();
  await page
    .getByRole("dialog", { name: "Initialize Workspace Setup" })
    .getByRole("button", { name: /Load Sample Monorepo Template/ })
    .click();
  await page.getByRole("button", { name: /Icon Theme/ }).click();
  await page.getByRole("button", { name: /Manage Custom Icons/ }).click();
  const dialog = page.getByRole("dialog", { name: "Manage Custom Icons", exact: true });
  await dialog.getByLabel("Pack nickname").fill("Test Icons");
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "theme.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ defaultFile: "./icons/file.svg", folderClosed: "./icons/folder.svg" }),
    ),
  });
  await dialog.getByRole("button", { name: "Choose directory" }).click();
  await dialog.getByRole("button", { name: "Copy icon pack" }).click();
  await expect(dialog.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  return dialog;
}

/** Updates one public enum prop in the isolated component editor. */
async function property(lab: Locator, name: string, value: string): Promise<void> {
  const editor = lab.getByRole("complementary", { name: "Component prop editor" });
  await editor.getByRole("button", { name: new RegExp(`^${name}\\b`) }).click();
  await editor
    .getByRole("listbox", { name, exact: true })
    .getByRole("option", { name: value, exact: true })
    .click();
}

for (const theme of ["light", "dark"] as const) {
  test(`Filters syntax card matches its conditions card in ${theme} theme`, async ({ page }) => {
    await page.goto("/playground/features?feature=Filters");
    await page.evaluate((value) => {
      document.documentElement.dataset.theme = value;
    }, theme);
    await page.getByRole("button", { name: "Open Filters", exact: true }).click();
    const first = page.getByRole("group", { name: "Documentation and tagging conditions" });
    const second = page
      .getByRole("heading", { name: "Direct syntax remains available" })
      .locator("..");
    const skin = (element: HTMLElement) => {
      const style = getComputedStyle(element),
        heading = getComputedStyle(element.querySelector("h3")!);
      return {
        padding: style.padding,
        gap: style.gap,
        background: style.backgroundColor,
        border: style.border,
        radius: style.borderRadius,
        titleColor: heading.color,
        titleSize: heading.fontSize,
        titleWeight: heading.fontWeight,
      };
    };
    expect(await first.evaluate(skin)).toEqual(await second.evaluate(skin));
    const bounds = await second.boundingBox(),
      heading = await second.locator("h3").boundingBox();
    expect(heading!.y).toBeGreaterThan(bounds!.y);
  });
}

for (const width of [390, 1280]) {
  test(`minimized copy Snackbar geometry stays fixed across filenames at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    const paths = ["a.svg", "icons/" + "a-very-long-directory/".repeat(25) + "icon.svg", "z.svg"];
    let original: { width: number; height: number } | undefined;
    for (const currentPath of paths) {
      const task: IconCopyTaskState = {
        id: 1,
        label: "Test Icons",
        status: "running",
        progress: {
          phase: "copying",
          copy: {
            filesCopied: 1,
            totalFiles: 2,
            directoriesCopied: 0,
            totalDirectories: 1,
            bytesCopied: 10,
            totalBytes: 20,
            currentPath,
          },
        },
        minimized: true,
        cancelRequested: false,
        message: "",
      };
      await page.evaluate(async (snapshot) => {
        const path = "/src/state/icon-copy-store.ts";
        const module = await import(/* @vite-ignore */ path);
        module.iconCopyTaskStore.publish(snapshot);
      }, task);
      const surface = page.locator('[data-snackbar="true"]');
      await expect(surface.getByRole("progressbar")).toHaveAttribute(
        "aria-label",
        new RegExp(currentPath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$"),
      );
      await expect
        .poll(() =>
          surface.evaluate((element) =>
            element
              .getAnimations()
              .every(
                (animation) => animation.id !== "dv-reveal" || animation.playState !== "running",
              ),
          ),
        )
        .toBe(true);
      const bounds = await surface.boundingBox();
      expect(bounds!.width).toBeLessThanOrEqual(width - 32);
      if (original) {
        expect(Math.abs(bounds!.width - original.width)).toBeLessThan(1);
        expect(Math.abs(bounds!.height - original.height)).toBeLessThan(1);
      } else original = { width: bounds!.width, height: bounds!.height };
      await expect(surface.locator('[data-label-overflow="ellipsis"]')).toHaveCount(1);
    }
  });
}

test("copy completion asks for activation; Later keeps the pack available and the applied preset unchanged", async ({
  page,
}) => {
  const dialog = await beginCopy(page);
  await dialog.getByRole("button", { name: "Minimize icon copying" }).click();
  await page.evaluate(() => window.__copyFixtureRelease());
  const ready = page.getByRole("alertdialog", { name: "Icon pack copied", exact: true });
  await expect(ready).toContainText("available now");
  await expect(ready.getByRole("button", { name: "Later", exact: true })).toBeFocused();
  await ready.getByRole("button", { name: "Later", exact: true }).click();
  await expect(ready).toHaveCount(0);
  await expect(page.locator('[data-snackbar="true"]')).toHaveCount(0);
  expect(
    await page.evaluate(async () => {
      const path = "/src/state/application-store.ts";
      return (await import(/* @vite-ignore */ path)).applicationStore.getSnapshot().user.settings
        .iconTheme;
    }),
  ).toBe("lucide");
  await page.getByRole("button", { name: /Icon Theme/ }).click();
  await page.getByRole("button", { name: /Manage Custom Icons/ }).click();
  await dialog.getByLabel("Icon pack").click();
  await expect(dialog.getByRole("option", { name: "Test Icons", exact: true })).toBeVisible();
});

test("activation failure keeps the copied pack and offers an activation-only retry", async ({
  page,
}) => {
  await beginCopy(page);
  await page.evaluate(() => window.__copyFixtureRelease());
  const ready = page.getByRole("alertdialog", { name: "Icon pack copied", exact: true });
  await expect(ready).toBeVisible();
  const mapping = await page.evaluate(() => {
    const pack = window.__copyFixtureRoot.directories
      .get("project_versions")!
      .directories.get("custom_icon_packs")!
      .directories.values()
      .next().value!;
    const text = pack.files.get("theme.json")!.content;
    pack.files.delete("theme.json");
    return text;
  });
  await ready.getByRole("button", { name: "Activate pack", exact: true }).click();
  await expect(ready.getByRole("button", { name: "Retry activation" })).toBeVisible();
  await expect(ready).toContainText("copied pack is retained");
  await page.evaluate((text) => {
    const pack = window.__copyFixtureRoot.directories
      .get("project_versions")!
      .directories.get("custom_icon_packs")!
      .directories.values()
      .next().value!;
    pack.file("theme.json", text);
  }, mapping);
  await ready.getByRole("button", { name: "Retry activation" }).click();
  await expect(ready).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        window.__copyFixtureRoot.directories
          .get("project_versions")!
          .directories.get("custom_icon_packs")!.directories.size,
    ),
  ).toBe(1);
});

test("ColorInput is a borderless rounded square in every size and keeps keyboard focus feedback", async ({
  page,
}) => {
  await page.goto("/playground/components?component=ColorInput");
  const lab = page.locator("[data-component-lab]"),
    input = lab
      .getByRole("region", { name: "Live component preview" })
      .getByLabel("Configured color");
  for (const [size, expected] of [
    ["compact", 26],
    ["default", 32],
    ["comfortable", 40],
  ] as const) {
    await property(lab, "size", size);
    const bounds = await input.boundingBox();
    expect(bounds!.width).toBe(expected);
    expect(bounds!.height).toBe(expected);
    await expect(input).toHaveCSS("padding", "0px");
    await expect(input).toHaveCSS("border-width", "0px");
    expect(
      parseFloat(await input.evaluate((element) => getComputedStyle(element).borderRadius)),
    ).toBeGreaterThan(0);
  }
  await input.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS("outline-style", "solid");
});

test("image Preview uses the same contained frame for small PNG, wide JPEG and large SVG sources", async ({
  page,
}) => {
  await page.goto("/playground/components?component=Preview");
  const lab = page.locator("[data-component-lab]");
  await property(lab, "variant", "image");
  const image = lab
    .getByRole("region", { name: "Live component preview" })
    .getByRole("img", { name: "Preview sample" });
  const sources = await page.evaluate(() => {
    const small = document.createElement("canvas"),
      wide = document.createElement("canvas");
    small.width = small.height = 8;
    wide.width = 1600;
    wide.height = 120;
    return [
      small.toDataURL("image/png"),
      wide.toDataURL("image/jpeg"),
      "data:image/svg+xml," +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="4000"><rect width="4000" height="4000" fill="blue"/></svg>',
        ),
    ];
  });
  let original: { width: number; height: number } | undefined;
  for (const src of sources) {
    await image.evaluate((element, source) => {
      (element as HTMLImageElement).src = source;
    }, src);
    await expect
      .poll(() =>
        image.evaluate(
          (element) =>
            (element as HTMLImageElement).complete &&
            (element as HTMLImageElement).naturalWidth > 0,
        ),
      )
      .toBe(true);
    await expect(image).toHaveCSS("object-fit", "contain");
    const bounds = await image.boundingBox(),
      frame = await image.locator("..").boundingBox();
    expect(frame!.height).toBe(260);
    if (original) {
      expect(bounds!.width).toBe(original.width);
      expect(bounds!.height).toBe(original.height);
    } else original = { width: bounds!.width, height: bounds!.height };
  }
  await expect(lab.getByRole("region", { name: "Copyable React code" })).toContainText(
    'variant={"image"}',
  );
});

test("version comparison categories expand independently with Enter and Space while counts remain visible", async ({
  page,
}) => {
  await page.goto("/playground/features?feature=Version%20History");
  await page.getByRole("button", { name: "Open Version History", exact: true }).click();
  const region = page.getByRole("region", { name: "Compare versions", exact: true });
  await region.getByRole("button", { name: "Compare", exact: true }).click();
  await expect(region.locator('[data-expandable-card="true"]')).toHaveCount(7);
  const added = region.getByRole("button", { name: /^Added/ }),
    removed = region.getByRole("button", { name: /^Removed/ });
  await expect(added).toHaveAttribute("aria-expanded", "false");
  await added.focus();
  await page.keyboard.press("Enter");
  await expect(added).toHaveAttribute("aria-expanded", "true");
  const target = await added.getAttribute("aria-controls");
  await expect(page.locator(`[id="${target}"]`)).toBeVisible();
  await removed.focus();
  await page.keyboard.press("Space");
  await expect(removed).toHaveAttribute("aria-expanded", "true");
  await expect(added).toHaveAttribute("aria-expanded", "true");
  await added.focus();
  await page.keyboard.press("Enter");
  await expect(added).toHaveAttribute("aria-expanded", "false");
  await expect(removed).toHaveAttribute("aria-expanded", "true");
});
