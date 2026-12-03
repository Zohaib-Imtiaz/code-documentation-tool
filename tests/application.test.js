import assert from "node:assert/strict";
import fs from "node:fs";
import test, { after, before } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const messages = JSON.parse(fs.readFileSync("src/languages/en.json", "utf8"));
function presentationPosition(source, text) {
  const key = Object.keys(messages).find((key) => messages[key] === text);
  const translated = key ? source.indexOf(`t("${key}"`) : -1;
  return translated >= 0 ? translated : source.indexOf(text);
}
let vite;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });
});
after(async () => {
  await vite.close();
});

test("the project has one typed React application entry", () => {
  assert.equal(fs.existsSync("src/main.tsx"), true);
  assert.equal(fs.existsSync("src/app/App.tsx"), true);
  assert.equal(fs.existsSync(["src", "react"].join("/")), false);
  assert.equal(fs.existsSync("src/app.js"), false);
  assert.equal(
    fs.readdirSync("src", { recursive: true }).some((entry) => String(entry).endsWith(".js")),
    false,
  );
  const index = fs.readFileSync("index.html", "utf8");
  assert.match(index, /src="\/src\/main\.tsx"/);
  assert.doesNotMatch(index, /<script[^>]+src="[^"]+\.js"/);
});

test("all public React surfaces render without startup exceptions", async () => {
  const surfaces = [
    ["/src/app/App.tsx", "Directory Visualizer"],
    ["/src/playground/components/ComponentPlaygroundPage.tsx", "Component Playground"],
    ["/src/playground/features/FeaturePlaygroundPage.tsx", "Feature Playground"],
  ];
  for (const [modulePath, expectedText] of surfaces) {
    const module = await vite.ssrLoadModule(modulePath);
    const markup = renderToStaticMarkup(createElement(module.default));
    assert.match(markup, new RegExp(expectedText));
  }
});

test("source uses direct typed modules and current React APIs", () => {
  const sources = fs
    .readdirSync("src", { recursive: true })
    .filter((entry) => /\.(?:ts|tsx)$/.test(String(entry)))
    .map((entry) => fs.readFileSync(`src/${entry}`, "utf8"))
    .join("\n");
  const obsoleteApiNames = [
    "clone" + "Element",
    "find" + "DOMNode",
    "UNSAFE" + "_",
    ["window", "directoryVisualizer"].join("\\."),
  ];
  assert.doesNotMatch(sources, new RegExp(obsoleteApiNames.join("|")));
  assert.match(sources, /createRoot/);
  assert.match(sources, /useSyncExternalStore/);
});

test("source aliases and runtime boundaries are explicit", () => {
  const tsconfig = JSON.parse(fs.readFileSync("tsconfig.json", "utf8"));
  assert.deepEqual(tsconfig.compilerOptions.paths["@/*"], ["src/*"]);
  const sourceFolders = fs
    .readdirSync("src", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const folder of sourceFolders) {
    assert.deepEqual(
      tsconfig.compilerOptions.paths[`${folder}/*`],
      [`src/${folder}/*`],
      `${folder} needs an absolute TypeScript path alias`,
    );
  }

  const typedSources = fs
    .readdirSync("src", { recursive: true })
    .filter((entry) => /\.(?:ts|tsx)$/.test(String(entry)))
    .map((entry) => fs.readFileSync(`src/${entry}`, "utf8"));
  assert.doesNotMatch(typedSources.join("\n"), /\b(?:from|import)\s+["'](?:\.\.?\/|@\/)/);

  const appFiles = fs
    .readdirSync("src/app")
    .filter((entry) => /\.(?:ts|tsx)$/.test(entry) && !entry.endsWith(".d.ts"))
    .sort();
  assert.deepEqual(appFiles, [
    "App.tsx",
    "AppErrorBoundary.tsx",
    "ApplicationBootstrap.tsx",
    "ApplicationFeedbackDialog.tsx",
    "ApplicationRoutes.tsx",
    "PageLoading.tsx",
  ]);
  const runtimeFiles = fs.readdirSync("src/runtime").filter((entry) => /\.ts$/.test(entry));
  assert.ok(runtimeFiles.length >= 8);
  for (const filename of runtimeFiles) {
    const lines = fs.readFileSync(`src/runtime/${filename}`, "utf8").split("\n").length;
    assert.ok(lines <= 500, `${filename} should stay at or below 500 lines; received ${lines}`);
  }

  const applicationStore = fs.readFileSync("src/state/application-store.ts", "utf8");
  const reactStore = fs.readFileSync("src/state/react-store.ts", "utf8");
  assert.doesNotMatch(applicationStore, /from ["']react["']/);
  assert.match(reactStore, /useSyncExternalStore/);
});

test("settings expose one canonical interface-theme control", () => {
  const settingsDialog = fs.readFileSync("src/features/Header/UserSettingsDialog.tsx", "utf8");
  const header =
    fs.readFileSync("src/features/Header/Header.tsx", "utf8") +
    fs.readFileSync("src/features/Header/useHeaderModel.ts", "utf8");
  assert.doesNotMatch(settingsDialog, /Interface theme/);
  assert.match(header, /id="theme-btn"/);
});

test("search, select, activity log, and dialog feedback retain their visual contracts", () => {
  const toolbar = fs.readFileSync("src/features/Toolbar/Toolbar.tsx", "utf8");
  const selectStyles = fs.readFileSync("src/components/Select/Select.module.css", "utf8");
  const dialogStyles = fs.readFileSync("src/components/Dialog/Dialog.module.css", "utf8");
  const lightTheme = fs.readFileSync("src/styles/themes/light-theme-variables.css", "utf8");
  const addNode = fs.readFileSync("src/features/Header/AddNodeDialog.tsx", "utf8");
  assert.match(toolbar, /clearLabel=\{t\("ui.clear.workspace.search"\)\}/);
  assert.match(selectStyles, /\.listbox\s*\{[^}]*max-height:[^}]*overflow-y:\s*auto/);
  assert.doesNotMatch(dialogStyles, /rotate\(/);
  assert.match(lightTheme, /--activity-log-bg:\s*#eceff4/);
  assert.match(addNode, /\bsize="large"/);
});

test("feature visual variations use shared component props instead of local size and state skins", () => {
  const featureStyles = fs
    .readdirSync("src/features", { recursive: true })
    .filter((entry) => String(entry).endsWith(".module.css"))
    .map((entry) => fs.readFileSync(`src/features/${entry}`, "utf8"))
    .join("\n");
  const source = fs
    .readdirSync("src/features", { recursive: true })
    .filter((entry) => /\.tsx$/.test(String(entry)))
    .map((entry) => fs.readFileSync(`src/features/${entry}`, "utf8"))
    .join("\n");
  assert.doesNotMatch(featureStyles, /dialog\.[\w-]+\s*\{[^}]*\b(?:width|height):/);
  assert.doesNotMatch(
    source,
    /<Dialog\b[^>]*className=\{styles\.(?:dialog|wideDialog|dialogLarge|dialogMedium|dialogWide|activityDialog)\}/,
  );
  assert.match(source, /<SidePane\b[\s\S]*?size="wide"[\s\S]*?variant="edge"/);
  assert.match(source, /<Card\b[^>]*interactive/);
  assert.match(source, /<Badge\b[^>]*color=/);
  assert.match(source, /<Statistic\b/);
});

test("dark and light themes expose the same variable contract", () => {
  const dark = fs.readFileSync("src/styles/themes/dark-theme-variables.css", "utf8");
  const light = fs.readFileSync("src/styles/themes/light-theme-variables.css", "utf8");
  const names = (source) => [...source.matchAll(/--([\w-]+)\s*:/g)].map((match) => match[1]).sort();
  assert.deepEqual(names(dark), names(light));
  assert.match(
    fs.readFileSync("src/styles/global-variables.css", "utf8"),
    /themes\/dark-theme-variables\.css[\s\S]*themes\/light-theme-variables\.css/,
  );
});

test("workspace search and documentation domains retain typed behavior", async () => {
  const filters = await vite.ssrLoadModule("/src/core/WorkspaceFilters/WorkspaceFilters.ts");
  const docs = await vite.ssrLoadModule("/src/core/Documentation/Documentation.ts");
  const tree = {
    name: "root",
    type: "folder",
    path: "root",
    layer: "Frontend",
    description: "Root",
    purpose: "Owns project",
    contentTags: [],
    children: [
      {
        name: "App.tsx",
        type: "file",
        path: "root/App.tsx",
        layer: "Frontend",
        description: "",
        purpose: "Render",
        contentTags: ["UI"],
      },
    ],
  };
  const evaluation = filters.createWorkspaceFilterEvaluation(
    filters.parseWorkspaceSearchQuery("type:file ext:tsx content:UI"),
    { workspaceLayers: { Frontend: "#00f" } },
  );
  assert.equal(evaluation.matchesNode(tree.children[0]), true);
  assert.deepEqual(filters.getMatchingFolderExpansion(tree, evaluation), { root: true });
  assert.equal(
    docs.getDocumentationHealth(tree, { layers: { Frontend: "#00f" }, contentTags: { UI: "#0f0" } })
      .total,
    2,
  );
});

test("documentation queue ordering stays stable while the active item changes", async () => {
  const docs = await vite.ssrLoadModule("/src/core/Documentation/Documentation.ts");
  const original = [
    {
      path: "root/a",
      name: "a",
      type: "file",
      issues: ["Missing description", "Untagged"],
      score: 2,
    },
    { path: "root/b", name: "b", type: "file", issues: ["Untagged"], score: 1 },
    { path: "root/c", name: "c", type: "file", issues: ["Untagged"], score: 1 },
  ];
  const reorderedByLiveScore = [
    { ...original[1], issues: ["Untagged", "Unassigned layer"], score: 2 },
    { ...original[0], issues: ["Untagged"], score: 1 },
    original[2],
  ];
  assert.deepEqual(
    docs
      .stabilizeDocumentationWorkItems(
        reorderedByLiveScore,
        original.map((item) => item.path),
        "root/a",
        original[0],
      )
      .map((item) => item.path),
    ["root/a", "root/b", "root/c"],
  );
  const fullyResolved = docs.stabilizeDocumentationWorkItems(
    [original[1], original[2]],
    original.map((item) => item.path),
    "root/a",
    original[0],
  );
  assert.equal(fullyResolved[0].path, "root/a");
  assert.equal(fullyResolved[0].score, 0);
  assert.deepEqual(fullyResolved[0].issues, []);
});

test("controlled form updates do not read React events inside deferred state reducers", () => {
  for (const path of [
    "src/features/WorkspaceFilters/WorkspaceFiltersDialog.tsx",
    "src/features/Details/Details.tsx",
  ]) {
    const source = fs.readFileSync(path, "utf8");
    assert.doesNotMatch(
      source,
      /setDraft\(\(current\)\s*=>[\s\S]{0,160}?event\.currentTarget/,
      `${path} must snapshot event values before setDraft`,
    );
  }
});

test("documentation and tag features compose the shared component system", () => {
  const queue = fs.readFileSync("src/features/Documentation/DocumentationQueue.tsx", "utf8");
  const tags =
    fs.readFileSync("src/features/Toolbar/TagManagerDialog.tsx", "utf8") +
    fs.readFileSync("src/features/Toolbar/TagRuleColumn.tsx", "utf8");
  for (const component of ["SidePane", "Card", "Badge", "EmptyState"])
    assert.match(queue, new RegExp(`<${component}\\b`));
  for (const component of ["Card", "Badge", "Field", "ExpandableCard", "EmptyState"])
    assert.match(tags, new RegExp(`<${component}\\b`));
  assert.doesNotMatch(queue, /return\s+<aside\b/);
  assert.doesNotMatch(tags, /<label\s+className=\{styles\.ruleField\}/);
});

test("details and workspace layout compose shared presentation and resize components", () => {
  const details =
    fs.readFileSync("src/features/Details/Details.tsx", "utf8") +
    fs.readFileSync("src/features/Details/DetailsContent.tsx", "utf8");
  const workspace = fs.readFileSync("src/features/Workspace/Workspace.tsx", "utf8");
  for (const component of ["Card", "Badge", "Icon", "Preview"])
    assert.match(details, new RegExp(`<${component}\\b`));
  assert.doesNotMatch(details, /contentTags\.join\(/);
  assert.doesNotMatch(details, /<button[^>]+className=\{styles\.directoryCard\}/);
  assert.match(workspace, /<ResizablePane\b[\s\S]*?minSize=\{240\}[\s\S]*?maxSize=\{560\}/);
  assert.doesNotMatch(
    fs.readFileSync("src/features/Workspace/Workspace.module.css", "utf8"),
    /\.treePane\s*\{[^}]*\bwidth:\s*\d+%/,
  );
});

test("node details follow the requested metadata and action order", () => {
  const details =
    fs.readFileSync("src/features/Details/Details.tsx", "utf8") +
    fs.readFileSync("src/features/Details/DetailsContent.tsx", "utf8");
  const editAction = presentationPosition(details, "Edit Details");
  const deleteAction = presentationPosition(details, "Delete Item");
  const saveAction = presentationPosition(details, "Save Changes");
  const pathRow = details.indexOf("className={styles.pathRow}");
  const copyPath = presentationPosition(details, "Copy Path");
  const focusFolder = presentationPosition(details, "Focus Folder");
  const layer = presentationPosition(details, "Architectural Layer");
  const tags = presentationPosition(details, "Content Tags");
  const description = presentationPosition(details, "Description Context");

  assert.ok(
    [
      editAction,
      deleteAction,
      saveAction,
      pathRow,
      copyPath,
      focusFolder,
      layer,
      tags,
      description,
    ].every((position) => position >= 0),
    "Every required detail field/action must be present",
  );
  assert.ok(editAction < saveAction && saveAction < pathRow);
  assert.ok(
    deleteAction > description,
    "Delete Item must remain separated from the frequent edit and save actions",
  );
  assert.ok(pathRow < copyPath && copyPath < layer);
  assert.ok(pathRow < focusFolder && focusFolder < layer);
  assert.ok(layer < tags && tags < description);
});

test("closed dialogs do not retain feature subtrees in the document", () => {
  const dialog = fs.readFileSync("src/components/Dialog/Dialog.tsx", "utf8");
  assert.match(dialog, /if \(!open\) return null;/);
  assert.ok(
    dialog.indexOf("if (!open) return null;") <
      dialog.indexOf("createPortal(content, document.body)"),
  );
});

test("icon-only buttons render one centered visual slot without an empty label", async () => {
  const buttonModule = await vite.ssrLoadModule("/src/components/Button/Button.tsx");
  const markup = renderToStaticMarkup(
    createElement(buttonModule.default, {
      iconOnly: true,
      "aria-label": "Close dialog",
      startIcon: "×",
    }),
  );
  assert.equal((markup.match(/data-press-surface="true"/g) ?? []).length, 1);
  assert.equal((markup.match(/class="[^"]*iconSlot[^"]*"/g) ?? []).length, 1);
  assert.doesNotMatch(markup, /class="[^"]*label[^"]*"/);
  assert.match(markup, /aria-label="Close dialog"/);
  assert.match(markup, />×<\/span>/);
});

test("workspace rescan availability reflects a restored bound workspace", () => {
  const runtime = fs.readFileSync("src/runtime/workspace-connection-runtime.ts", "utf8");
  const header =
    fs.readFileSync("src/features/Header/Header.tsx", "utf8") +
    fs.readFileSync("src/features/Header/useHeaderModel.ts", "utf8");
  const restoredBranch = runtime.slice(
    runtime.indexOf("if (restored)"),
    runtime.indexOf("} else {", runtime.indexOf("if (restored)")),
  );
  assert.match(restoredBranch, /connectionStatus:\s*"connected"/);
  assert.match(restoredBranch, /diskStatus:\s*"Disk: Bound"/);
  assert.match(
    header,
    /workspaceBound\s*=\s*diskStatus\s*===\s*"Disk: Bound"\s*&&\s*connectionStatus\s*===\s*"connected"/,
  );
  assert.match(header, /id:\s*"rescan"[\s\S]*?disabled:\s*!workspaceBound/);
});

test("custom icon selection follows the same inline Select pattern as workspace filters", () => {
  const manager = fs.readFileSync("src/features/Toolbar/CustomIconManagerDialog.tsx", "utf8");
  const filters = fs.readFileSync(
    "src/features/WorkspaceFilters/WorkspaceFiltersDialog.tsx",
    "utf8",
  );
  assert.match(manager, /<Field[^>]*label=\{t\("ui.icon.pack"\)\}[^>]*>[\s\S]*?<Select\b/);
  assert.match(filters, /<Field[^>]*label=\{t\("ui.node.type"\)\}[^>]*>[\s\S]*?<Select/);
  assert.doesNotMatch(manager, /<Select[^>]*\bportal\b/);
  assert.doesNotMatch(manager, /createPortal/);
});

test("directory copy progress reports measured totals and completed bytes", async () => {
  const filesystem = await vite.ssrLoadModule("/src/filesystem/browser-filesystem.ts");
  const sourceFile = (name, contents) => ({
    kind: "file",
    name,
    getFile: async () => new Blob([contents]),
  });
  const sourceDirectory = (name, entries) => ({
    kind: "directory",
    name,
    values: async function* () {
      for (const entry of entries) yield entry;
    },
  });
  const source = sourceDirectory("icons", [
    sourceFile("root.svg", "12345"),
    sourceDirectory("nested", [sourceFile("child.svg", "123456789")]),
  ]);
  const targetDirectory = () => {
    const directories = new Map();
    return {
      kind: "directory",
      name: "target",
      getDirectoryHandle: async (name) => {
        if (!directories.has(name)) directories.set(name, targetDirectory());
        return directories.get(name);
      },
      getFileHandle: async (name) => ({
        kind: "file",
        name,
        createWritable: async () => ({
          write: async () => undefined,
          close: async () => undefined,
        }),
      }),
    };
  };
  const updates = [];
  const result = await filesystem.copyDirectory(source, targetDirectory(), {
    onProgress: (progress) => updates.push(progress),
  });
  assert.equal(result.totalFiles, 2);
  assert.equal(result.totalDirectories, 1);
  assert.equal(result.totalBytes, 14);
  assert.equal(result.filesCopied, 2);
  assert.equal(result.bytesCopied, 14);
  assert.ok(updates.every((progress) => progress.totalBytes === 14));
  assert.deepEqual(
    updates.map((progress) => progress.bytesCopied),
    [...updates.map((progress) => progress.bytesCopied)].sort((left, right) => left - right),
  );
});

test("tree mutations and rescan comparison preserve paths", async () => {
  const treeDomain = await vite.ssrLoadModule("/src/core/WorkspaceTree/WorkspaceTree.ts");
  const rescan = await vite.ssrLoadModule("/src/core/Workspace/workspace-rescan.ts");
  const root = { name: "root", type: "folder", path: "root", children: [] };
  const added = treeDomain.addWorkspaceTreeNode(
    root,
    {
      targetPath: "root",
      name: "src",
      type: "folder",
      layer: "Frontend",
      contentTags: [],
      description: "",
      purpose: "",
    },
    "Frontend",
  );
  assert.equal(added.selectedPath, "root/src");
  const renamed = structuredClone(added.tree);
  renamed.children[0].name = "source";
  renamed.children[0].path = "root/source";
  assert.deepEqual(rescan.computeWorkspaceRescanDiff(added.tree, renamed).moved, [
    { from: "root/src", to: "root/source" },
  ]);
});

test("tag rules batch-apply original layer precedence and independent content tags", async () => {
  const rules = await vite.ssrLoadModule("/src/core/Workspace/Workspace.configuration.ts");
  const configuration = {
    layers: { Frontend: "#22c55e", Backend: "#ef4444", Special: "#3b82f6" },
    contentTags: { Source: "#22c55e", Python: "#facc15" },
    layerRules: {
      Frontend: { names: ["src"], paths: [], extensions: ["tsx"] },
      Backend: { names: [], paths: [], extensions: ["py"] },
      Special: { names: ["special.py"], paths: [], extensions: [] },
    },
    contentTagRules: {
      Source: { names: [], paths: ["src"], extensions: [] },
      Python: { names: [], paths: [], extensions: ["py"] },
    },
    scanExcludes: "",
    parseGitignore: true,
  };
  const tree = {
    name: "root",
    type: "folder",
    path: "root",
    layer: "Backend",
    contentTags: [],
    children: [
      {
        name: "src",
        type: "folder",
        path: "root/src",
        layer: "",
        contentTags: [],
        children: [
          {
            name: "component.py",
            type: "file",
            path: "root/src/component.py",
            layer: "Backend",
            contentTags: [],
          },
          {
            name: "special.py",
            type: "file",
            path: "root/src/special.py",
            layer: "Backend",
            contentTags: [],
          },
        ],
      },
      { name: "worker.py", type: "file", path: "root/worker.py", layer: "", contentTags: [] },
    ],
  };
  const result = rules.applyWorkspaceRules(configuration, tree);
  const [src, worker] = result.treeData.children;
  assert.equal(result.treeData.layer, "Backend", "the workspace root keeps its explicit layer");
  assert.equal(src.layer, "Frontend");
  assert.equal(
    src.children[0].layer,
    "Frontend",
    "the inherited parent layer wins before extension rules",
  );
  assert.equal(src.children[1].layer, "Special", "explicit name/path rules win before inheritance");
  assert.equal(
    worker.layer,
    "Backend",
    "extensions classify root-level files without an inherited layer",
  );
  assert.deepEqual(src.children[0].contentTags, ["Source", "Python"]);
  assert.equal(result.layerChanges.length, 4);
  assert.equal(result.contentTagChanges.length, 4);
});

test("version snapshots carry isolated configuration and activity", async () => {
  const versions = await vite.ssrLoadModule("/src/core/Versions/Versions.ts");
  const configuration = {
    layers: { Frontend: "#00f" },
    contentTags: {},
    layerRules: {},
    contentTagRules: {},
    scanExcludes: "",
    parseGitignore: true,
  };
  const tree = { name: "root", type: "folder", path: "root", children: [] };
  const entry = versions.createActivityLog(
    "alice",
    "Saved workspace",
    new Date("2026-09-21T12:34:56.789Z"),
  );
  const snapshot = versions.createVersionSnapshot({
    versionLabel: "v1.0",
    treeData: tree,
    configuration,
    logs: [entry],
  });
  tree.name = "changed";
  assert.equal(snapshot.treeData.name, "root");
  assert.equal(snapshot.logs[0].userId, "alice");
  assert.equal(versions.getNextVersionLabel([snapshot]), "v2.0");
});

test("workspace restoration loads the active snapshot first and hydrates history concurrently", async () => {
  const persistence = await vite.ssrLoadModule("/src/filesystem/version-persistence.ts");
  const labels = ["v1.0", "v2.0", "v3.0"];
  const snapshot = (versionLabel) =>
    JSON.stringify({
      versionLabel,
      timestamp: "2026-09-29T00:00:00.000Z",
      persisted: true,
      treeData: { name: "root", type: "folder", path: "root", children: [] },
      filterConfig: { layers: {}, contentTags: {}, layerRules: {}, contentTagRules: {} },
      logs: [],
    });
  const files = new Map([
    [
      "manifest.json",
      JSON.stringify({
        latestVersion: "v3.0",
        allVersions: labels.map((versionLabel) => ({ versionLabel })),
      }),
    ],
    ...labels.map((label) => [`${label}.json`, snapshot(label)]),
  ]);
  let activeReads = 0;
  let maximumConcurrentReads = 0;
  const calls = [];
  const directory = {
    getFileHandle: async (name) => {
      calls.push(name);
      if (!files.has(name)) throw new Error(`Missing ${name}`);
      return {
        getFile: async () => ({
          text: async () => {
            if (name !== "manifest.json") {
              activeReads += 1;
              maximumConcurrentReads = Math.max(maximumConcurrentReads, activeReads);
              await new Promise((resolve) => setTimeout(resolve, 8));
              activeReads -= 1;
            }
            return files.get(name);
          },
        }),
      };
    },
  };

  const latest = await persistence.loadLatestVersionFromDisk(directory);
  assert.equal(latest.versionLabel, "v3.0");
  assert.deepEqual(calls, ["manifest.json", "v3.0.json"]);

  calls.length = 0;
  const history = await persistence.loadVersionsFromDisk(directory);
  assert.deepEqual(
    history.map((version) => version.versionLabel),
    labels,
  );
  assert.ok(maximumConcurrentReads >= 2, "version snapshots should not load serially");
});

test("workspace scanning parallelizes sibling directories without changing sorted tree order", async () => {
  const scanner = await vite.ssrLoadModule("/src/core/Workspace/Workspace.scanner.ts");
  let activeDirectories = 0;
  let maximumActiveDirectories = 0;
  const file = (name) => ({ kind: "file", name });
  const directory = (name, entries, delayed = false) => ({
    kind: "directory",
    name,
    values: async function* () {
      if (delayed) {
        activeDirectories += 1;
        maximumActiveDirectories = Math.max(maximumActiveDirectories, activeDirectories);
        await new Promise((resolve) => setTimeout(resolve, 8));
      }
      try {
        for (const entry of entries) yield entry;
      } finally {
        if (delayed) activeDirectories -= 1;
      }
    },
  });
  const root = directory("root", [
    directory("zeta", [file("z.ts")], true),
    directory("alpha", [file("a.ts")], true),
  ]);
  const tree = await scanner.scanWorkspaceDirectory(root, {
    configuration: {
      layers: {},
      contentTags: {},
      layerRules: {},
      contentTagRules: {},
      scanExcludes: "",
      parseGitignore: true,
    },
    ignoreRules: [],
  });
  assert.deepEqual(
    tree.children.map((node) => node.name),
    ["alpha", "zeta"],
  );
  assert.ok(maximumActiveDirectories >= 2, "sibling directories should scan concurrently");
});

test("custom icon themes become portable maps", async () => {
  const icons = await vite.ssrLoadModule("/src/core/IconTheme/custom-icons.ts");
  const packs = await vite.ssrLoadModule("/src/core/IconTheme/custom-icon-packs.ts");
  const map = icons.processCustomIconTheme({
    iconDefinitions: { file: { iconPath: "../icons/file.svg" } },
    file: "file",
    fileExtensions: { ts: "file" },
  });
  assert.equal(map.ext.ts, "../icons/file.svg");
  assert.equal(packs.canonicalizeCustomIconMap(map).ext.ts, "./icons/file.svg");
  assert.equal(packs.uniquePackFolderCandidate("My Icons", ["My-Icons"]), "My-Icons-2");
});

test("persisted user profiles keep pack references without transient object URLs", async () => {
  const settings = await vite.ssrLoadModule("/src/user/settings-types.ts");
  const profile = settings.buildPersistableUserSettings(
    {
      ...settings.createDefaultUserSettings("alice"),
      iconTheme: "custom",
      customIconPackId: "pack",
      customIconMap: { defaultFile: "blob:test" },
    },
    (value) => value,
  );
  assert.equal(profile.userId, "alice");
  assert.deepEqual(profile.customIconMap, {});
  assert.equal(profile.customIconPackId, "pack");
});
