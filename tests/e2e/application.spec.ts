import { expect, test, type Page } from "@playwright/test";

async function loadSample(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Load Sample Project/ }).click();
  await expect(page.locator('[data-node-path="open-deck-monorepo"]')).toBeVisible();
}

async function addRootFile(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name: "Add Node" }).click();
  const dialog = page.getByRole("dialog", { name: "Add New Directory Node" });
  await dialog.getByLabel("Node Name").fill(name);
  await dialog.getByRole("button", { name: "Insert Node" }).click();
  await expect(page.locator(`[data-node-path="open-deck-monorepo/${name}"]`)).toBeVisible();
}

async function saveSnapshot(page: Page, intent: string): Promise<void> {
  await page.getByRole("button", { name: /Version Management/ }).click();
  await page.getByRole("menuitem", { name: /Save \/ New Version/ }).click();
  const dialog = page.getByRole("dialog", { name: "Save New Version Snapshot" });
  await dialog.getByLabel("Intended Goal (Optional)").fill(intent);
  await dialog.getByRole("button", { name: /Save Snapshot/ }).click();
  const notice = page.getByRole("dialog", { name: "Snapshot saved" });
  await expect(notice).toBeVisible();
  await notice.getByRole("button", { name: "OK" }).click();
}

test.describe("React application", () => {
  test("starts every public surface without uncaught errors", async ({ page }) => {
    for (const route of ["/", "/playground/components", "/playground/features"]) {
      const errors: Error[] = [];
      const collect = (error: Error): void => {
        errors.push(error);
      };
      page.on("pageerror", collect);
      await page.goto(route);
      await expect(page.locator("#root")).not.toBeEmpty();
      await expect(page.locator("dialog")).toHaveCount(0);
      await expect(page.getByText(/could not be displayed/i)).toHaveCount(0);
      page.off("pageerror", collect);
      expect(errors).toEqual([]);
    }
  });

  test("loads, edits, versions, compares, and restores a workspace", async ({ page }) => {
    await page.goto("/");
    await loadSample(page);
    await addRootFile(page, "README.md");
    await saveSnapshot(page, "Complete the initial snapshot");
    await expect(page.locator("#version-badge")).toHaveText("v1.0");

    await addRootFile(page, "CHANGELOG.md");
    await saveSnapshot(page, "Create the second snapshot");
    await expect(page.locator("#version-badge")).toHaveText("v2.0");

    await page.getByRole("button", { name: /Version Management/ }).click();
    await page.getByRole("menuitem", { name: /Version History/ }).click();
    const history = page.getByRole("dialog", { name: "Version History Snapshots" });
    await history.getByRole("button", { name: /v1.0/ }).click();
    await expect(history.getByRole("log", { name: /v1.0 activity preview/ })).toBeVisible();
    await history.getByRole("button", { name: "Compare", exact: true }).click();
    await expect(history.getByText("Added", { exact: true }).last()).toBeVisible();
    await history.getByRole("button", { name: "Load Selected Version" }).click();
    await expect(page.locator('[data-node-path="open-deck-monorepo/README.md"]')).toBeVisible();
    await expect(page.locator('[data-node-path="open-deck-monorepo/CHANGELOG.md"]')).toHaveCount(0);
  });

  test("switches users and applies the light theme", async ({ page }) => {
    await page.goto("/");
    const profile = page.getByRole("button", { name: /Open user settings/ });
    await profile.click();
    const dialog = page.getByRole("dialog", { name: "User Settings" });
    await dialog.getByRole("button", { name: "Edit User ID" }).click();
    await dialog.getByLabel("User ID").fill("alice");
    await dialog.getByRole("button", { name: "Switch User" }).click();
    await expect(page.getByRole("button", { name: /Open user settings for alice/ })).toBeVisible();
    await page.getByRole("button", { name: /Switch to light theme/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator("body")).toHaveClass(/light-mode/);
  });

  test("uses React-owned icon and tag managers", async ({ page }) => {
    await page.goto("/");
    await loadSample(page);
    await page.getByRole("button", { name: /Icon Theme/ }).click();
    const select = page.getByRole("button", { name: /Icon Theme Preset.*Lucide Colored/i });
    await select.click();
    await page.getByRole("option", { name: /Lucide Outline/ }).click();
    await expect(
      page.getByRole("button", { name: /Icon Theme Preset.*Lucide Outline/i }),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /Manage Tags/ }).click();
    const tags = page.getByRole("dialog", { name: "Manage Architectural Layers & Content Tags" });
    const bounds = await tags.boundingBox();
    expect(bounds?.width).toBeGreaterThan(900);
    await expect(tags.getByRole("region", { name: "Architectural Layers" })).toBeVisible();
    await expect(tags.getByRole("region", { name: "Content Tags" })).toBeVisible();
    const initialDialogBounds = await tags.boundingBox();
    const initialLayerAddBounds = await tags.locator('[data-tag-add-kind="layer"]').boundingBox();
    const initialContentAddBounds = await tags
      .locator('[data-tag-add-kind="content"]')
      .boundingBox();
    expect(
      Math.abs(
        initialLayerAddBounds!.y +
          initialLayerAddBounds!.height -
          (initialContentAddBounds!.y + initialContentAddBounds!.height),
      ),
    ).toBeLessThan(2);

    await tags.getByLabel("New architectural layers name").fill("Source Files");
    await tags.getByRole("button", { name: "Add Layer" }).click();
    const sourceRules = tags.locator(
      '[data-tag-rule-kind="layer"][data-tag-rule-name="Source Files"]',
    );
    await sourceRules.locator('button[aria-expanded="false"]').click();
    await sourceRules.getByLabel("Files, folders & globs").fill("App.tsx");

    await tags.getByLabel("New content tags name").fill("React Entry");
    await tags.getByRole("button", { name: "Add Content Tag" }).click();
    const contentRules = tags.locator(
      '[data-tag-rule-kind="content"][data-tag-rule-name="React Entry"]',
    );
    await contentRules.locator('button[aria-expanded="false"]').click();
    await contentRules.getByLabel("Extensions").fill("tsx");

    const expandedDialogBounds = await tags.boundingBox();
    const expandedLayerAddBounds = await tags.locator('[data-tag-add-kind="layer"]').boundingBox();
    const expandedContentAddBounds = await tags
      .locator('[data-tag-add-kind="content"]')
      .boundingBox();
    expect(Math.abs(expandedDialogBounds!.height - initialDialogBounds!.height)).toBeLessThan(2);
    expect(
      Math.abs(
        expandedLayerAddBounds!.y +
          expandedLayerAddBounds!.height -
          (expandedContentAddBounds!.y + expandedContentAddBounds!.height),
      ),
    ).toBeLessThan(2);

    await tags.getByRole("button", { name: "Update Nodes From Rules" }).click();
    await expect(tags).toBeHidden();
    const notice = page.getByRole("dialog", { name: "Tag rules applied" });
    await expect(notice).toContainText(/Updated \d+ node layer assignment/);
    await notice.getByRole("button", { name: "OK" }).click();

    await page.getByRole("button", { name: "Expand All" }).click();
    const appNode = page.locator(
      '[data-node-path="open-deck-monorepo/packages/desktop-ui/src/App.tsx"]',
    );
    await expect(appNode).toContainText("Source Files");
    await appNode.click();
    await expect(page.locator('#detail-pane-container [aria-label="Content Tags"]')).toContainText(
      "React Entry",
    );
  });

  test("mounts a single selected feature in the feature playground", async ({ page }) => {
    await page.goto("/playground/features?feature=Worktree");
    await expect(page.getByRole("heading", { name: "Feature Playground" })).toBeVisible();
    await expect(page.locator("[data-feature-preview]")).toHaveCount(1);
    await expect(page.getByRole("tree", { name: "Isolated workspace tree" })).toBeVisible();
    await expect(page.locator("#search-input")).toHaveCount(0);
    await expect(page.locator("#detail-pane-container")).toHaveCount(0);
  });

  test("builds workspace filters without losing the React event value", async ({ page }) => {
    await page.goto("/");
    await loadSample(page);
    await page.getByRole("button", { name: /Filters/ }).click();
    const dialog = page.getByRole("dialog", { name: "Filter Workspace" });
    await dialog.getByLabel("Text Search").fill("entry layout");
    await dialog.getByLabel("Extension").fill(".tsx");
    await dialog.getByLabel("Path contains").fill("desktop-ui/src");
    await dialog.getByLabel("Name contains").fill("App");
    await dialog.getByLabel("Show nodes missing documentation").check();
    await dialog.getByLabel("Show nodes without content tags").check();
    await dialog.getByRole("button", { name: "Apply Filters" }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole("searchbox", { name: "Search workspace" })).toHaveValue(
      "entry layout ext:tsx path:desktop-ui/src name:App undocumented untagged",
    );
    await expect(page.getByText(/could not be displayed/i)).toHaveCount(0);
  });

  test("renders an explicit accessible control for clearing workspace search", async ({ page }) => {
    await page.goto("/");
    await loadSample(page);
    const search = page.getByRole("searchbox", { name: "Search workspace" });
    await search.fill("type:file");
    const clear = page.getByRole("button", { name: "Clear workspace search" });
    await expect(clear).toBeVisible();
    await expect(clear).toHaveCSS("cursor", "pointer");
    await clear.click();
    await expect(search).toHaveValue("");
    await expect(clear).toBeHidden();
  });

  test("orders node metadata below the path and keeps related actions inline", async ({ page }) => {
    await page.goto("/");
    await loadSample(page);
    const details = page.locator("#main-detail-card");
    const edit = details.getByRole("button", { name: /Edit Details/ });
    const path = details.getByText("open-deck-monorepo", { exact: true });
    const copy = details.getByRole("button", { name: /Copy Path/ });
    const focus = details.getByRole("button", { name: /Focus Folder/ });
    const layer = details.getByText("Architectural Layer", { exact: true });
    const tags = details.getByText("Content Tags", { exact: true });

    const [pathBox, copyBox, focusBox, layerBox, tagsBox] = await Promise.all(
      [path, copy, focus, layer, tags].map((locator) => locator.boundingBox()),
    );
    expect(copyBox!.x).toBeGreaterThan(pathBox!.x);
    expect(focusBox!.x).toBeGreaterThan(copyBox!.x);
    expect(Math.abs(copyBox!.y - pathBox!.y)).toBeLessThan(8);
    expect(layerBox!.y).toBeGreaterThan(pathBox!.y);
    expect(tagsBox!.y).toBeGreaterThan(layerBox!.y);

    await edit.click();
    const saveBox = await details.getByRole("button", { name: "Save Changes" }).boundingBox();
    const editingBox = await details.getByRole("button", { name: /Lock Controls/ }).boundingBox();
    expect(Math.abs(saveBox!.y - editingBox!.y)).toBeLessThan(2);
    expect(saveBox!.x).toBeGreaterThan(editingBox!.x);
    const removeBox = await details.getByRole("button", { name: "Delete Item" }).boundingBox();
    expect(removeBox!.y).toBeGreaterThan(tagsBox!.y);
  });

  test("dialog close uses the shared single-slot icon-only button", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Open user settings/ }).click();
    const close = page
      .getByRole("dialog", { name: "User Settings" })
      .getByRole("button", { name: "Close dialog" });
    await expect(close.locator(":scope > [data-press-surface]")).toHaveCount(1);
    const slot = close.locator("[class*='iconSlot']");
    await expect(slot).toHaveCount(1);
    await expect(close.locator("[class*='label']")).toHaveCount(0);
    const buttonBox = await close.boundingBox();
    const iconBox = await slot.boundingBox();
    expect(
      Math.abs(buttonBox!.x + buttonBox!.width / 2 - (iconBox!.x + iconBox!.width / 2)),
    ).toBeLessThan(1.5);
    expect(
      Math.abs(buttonBox!.y + buttonBox!.height / 2 - (iconBox!.y + iconBox!.height / 2)),
    ).toBeLessThan(1.5);
    await close.click();
    await expect(page.locator("dialog")).toHaveCount(0);
  });

  test("keeps the active documentation work item in place while it is edited", async ({ page }) => {
    await page.goto("/");
    await loadSample(page);
    await page.getByRole("button", { name: /Docs Queue/ }).click();
    const queue = page.getByRole("complementary", {
      name: "Documentation Work Queue",
      exact: true,
    });
    const firstItem = queue.locator("button[data-documentation-path]").first();
    const activePath = await firstItem.getAttribute("data-documentation-path");
    expect(activePath).toBeTruthy();
    await firstItem.click();
    await expect(firstItem).toHaveAttribute("aria-current", "true");

    const details = page.locator("#detail-pane-container");
    await details.getByRole("button", { name: "Edit Details" }).click();
    await details.getByRole("button", { name: /Architectural Layer:/ }).click();
    await page.getByRole("option", { name: /Frontend/ }).click();
    await details.getByRole("button", { name: "Save Changes" }).click();

    await expect(queue.locator("button[data-documentation-path]").first()).toHaveAttribute(
      "data-documentation-path",
      activePath!,
    );
    await expect(queue.locator(`button[data-documentation-path="${activePath}"]`)).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(page.getByText(/could not be displayed/i)).toHaveCount(0);
  });
});

test.describe("Workspace disk and custom icon pack", () => {
  test("connects, initializes, creates, and activates a custom icon pack", async ({ page }) => {
    await page.addInitScript(() => {
      type StoredFile = { text: string };
      type MockDirectory = FileSystemDirectoryHandle & {
        directories: Map<string, MockDirectory>;
        files: Map<string, StoredFile>;
      };
      const createDirectory = (name: string): MockDirectory => {
        const directories = new Map<string, MockDirectory>();
        const files = new Map<string, StoredFile>();
        return {
          kind: "directory",
          name,
          directories,
          files,
          queryPermission: async () => "granted",
          requestPermission: async () => "granted",
          getDirectoryHandle: async (childName: string, options?: { create?: boolean }) => {
            let child = directories.get(childName);
            if (!child && options?.create) {
              child = createDirectory(childName);
              directories.set(childName, child);
            }
            if (!child) throw new DOMException("Not found", "NotFoundError");
            return child;
          },
          getFileHandle: async (fileName: string, options?: { create?: boolean }) => {
            let stored = files.get(fileName);
            if (!stored && options?.create) {
              stored = { text: "" };
              files.set(fileName, stored);
            }
            if (!stored) throw new DOMException("Not found", "NotFoundError");
            return {
              kind: "file",
              name: fileName,
              getFile: async () => new File([stored.text], fileName, { type: "application/json" }),
              createWritable: async () => ({
                write: async (value: string) => {
                  stored!.text = String(value);
                },
                close: async () => undefined,
              }),
            } as unknown as FileSystemFileHandle;
          },
          values: async function* () {
            for (const directory of directories.values()) yield directory;
            for (const [fileName, stored] of files)
              yield {
                kind: "file",
                name: fileName,
                getFile: async () => new File([stored.text], fileName),
              } as FileSystemFileHandle;
          },
          removeEntry: async (entryName: string) => {
            directories.delete(entryName);
            files.delete(entryName);
          },
          resolve: async () => null,
          isSameEntry: async () => false,
        } as unknown as MockDirectory;
      };
      const root = createDirectory("test-workspace");
      Object.defineProperty(window, "showDirectoryPicker", {
        configurable: true,
        value: async () => root,
      });
    });
    await page.goto("/");
    await page.getByRole("button", { name: /Workspace Sync/ }).click();
    await page.getByRole("menuitem", { name: /Connect Workspace Disk/ }).click();
    const onboarding = page.getByRole("dialog", { name: "Initialize Workspace Setup" });
    await expect(onboarding).toContainText("test-workspace");
    await expect(onboarding.getByLabel("Exclude patterns")).toBeVisible();
    await expect(onboarding.getByLabel("Automatically parse .gitignore")).toBeChecked();
    await onboarding.getByRole("button", { name: /Load Sample Monorepo Template/ }).click();

    await page.getByRole("button", { name: /Icon Theme/ }).click();
    await page.getByRole("button", { name: /Manage Custom Icons/ }).click();
    const manager = page.getByRole("dialog", { name: "Manage Custom Icons" });
    await manager.getByLabel("Pack nickname").fill("Test Icons");
    await manager.locator('input[type="file"]').setInputFiles({
      name: "theme.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          folderClosed: "◼",
          folderOpen: "◻",
          defaultFile: "•",
          ext: { tsx: "T" },
        }),
      ),
    });
    await manager.getByRole("button", { name: "Copy icon pack" }).click();
    await expect(manager).toBeHidden();
    const copied = page.getByRole("alertdialog", { name: "Icon pack copied", exact: true });
    await expect(copied).toBeVisible();
    await copied.getByRole("button", { name: "Activate pack", exact: true }).click();
    await expect(copied).toHaveCount(0);
    await page.getByRole("button", { name: /Icon Theme/ }).click();
    await expect(
      page.getByRole("button", { name: /Icon theme preset: Custom Icon/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Manage Custom Icons/ }).click();
    await expect(manager.getByText("Currently active", { exact: true })).toBeVisible();
    const fixedBounds = await manager.boundingBox();
    await expect(manager.getByLabel("Icon mapping JSON")).toBeDisabled();
    await expect(manager.getByRole("button", { name: "Choose directory" })).toBeDisabled();
    await expect(manager.getByLabel("Pack nickname")).toBeDisabled();
    const directoryBounds = await manager
      .getByRole("button", { name: "Choose directory" })
      .boundingBox();
    const nicknameBounds = await manager.getByLabel("Pack nickname").boundingBox();
    expect(nicknameBounds!.y).toBeGreaterThan(directoryBounds!.y);

    await manager.getByLabel("Icon pack").click();
    const addOption = page.getByRole("option", { name: "+ Add new icon pack" });
    await expect(addOption).toBeVisible();
    await expect(manager.getByRole("option").first()).toHaveText("+ Add new icon pack");
    const dropdownBounds = await manager.locator('[data-popover-surface="true"]').boundingBox();
    expect(dropdownBounds!.height).toBeLessThan(fixedBounds!.height / 2);
    await addOption.click();
    await expect(manager.getByLabel("Icon mapping JSON")).toBeEnabled();
    await expect(manager.getByRole("button", { name: "Choose directory" })).toBeEnabled();
    await expect(manager.getByLabel("Pack nickname")).toBeEnabled();
    const addBounds = await manager.boundingBox();
    expect(Math.abs(addBounds!.height - fixedBounds!.height)).toBeLessThan(2);

    await manager.getByLabel("Icon pack").click();
    await manager.getByRole("option", { name: "Test Icons" }).click();
    await manager.getByRole("button", { name: "Delete icon pack" }).click();
    const confirmation = page.getByRole("dialog", { name: "Delete custom icon pack?" });
    await expect(confirmation).toContainText("switch to the Lucide Colored");
    await confirmation.getByRole("button", { name: "Delete icon pack" }).click();
    await expect(manager.getByRole("button", { name: "Delete icon pack" })).toHaveCount(0);
    await expect(manager.getByText("New portable icon pack", { exact: true })).toBeVisible();
    await manager.getByLabel("Icon pack").click();
    await expect(manager.getByRole("option", { name: "Test Icons" })).toHaveCount(0);
    await expect(manager.getByRole("option").first()).toHaveText("+ Add new icon pack");
  });
});
