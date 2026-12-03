import { expect, test, type Page } from "@playwright/test";
import { directory, legacySnapshot } from "../helpers/integrity-fixtures.js";

interface FixtureFile {
  content: string;
  lastModified: number;
}
interface FixtureDirectory {
  files: Map<string, FixtureFile>;
  directories: Map<string, FixtureDirectory>;
  onEnumerate?: () => void;
}
declare global {
  interface Window {
    __integrityRoot: FixtureDirectory;
    __releaseHistory: () => void;
    __cancelPicker: boolean;
    __historyReads: number;
  }
}

async function installFilesystem(page: Page, originalVersions = false): Promise<void> {
  // Test-only directory handles. No mock globals or timing hooks enter application source.
  await page.addInitScript(`${directory.toString()}
    ${legacySnapshot.toString()}
    const root = directory("root"); root.file("a.ts", "source");
    const versions = root.directory("project_versions");
    const labels = ["v1.0", "v2.0", "v3.0"];
    const tree = { name: "root", type: "folder", path: "root", children: [{ name: "a.ts", type: "file", path: "root/a.ts", description: "Source", purpose: "Test", layer: "", contentTags: [] }] };
    versions.file("manifest.json", JSON.stringify({ latestVersion: "v3.0", allVersions: labels.map((versionLabel) => ({ versionLabel })) }));
    for (const versionLabel of labels) versions.file(versionLabel + ".json", JSON.stringify(${originalVersions} ? legacySnapshot(versionLabel, tree) : { versionLabel, timestamp: "2026-09-30T00:00:00.000Z", persisted: true, draft: false, treeData: tree, filterConfig: { layers: {}, contentTags: {}, layerRules: {}, contentTagRules: {} }, logs: [] }));
    window.__integrityRoot = root; window.__cancelPicker = false; window.__historyReads = 0;
    const historyGate = new Promise((resolve) => { window.__releaseHistory = resolve; });
    versions.files.get("v1.0.json").onRead = async () => { window.__historyReads += 1; await historyGate; };
    Object.defineProperty(window, "showDirectoryPicker", { configurable: true, value: async () => { if (window.__cancelPicker) throw new DOMException("Cancelled", "AbortError"); return root; } });
  `);
}

async function connect(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Workspace Sync/ }).click();
  await page.getByRole("menuitem", { name: /Connect Workspace Disk/ }).click();
  await expect(page.getByRole("treeitem", { name: /a.ts/ })).toBeVisible();
}

async function save(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Version Management/ }).click();
  await page.getByRole("menuitem", { name: /Save \/ New Version/ }).click();
  await page
    .getByRole("dialog", { name: "Save New Version Snapshot" })
    .getByRole("button", { name: /Save Snapshot/ })
    .click();
}

for (const route of ["/"]) {
  test(`original version history connects and saves without rewriting old snapshots on ${route}`, async ({
    page,
  }) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await installFilesystem(page, true);
    await page.goto(route);
    const oldBytes = await page.evaluate(() =>
      [...window.__integrityRoot.directories.get("project_versions")!.files]
        .filter(([name]) => name !== "manifest.json")
        .map(([name, file]) => [name, file.content]),
    );
    await connect(page);
    await page.evaluate(() => window.__releaseHistory());
    await save(page);
    const notice = page.getByRole("dialog", { name: "Version saved" });
    await expect(notice).toContainText("v4.0");
    await notice.getByRole("button", { name: "OK" }).click();
    const disk = await page.evaluate(() => {
      const files = window.__integrityRoot.directories.get("project_versions")!.files;
      return {
        labels: (
          JSON.parse(files.get("manifest.json")!.content) as {
            allVersions: Array<{ versionLabel: string }>;
          }
        ).allVersions.map((entry) => entry.versionLabel),
        oldBytes: ["v1.0.json", "v2.0.json", "v3.0.json"].map((name) => [
          name,
          files.get(name)!.content,
        ]),
      };
    });
    expect(disk.labels).toEqual(["v1.0", "v2.0", "v3.0", "v4.0"]);
    expect(disk.oldBytes).toEqual(oldBytes);
    await page.getByRole("button", { name: /Version Management/ }).click();
    await page.getByRole("menuitem", { name: /Version History/ }).click();
    const history = page.getByRole("dialog", { name: "Version History Snapshots" });
    await expect(history).toContainText("13:08:44.123");
    for (const label of disk.labels)
      await expect(
        history.getByRole("button", { name: new RegExp(label.replaceAll(".", "\\.")) }).first(),
      ).toBeVisible();
    expect(errors).toEqual([]);
  });

  test(`immediate version save preserves delayed history on ${route}`, async ({ page }) => {
    await installFilesystem(page);
    await page.goto(route);
    await connect(page);
    await save(page);
    await expect.poll(() => page.evaluate(() => window.__historyReads)).toBeGreaterThan(0);
    await page.evaluate(() => window.__releaseHistory());
    const notice = page.getByRole("dialog", { name: "Version saved" });
    await expect(notice).toContainText("v4.0");
    await notice.getByRole("button", { name: "OK" }).click();
    const labels = await page.evaluate(() => {
      const file = window.__integrityRoot.directories
        .get("project_versions")!
        .files.get("manifest.json")!;
      return (
        JSON.parse(file.content) as { allVersions: Array<{ versionLabel: string }> }
      ).allVersions.map((entry) => entry.versionLabel);
    });
    expect(labels).toEqual(["v1.0", "v2.0", "v3.0", "v4.0"]);
    await page.getByRole("button", { name: /Version Management/ }).click();
    await page.getByRole("menuitem", { name: /Version History/ }).click();
    const history = page.getByRole("dialog", { name: "Version History Snapshots" });
    for (const label of labels)
      await expect(
        history.getByRole("button", { name: new RegExp(label.replaceAll(".", "\\.")) }).first(),
      ).toBeVisible();
  });

  test(`malformed import preserves the visible workspace on ${route}`, async ({ page }) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await page.goto(route);
    await page.getByRole("button", { name: /Load Sample Project/ }).click();
    await expect(page.getByRole("treeitem", { name: /open-deck-monorepo/ }).first()).toBeVisible();
    await page.getByLabel("Import workspace JSON").setInputFiles({
      name: "invalid.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"treeData":null}'),
    });
    const notice = page.getByRole("dialog", { name: "Header action failed" });
    await expect(notice).toContainText("Invalid workspace tree");
    await notice.getByRole("button", { name: "OK" }).click();
    await expect(page.getByRole("treeitem", { name: /open-deck-monorepo/ }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test(`picker cancellation preserves connection and rescan availability on ${route}`, async ({
    page,
  }) => {
    await installFilesystem(page);
    await page.goto(route);
    await connect(page);
    await page.evaluate(() => {
      window.__releaseHistory();
      window.__cancelPicker = true;
    });
    await page.getByRole("button", { name: /Workspace Sync/ }).click();
    await page.getByRole("menuitem", { name: /Connect Workspace Disk/ }).click();
    await page.getByRole("button", { name: /Workspace Sync/ }).click();
    await expect(page.getByRole("menuitem", { name: /Rescan & Sync/ })).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("treeitem", { name: /a.ts/ })).toBeVisible();
  });
}

test("failed directory scan reports a recoverable error without deleting visible nodes", async ({
  page,
}) => {
  await installFilesystem(page);
  await page.goto("/");
  await connect(page);
  await page.evaluate(() => {
    window.__releaseHistory();
    window.__integrityRoot.onEnumerate = () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await page.getByRole("button", { name: /Workspace Sync/ }).click();
  await page.getByRole("menuitem", { name: /Rescan & Sync/ }).click();
  const notice = page.getByRole("dialog", { name: "Workspace scan failed" });
  await expect(notice).toContainText("No incomplete scan was applied");
  await notice.getByRole("button", { name: "OK" }).click();
  await expect(page.getByRole("treeitem", { name: /a.ts/ })).toBeVisible();
  await page.evaluate(() => {
    window.__integrityRoot.onEnumerate = undefined;
  });
  await page.getByRole("button", { name: /Workspace Sync/ }).click();
  await page.getByRole("menuitem", { name: /Rescan & Sync/ }).click();
  await expect(
    page.getByRole("dialog", { name: "Rescan & Workspace Synchronization" }),
  ).toBeVisible();
});

test("replacing a connected workspace with sample detaches disk access", async ({ page }) => {
  await installFilesystem(page);
  await page.goto("/");
  await connect(page);
  await page.evaluate(() => window.__releaseHistory());
  await page.getByRole("button", { name: /Load Sample Project/ }).click();
  await page
    .getByRole("dialog", { name: "Replace current workspace?" })
    .getByRole("button", { name: "Replace workspace" })
    .click();
  await expect(page.getByRole("treeitem", { name: /open-deck-monorepo/ }).first()).toBeVisible();
  await page.getByRole("button", { name: /Workspace Sync/ }).click();
  await expect(page.getByRole("menuitem", { name: /Rescan & Sync/ })).toBeDisabled();
});
