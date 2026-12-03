import assert from "node:assert/strict";
import test, { before, after, beforeEach, afterEach } from "node:test";
import { createServer } from "vite";
import {
  browserEnvironment,
  deferred,
  directory,
  flush,
  tree,
  configuration,
  legacySnapshot,
  versionDirectory,
} from "./helpers/integrity-fixtures.js";

let vite, browser, store, filesystem, versions, transfers, feedback, workspace, icons, tags;
const runtimes = [];
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });
  store = await vite.ssrLoadModule("/src/state/application-store.ts");
  filesystem = await vite.ssrLoadModule("/src/filesystem/browser-filesystem.ts");
  versions = await vite.ssrLoadModule("/src/runtime/version-runtime.ts");
  transfers = await vite.ssrLoadModule("/src/runtime/workspace-transfer-runtime.ts");
  feedback = await vite.ssrLoadModule("/src/runtime/feedback-controller.ts");
  workspace = await vite.ssrLoadModule("/src/runtime/workspace-runtime.ts");
  icons = await vite.ssrLoadModule("/src/runtime/custom-icon-runtime.ts");
  tags = await vite.ssrLoadModule("/src/runtime/tag-manager-runtime.ts");
});
beforeEach(() => {
  browser = browserEnvironment();
  Object.assign(globalThis, {
    window: browser.window,
    document: browser.document,
    localStorage: browser.localStorage,
  });
  filesystem.clearConnectedDirectories();
  store.applicationStore.setState(structuredClone(store.initialApplicationState));
});
afterEach(async () => {
  for (const runtime of runtimes.splice(0)) runtime.dispose();
  filesystem.clearConnectedDirectories();
  await flush();
});
after(async () => {
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.localStorage;
  await vite.close();
});

function runtime() {
  const value = new workspace.WorkspaceRuntime();
  runtimes.push(value);
  return value;
}
function state() {
  return store.applicationStore.getSnapshot();
}
function update(change) {
  store.applicationStore.setState(change);
}
function initialize(root = tree()) {
  versions.initializeFirstVersion(root, "v1.0", "Initial setup");
}
function bind(versionsDirectory = directory("project_versions")) {
  const root = directory("root");
  root.directories.set("project_versions", versionsDirectory);
  filesystem.setConnectedRootDirectory(root);
  filesystem.setConnectedVersionsDirectory(versionsDirectory);
  return root;
}

test("immediate saving during history hydration keeps every version and advances the label", async () => {
  const disk = versionDirectory();
  bind(disk);
  await versions.restoreLatestVersion();
  assert.equal(state().versions.items.length, 1);
  const entered = deferred(),
    release = deferred();
  disk.files.get("v1.0.json").onRead = async () => {
    entered.resolve();
    await release.promise;
  };
  const save = versions.saveVersion({ intent: "Immediate save", done: "Test" });
  await entered.promise;
  assert.equal(JSON.parse(disk.files.get("manifest.json").content).allVersions.length, 3);
  release.resolve();
  const saved = await save;
  assert.equal(saved.versionLabel, "v4.0");
  assert.deepEqual(
    state().versions.items.map((item) => item.versionLabel),
    ["v1.0", "v2.0", "v3.0", "v4.0"],
  );
  assert.deepEqual(
    JSON.parse(disk.files.get("manifest.json").content).allVersions.map(
      (item) => item.versionLabel,
    ),
    ["v1.0", "v2.0", "v3.0", "v4.0"],
  );
});

test("connecting original v3 history restores metadata, permits v4 save and preserves old bytes", async () => {
  const disk = versionDirectory();
  const root = bind(disk);
  for (const label of ["v1.0", "v2.0", "v3.0"])
    disk.files.get(`${label}.json`).content = JSON.stringify(legacySnapshot(label));
  const oldBytes = ["v1.0", "v2.0", "v3.0"].map((label) => disk.files.get(`${label}.json`).content);
  window.showDirectoryPicker = async () => root;
  await runtime().connectWorkspace();
  assert.equal(state().workspace.connectionStatus, "connected");
  assert.equal(state().workspace.versionLabel, "v3.0");
  assert.equal(state().tree.treeData.children[0].layer, "Frontend");
  assert.deepEqual(state().tree.treeData.children[0].contentTags, ["Source"]);
  assert.ok(state().activity.entries.some((entry) => entry.text === "Saved documentation"));
  const saved = await versions.saveVersion({
    intent: "Continue original history",
    done: "Verified compatibility",
  });
  assert.equal(saved.versionLabel, "v4.0");
  assert.ok(Number.isFinite(Date.parse(saved.timestamp)));
  assert.deepEqual(
    JSON.parse(disk.files.get("manifest.json").content).allVersions.map(
      (item) => item.versionLabel,
    ),
    ["v1.0", "v2.0", "v3.0", "v4.0"],
  );
  assert.deepEqual(
    ["v1.0", "v2.0", "v3.0"].map((label) => disk.files.get(`${label}.json`).content),
    oldBytes,
  );
  versions.loadVersion(0);
  assert.equal(state().workspace.versionLabel, "v1.0");
  assert.equal(state().tree.treeData.children[0].layer, "Frontend");
  assert.deepEqual(state().activity.entries.slice(0, 1), legacySnapshot("v1.0").logs);
});

test("late hydration merges saved versions rather than replacing the history list", async () => {
  const disk = versionDirectory();
  bind(disk);
  await versions.restoreLatestVersion();
  await versions.saveVersion({ intent: "Save before idle", done: "" });
  for (const callback of browser.idle) callback();
  await flush();
  assert.equal(state().versions.items.length, 4);
  assert.equal(state().workspace.versionLabel, "v4.0");
  assert.equal(state().versions.items[state().versions.currentIndex].versionLabel, "v4.0");
});

test("saving never overwrites edits made while a disk write is pending", async () => {
  const disk = directory("project_versions");
  bind(disk);
  initialize();
  const file = disk.file("workspace_config.json", "{}");
  const entered = deferred(),
    release = deferred();
  file.onWrite = async () => {
    entered.resolve();
    await release.promise;
  };
  const save = versions.saveVersion({ intent: "Before newer edits", done: "" });
  await entered.promise;
  const newer = tree();
  newer.children[0].description = "Newer unsaved edit";
  update((previous) => ({ ...previous, tree: { ...previous.tree, treeData: newer } }));
  release.resolve();
  const saved = await save;
  assert.equal(state().tree.treeData, newer);
  assert.equal(saved.treeData.children[0].description, "Original");
  assert.equal(state().workspace.syncStatus, "Changes Pending");
  assert.equal(state().workspace.versionLabel, saved.versionLabel);
});

test("a workspace switch while saving never commits old state into the replacement workspace", async () => {
  const disk = directory("project_versions");
  bind(disk);
  initialize();
  const entered = deferred(),
    release = deferred();
  disk.file("workspace_config.json", "{}").onWrite = async () => {
    entered.resolve();
    await release.promise;
  };
  const save = versions.saveVersion({ intent: "Old", done: "" });
  await entered.promise;
  filesystem.clearConnectedDirectories();
  initialize(tree("replacement"));
  const replacement = state().tree.treeData;
  release.resolve();
  await assert.rejects(save, /Workspace changed/);
  assert.equal(state().tree.treeData, replacement);
  assert.equal(state().versions.items.length, 1);
  assert.equal(disk.files.has("manifest.json"), false);
});

test("simultaneous saves serialize without duplicate labels", async () => {
  bind();
  initialize();
  const saved = await Promise.all([
    versions.saveVersion({ intent: "First", done: "" }),
    versions.saveVersion({ intent: "Second", done: "" }),
  ]);
  assert.deepEqual(
    saved.map((item) => item.versionLabel),
    ["v1.0", "v2.0"],
  );
  assert.equal(state().versions.items.length, 2);
});

test("a version restore during save remains the active view after the write completes", async () => {
  const disk = versionDirectory();
  bind(disk);
  await versions.restoreLatestVersion();
  await versions.saveVersion({ intent: "Populate history", done: "" });
  const entered = deferred(),
    release = deferred();
  disk.files.get("workspace_config.json").onWrite = async () => {
    entered.resolve();
    await release.promise;
  };
  const save = versions.saveVersion({ intent: "Captured current view", done: "" });
  await entered.promise;
  versions.loadVersion(0);
  const restored = state().tree.treeData;
  release.resolve();
  await save;
  assert.equal(state().tree.treeData, restored);
  assert.equal(state().workspace.versionLabel, "v1.0");
  assert.equal(state().versions.items[state().versions.currentIndex].versionLabel, "v1.0");
});

test("restoring a version clears both query text and active filter criteria", async () => {
  initialize();
  update((previous) => ({
    ...previous,
    filters: {
      ...previous.filters,
      query: "type:folder",
      criteria: { ...previous.filters.criteria, type: "folder" },
    },
  }));
  versions.loadVersion(0);
  assert.equal(state().filters.query, "");
  assert.equal(state().filters.criteria.type, "");
});

test("corrupt imported JSON is recoverable and does not change the current workspace", async () => {
  initialize();
  const before = state().tree.treeData;
  await assert.rejects(
    transfers.importWorkspaceJson(
      new File(['{"treeData":{"name":"bad","type":"file","path":"bad"}}'], "bad.json"),
    ),
    /Invalid workspace tree/,
  );
  assert.equal(state().tree.treeData, before);
  await assert.rejects(transfers.importWorkspaceJson({ size: 33 * 1024 * 1024 }), /32 MiB/);
});

test("valid import detaches the previous disk binding and keeps imported metadata", async () => {
  bind();
  initialize();
  const imported = tree("imported");
  imported.children[0].purpose = "Imported documentation";
  await transfers.importWorkspaceJson(
    new File([JSON.stringify({ treeData: imported })], "workspace.json"),
  );
  assert.equal(filesystem.getConnectedRootDirectory(), null);
  assert.equal(state().workspace.diskStatus, "Disk: Unbound");
  assert.equal(state().tree.treeData.children[0].purpose, "Imported documentation");
});

test("deletion confirmation cannot discard a newer tree", async () => {
  initialize();
  const value = runtime();
  value.selectNode("root/a.ts");
  const deletion = value.deleteSelected();
  const newer = tree();
  newer.children.push({ name: "new.ts", type: "file", path: "root/new.ts" });
  update((previous) => ({ ...previous, tree: { ...previous.tree, treeData: newer } }));
  feedback.resolveApplicationFeedback(true);
  await deletion;
  assert.equal(state().tree.treeData, newer);
  assert.equal(state().tree.treeData.children.length, 2);
  assert.equal(state().ui.feedback.title, "Workspace changed");
});

test("cancelling the directory picker preserves the old binding, tree and live watcher", async () => {
  const root = bind(versionDirectory());
  const value = runtime();
  window.showDirectoryPicker = async () => root;
  await value.connectWorkspace();
  await flush();
  const before = state().tree.treeData;
  const timerCount = browser.timers.size;
  window.showDirectoryPicker = async () => {
    throw new DOMException("Cancelled", "AbortError");
  };
  await value.connectWorkspace();
  assert.equal(filesystem.getConnectedRootDirectory(), root);
  assert.equal(state().tree.treeData, before);
  assert.equal(browser.timers.size, timerCount);
  assert.ok(timerCount > 0);
  assert.equal(state().workspace.connectionStatus, "connected");
});

test("cancelling onboarding restores the old workspace, configuration and watcher", async () => {
  const original = bind(versionDirectory());
  const value = runtime();
  window.showDirectoryPicker = async () => original;
  await value.connectWorkspace();
  const before = state().tree.treeData;
  const previousConfig = state().workspace.configuration;
  window.showDirectoryPicker = async () => directory("new-workspace");
  await value.connectWorkspace();
  assert.equal(state().workspace.connectionStatus, "onboarding");
  value.syncOnboardingScanSettings({ scanExcludes: "new-rule", parseGitignore: false });
  value.closeOnboarding();
  await flush();
  assert.equal(filesystem.getConnectedRootDirectory(), original);
  assert.equal(state().tree.treeData, before);
  assert.equal(state().workspace.configuration, previousConfig);
  assert.equal(state().workspace.connectionStatus, "connected");
  assert.ok(browser.timers.size > 0);
});

test("a corrupt connected workspace rolls back instead of entering destructive onboarding", async () => {
  initialize();
  const before = state().tree.treeData;
  const bad = directory("bad");
  bad.directory("project_versions").file("manifest.json", "not json");
  window.showDirectoryPicker = async () => bad;
  await runtime().connectWorkspace();
  assert.equal(state().tree.treeData, before);
  assert.equal(filesystem.getConnectedRootDirectory(), null);
  assert.equal(state().workspace.onboarding, null);
  assert.equal(state().ui.feedback.title, "Workspace connection failed");
});

test("stale connection rollback cannot discard an imported replacement workspace", async () => {
  initialize();
  const root = directory("connecting");
  const disk = root.directory("project_versions");
  const entered = deferred(),
    release = deferred();
  disk.file("workspace_config.json", JSON.stringify(configuration)).onRead = async () => {
    entered.resolve();
    await release.promise;
  };
  const value = runtime();
  window.showDirectoryPicker = async () => root;
  const connection = value.connectWorkspace();
  await entered.promise;
  await transfers.importWorkspaceJson(
    new File([JSON.stringify({ treeData: tree("replacement") })], "replacement.json"),
  );
  const replacement = state().tree.treeData;
  release.resolve();
  await connection;
  assert.equal(state().tree.treeData, replacement);
  assert.equal(filesystem.getConnectedRootDirectory(), null);
});

test("importing during onboarding does not leave future connection requests blocked", async () => {
  const value = runtime();
  window.showDirectoryPicker = async () => directory("first");
  await value.connectWorkspace();
  await transfers.importWorkspaceJson(
    new File([JSON.stringify({ treeData: tree("replacement") })], "replacement.json"),
  );
  window.showDirectoryPicker = async () => directory("next");
  await value.connectWorkspace();
  assert.equal(state().workspace.onboarding.directoryName, "next");
});

test("pending connection cannot save the old worktree into the new directory", async () => {
  initialize();
  const root = directory("connecting");
  const disk = root.directory("project_versions");
  const entered = deferred(),
    release = deferred();
  disk.file("workspace_config.json", JSON.stringify(configuration)).onRead = async () => {
    entered.resolve();
    await release.promise;
  };
  const value = runtime();
  window.showDirectoryPicker = async () => root;
  const connection = value.connectWorkspace();
  await entered.promise;
  await assert.rejects(
    versions.saveVersion({ intent: "Premature save", done: "" }),
    /Complete or cancel/,
  );
  assert.throws(
    () =>
      value.saveDetails({
        name: "root",
        layer: "",
        contentTags: [],
        description: "Premature",
        purpose: "",
      }),
    /Complete or cancel/,
  );
  assert.equal(disk.files.has("manifest.json"), false);
  release.resolve();
  await connection;
  value.closeOnboarding();
});

test("failed onboarding scan preserves the existing tree and allows retry", async () => {
  initialize();
  const before = state().tree.treeData;
  const root = directory("new-root");
  root.directory("unreadable").onEnumerate = () => {
    throw new Error("Denied");
  };
  window.showDirectoryPicker = async () => root;
  const value = runtime();
  await value.connectWorkspace();
  await value.chooseOnboardingOption("scan");
  assert.equal(state().tree.treeData, before);
  assert.notEqual(state().workspace.onboarding, null);
  root.directories.get("unreadable").onEnumerate = undefined;
  await value.chooseOnboardingOption("scan");
  assert.equal(state().tree.treeData.name, "new-root");
  assert.equal(state().workspace.connectionStatus, "connected");
});

test("manual/sample onboarding stays bound for saves without automatic structural replacement", async () => {
  window.showDirectoryPicker = async () => directory("disk");
  const value = runtime();
  await value.connectWorkspace();
  await value.chooseOnboardingOption("sample");
  assert.equal(state().tree.treeData.name, "open-deck-monorepo");
  assert.notEqual(filesystem.getConnectedRootDirectory(), null);
  assert.equal(browser.timers.size, 0);
});

test("loading a standalone sample detaches disk and stops synchronization", async () => {
  const root = bind(versionDirectory());
  window.showDirectoryPicker = async () => root;
  const value = runtime();
  await value.connectWorkspace();
  const load = value.loadSampleProject();
  feedback.resolveApplicationFeedback(true);
  await load;
  assert.equal(filesystem.getConnectedRootDirectory(), null);
  assert.equal(browser.timers.size, 0);
  assert.equal(state().workspace.diskStatus, "Disk: Unbound");
  assert.equal(state().tree.treeData.name, "open-deck-monorepo");
});

test("failed manual scan never removes the current worktree", async () => {
  const root = bind();
  initialize();
  root.onEnumerate = () => {
    throw new Error("Disconnected");
  };
  const before = state().tree.treeData;
  await runtime().rescanWorkspace();
  assert.equal(state().tree.treeData, before);
  assert.equal(state().workspace.rescan, null);
  assert.equal(state().workspace.syncStatus, "Sync Error");
  assert.equal(state().ui.feedback.title, "Workspace scan failed");
});

test("cancelling rescan review does not clear unsaved changes", async () => {
  bind();
  initialize();
  const value = runtime();
  await value.rescanWorkspace();
  value.closeRescan();
  await flush();
  assert.equal(state().workspace.hasUnsavedChanges, true);
  assert.equal(state().workspace.syncStatus, "Changes Pending");
});

test("polling errors and recovery retain unsaved worktree status", async () => {
  const root = directory("root");
  const disk = versionDirectory();
  root.directories.set("project_versions", disk);
  root.file("a.ts", "source");
  window.showDirectoryPicker = async () => root;
  const value = runtime();
  await value.connectWorkspace();
  await flush();
  value.selectNode("root/a.ts");
  value.saveDetails({
    name: "a.ts",
    description: "Unsaved notes",
    purpose: "Source",
    layer: "",
    contentTags: [],
  });
  root.onEnumerate = () => {
    throw new Error("Temporarily offline");
  };
  const warning = console.warn;
  console.warn = () => {};
  try {
    await browser.tick();
  } finally {
    console.warn = warning;
  }
  assert.equal(state().workspace.syncStatus, "Sync Error");
  assert.equal(state().workspace.hasUnsavedChanges, true);
  root.onEnumerate = undefined;
  root.files.get("a.ts").lastModified += 1;
  await browser.tick();
  assert.equal(state().workspace.hasUnsavedChanges, true);
  assert.equal(state().workspace.syncStatus, "Changes Pending");
  assert.equal(state().tree.treeData.children[0].description, "Unsaved notes");
});

test("stale manual scan cannot publish a review into a new workspace", async () => {
  const root = bind();
  initialize();
  const entered = deferred(),
    release = deferred();
  root.onEnumerate = async () => {
    entered.resolve();
    await release.promise;
  };
  const value = runtime();
  const scan = value.rescanWorkspace();
  await entered.promise;
  filesystem.clearConnectedDirectories();
  initialize(tree("new"));
  release.resolve();
  await scan;
  assert.equal(state().tree.treeData.name, "new");
  assert.equal(state().workspace.rescan, null);
});

test("cancelled icon copying removes its incomplete pack and keeps the active settings", async () => {
  bind();
  const source = directory("assets");
  source.file("large.svg", "x".repeat(2 * 1024 * 1024));
  const abort = new AbortController();
  const before = state().user.settings;
  await assert.rejects(
    icons.saveCustomIconPack({
      nickname: "Cancelled",
      mappingFile: new File([JSON.stringify({ defaultFile: "./icons/large.svg" })], "theme.json"),
      assetDirectory: source,
      signal: abort.signal,
      onProgress: (progress) => {
        if (progress.phase === "copying" && progress.copy.bytesCopied > 0) abort.abort();
      },
    }),
    { name: "AbortError" },
  );
  assert.deepEqual(await icons.listCustomIconPacks(), []);
  assert.equal(state().user.settings, before);
  assert.equal(
    filesystem.getConnectedVersionsDirectory().directories.get("custom_icon_packs").directories
      .size,
    0,
  );
});

test("failed icon copying removes its incomplete pack", async () => {
  bind();
  const source = directory("assets");
  source.file("broken.svg", "x").failRead = new Error("Asset read failed");
  await assert.rejects(
    icons.saveCustomIconPack({
      nickname: "Failed",
      mappingFile: new File([JSON.stringify({ defaultFile: "./icons/broken.svg" })], "theme.json"),
      assetDirectory: source,
    }),
    /Asset read failed/,
  );
  assert.deepEqual(await icons.listCustomIconPacks(), []);
  assert.equal(
    filesystem.getConnectedVersionsDirectory().directories.get("custom_icon_packs").directories
      .size,
    0,
  );
});

test("failed cleanup leaves incomplete packs unavailable with a recoverable error", async () => {
  bind();
  const packs = filesystem.getConnectedVersionsDirectory().directory("custom_icon_packs");
  packs.failRemove = new Error("Cleanup denied");
  const source = directory("assets");
  source.file("broken.svg", "x").failRead = new Error("Read failed");
  await assert.rejects(
    icons.saveCustomIconPack({
      nickname: "Failed",
      mappingFile: new File([JSON.stringify({ defaultFile: "./icons/broken.svg" })], "theme.json"),
      assetDirectory: source,
    }),
    /could not be removed/,
  );
  assert.equal(packs.directories.size, 1);
  assert.deepEqual(await icons.listCustomIconPacks(), []);
});

test("a late tag save cannot publish old results into a replacement workspace", async () => {
  const disk = directory("project_versions");
  bind(disk);
  initialize();
  const entered = deferred(),
    release = deferred();
  disk.file("workspace_config.json", "{}").onWrite = async () => {
    entered.resolve();
    await release.promise;
  };
  const save = tags.saveTagsAndLayers(configuration);
  await entered.promise;
  filesystem.clearConnectedDirectories();
  initialize(tree("replacement"));
  const replacement = state().tree.treeData;
  const entries = state().activity.entries;
  release.resolve();
  await assert.rejects(save, /Workspace changed/);
  assert.equal(state().tree.treeData, replacement);
  assert.equal(state().activity.entries, entries);
});

test("directories without a completion manifest are unavailable and cannot activate", async () => {
  bind();
  const packs = await filesystem
    .getConnectedVersionsDirectory()
    .getDirectoryHandle("custom_icon_packs", { create: true });
  packs.directory("partial").file("theme.json", JSON.stringify({ defaultFile: "X" }));
  assert.deepEqual(await icons.listCustomIconPacks(), []);
  await assert.rejects(icons.activateCustomIconPack("partial"), /completion manifest/);
});

test("a completed icon pack becomes available only after all assets are copied", async () => {
  bind();
  const assets = directory("assets");
  assets.file("file.svg", "<svg></svg>");
  let copyFinished = false;
  const id = await icons.saveCustomIconPack({
    nickname: "Complete",
    mappingFile: new File([JSON.stringify({ defaultFile: "./icons/file.svg" })], "theme.json"),
    assetDirectory: assets,
    onProgress: (progress) => {
      if (progress.phase === "copying" && progress.copy.filesCopied === 1) copyFinished = true;
      if (progress.phase === "activating") assert.equal(copyFinished, true);
    },
  });
  assert.equal(state().user.settings.customIconPackId, id);
  assert.equal((await icons.listCustomIconPacks()).length, 1);
  assert.equal(
    JSON.parse(
      filesystem
        .getConnectedVersionsDirectory()
        .directories.get("custom_icon_packs")
        .directories.get(id)
        .files.get("pack-manifest.json").content,
    ).status,
    "ready",
  );
});

test("confirmation from an old workspace cannot delete the same pack ID in a new workspace", async () => {
  bind();
  const revision = filesystem.getConnectionRevision();
  bind();
  const packs = filesystem.getConnectedVersionsDirectory().directory("custom_icon_packs");
  packs.directory("same");
  await assert.rejects(icons.deleteCustomIconPack("same", revision), /Workspace changed/);
  assert.equal(packs.directories.has("same"), true);
});
