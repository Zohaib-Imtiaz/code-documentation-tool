import assert from "node:assert/strict";
import test, { before, after, beforeEach, afterEach } from "node:test";
import { createServer } from "vite";
import {
  browserEnvironment,
  deferred,
  directory,
  flush,
  versionDirectory,
} from "./helpers/integrity-fixtures.js";

let vite, store, filesystem, icons, workspace, browser;
const originalCreate = URL.createObjectURL,
  originalRevoke = URL.revokeObjectURL;
let created, revoked, runtime;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });
  store = await vite.ssrLoadModule("/src/state/application-store.ts");
  filesystem = await vite.ssrLoadModule("/src/filesystem/browser-filesystem.ts");
  icons = await vite.ssrLoadModule("/src/runtime/custom-icon-runtime.ts");
  workspace = await vite.ssrLoadModule("/src/runtime/workspace-runtime.ts");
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
  created = [];
  revoked = [];
  URL.createObjectURL = (file) => {
    assert.ok(file instanceof Blob);
    const url = originalCreate(file);
    created.push(url);
    return url;
  };
  URL.revokeObjectURL = (url) => {
    revoked.push(url);
    originalRevoke(url);
  };
});
afterEach(async () => {
  runtime?.dispose();
  runtime = undefined;
  filesystem.clearConnectedDirectories();
  await flush();
  for (const url of created) originalRevoke(url);
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
});
after(async () => {
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.localStorage;
  await vite.close();
});
const state = () => store.applicationStore.getSnapshot();
function bind(map, disk = directory("project_versions")) {
  const root = directory("root");
  root.directories.set("project_versions", disk);
  const pack = disk.directory("custom_icon_packs").directory("test-pack");
  pack.file(
    "pack-manifest.json",
    JSON.stringify({
      id: "test-pack",
      name: "Test Pack",
      nickname: "",
      mappingFile: "theme.json",
      status: "ready",
    }),
  );
  pack.file("theme.json", JSON.stringify(map));
  const assets = pack.directory("icons");
  filesystem.setConnectedRootDirectory(root);
  filesystem.setConnectedVersionsDirectory(disk);
  store.applicationStore.setState((previous) => ({
    ...previous,
    user: {
      ...previous.user,
      settings: {
        ...previous.user.settings,
        iconTheme: "custom",
        customIconPackId: "test-pack",
        customIconMap: map,
      },
    },
  }));
  return { root, disk, assets };
}

test("restoration deduplicates shared assets and never waits for a settings disk write", async () => {
  const { disk, assets } = bind({
    folderClosed: "./icons/shared.svg",
    folderOpen: "./icons/shared.svg",
    defaultFile: "./icons/shared.svg",
    ext: { ts: "./icons/shared.svg", js: "./icons/shared.svg" },
  });
  let reads = 0,
    writes = 0;
  assets.file("shared.svg", "<svg></svg>").onGetFile = () => {
    reads += 1;
  };
  const profile = disk.file("user_user_default_settings.json", "original bytes");
  profile.onWrite = () => {
    writes += 1;
    throw new Error("Restoration must not write profiles");
  };
  await icons.ensureActiveCustomIconPack();
  const map = state().user.settings.customIconMap;
  assert.equal(reads, 1);
  assert.equal(created.length, 1);
  assert.equal(writes, 0);
  assert.equal(profile.content, "original bytes");
  assert.ok(map.defaultFile.startsWith("blob:"));
  assert.equal(map.folderClosed, map.defaultFile);
  assert.equal(map.folderOpen, map.defaultFile);
  assert.equal(map.ext.ts, map.ext.js);
  assert.equal(state().ui.iconHydration.status, "ready");
});

test(
  "asset hydration runs concurrently with a bounded eight-read limit",
  { timeout: 5000 },
  async () => {
    const map = {
      ext: Object.fromEntries(
        Array.from({ length: 20 }, (_, index) => [`ext${index}`, `./icons/${index}.svg`]),
      ),
    };
    const { assets } = bind(map);
    const firstBatch = deferred(),
      release = deferred();
    let active = 0,
      maximum = 0,
      total = 0;
    for (let index = 0; index < 20; index += 1)
      assets.file(`${index}.svg`, "<svg></svg>").onGetFile = async () => {
        active += 1;
        total += 1;
        maximum = Math.max(maximum, active);
        if (active === 8) firstBatch.resolve();
        await release.promise;
        active -= 1;
      };
    const loading = icons.ensureActiveCustomIconPack();
    await firstBatch.promise;
    assert.equal(state().ui.iconHydration.status, "loading");
    assert.equal(total, 8);
    release.resolve();
    await loading;
    assert.equal(maximum, 8);
    assert.equal(total, 20);
    assert.equal(created.length, 20);
    assert.equal(state().ui.iconHydration.status, "ready");
  },
);

test(
  "an existing workspace tree becomes available while custom assets are still reading",
  { timeout: 5000 },
  async () => {
    const { root, disk, assets } = bind({ defaultFile: "./icons/file.svg" }, versionDirectory());
    disk.file("user_user_default_settings.json", JSON.stringify(state().user.settings));
    const entered = deferred(),
      release = deferred();
    assets.file("file.svg", "<svg></svg>").onGetFile = async () => {
      entered.resolve();
      await release.promise;
    };
    filesystem.clearConnectedDirectories();
    window.showDirectoryPicker = async () => root;
    runtime = new workspace.WorkspaceRuntime();
    await runtime.connectWorkspace();
    await entered.promise;
    assert.equal(state().workspace.connectionStatus, "connected");
    assert.equal(state().workspace.versionLabel, "v3.0");
    assert.equal(state().tree.treeData.children[0].name, "a.ts");
    assert.equal(state().ui.iconHydration.status, "loading");
    release.resolve();
    await flush();
    assert.equal(state().ui.iconHydration.status, "ready");
    assert.ok(state().user.settings.customIconMap.defaultFile.startsWith("blob:"));
  },
);

test("pack selection changes a draft and only explicit Save User Settings persists it", async () => {
  const { disk, assets } = bind({ defaultFile: "./icons/file.svg" });
  assets.file("file.svg", "<svg></svg>");
  await icons.activateCustomIconPack("test-pack");
  assert.equal(disk.files.has("user_user_default_settings.json"), false);
  const settings = await vite.ssrLoadModule("/src/runtime/settings-runtime.ts");
  await settings.saveUserSettings(state().user.settings);
  const saved = JSON.parse(disk.files.get("user_user_default_settings.json").content);
  assert.equal(saved.customIconPackId, "test-pack");
  assert.equal(saved.iconTheme, "custom");
  assert.ok(
    !JSON.stringify(saved.customIconMap).includes("blob:"),
    "portable disk mappings cannot contain session-only Blob URLs",
  );
});

test("missing assets produce a recoverable fallback instead of broken relative image URLs", async () => {
  bind({ defaultFile: "./icons/missing.svg", ext: { ts: "./icons/missing.svg" } });
  await icons.ensureActiveCustomIconPack();
  assert.equal(state().ui.iconHydration.status, "ready");
  assert.equal(state().ui.iconHydration.missingAssets, 1);
  assert.equal(state().user.settings.customIconMap.defaultFile, undefined);
  assert.deepEqual(state().user.settings.customIconMap.ext, {});
  assert.equal(created.length, 0);
});

test(
  "a workspace change during hydration cannot publish the old pack or leak its new URLs",
  { timeout: 5000 },
  async () => {
    const { assets } = bind({ defaultFile: "./icons/file.svg" });
    const entered = deferred(),
      release = deferred();
    assets.file("file.svg", "<svg></svg>").onGetFile = async () => {
      entered.resolve();
      await release.promise;
    };
    const loading = icons.ensureActiveCustomIconPack();
    await entered.promise;
    filesystem.clearConnectedDirectories();
    store.applicationStore.setState(structuredClone(store.initialApplicationState));
    release.resolve();
    await assert.rejects(loading, { name: "AbortError" });
    assert.equal(state().user.settings.iconTheme, "lucide");
    assert.equal(state().ui.iconHydration.status, "idle");
    assert.equal(created.length, 1);
    assert.ok(revoked.includes(created[0]));
  },
);

test(
  "a theme change during background restoration keeps the new theme and completes icon loading",
  { timeout: 5000 },
  async () => {
    const { assets } = bind({ defaultFile: "./icons/file.svg" });
    const entered = deferred(),
      release = deferred();
    assets.file("file.svg", "<svg></svg>").onGetFile = async () => {
      entered.resolve();
      await release.promise;
    };
    const loading = icons.ensureActiveCustomIconPack();
    await entered.promise;
    store.applicationStore.setState((previous) => ({
      ...previous,
      user: { ...previous.user, settings: { ...previous.user.settings, theme: "light" } },
      ui: { ...previous.ui, theme: "light" },
    }));
    release.resolve();
    await loading;
    assert.equal(state().ui.iconHydration.status, "ready");
    assert.equal(state().ui.theme, "light");
    assert.equal(state().user.settings.theme, "light");
    assert.ok(state().user.settings.customIconMap.defaultFile.startsWith("blob:"));
  },
);

test("selecting a previously saved Custom preset reloads its assets without saving preferences", async () => {
  const { disk, assets } = bind({ defaultFile: "./icons/file.svg" });
  assets.file("file.svg", "<svg></svg>");
  const settings = await vite.ssrLoadModule("/src/runtime/settings-runtime.ts");
  await settings.changeIconTheme("lucide");
  store.applicationStore.setState((previous) => ({
    ...previous,
    user: { ...previous.user, settings: { ...previous.user.settings, customIconMap: {} } },
  }));
  await settings.changeIconTheme("custom");
  assert.equal(state().ui.iconHydration.status, "ready");
  assert.ok(state().user.settings.customIconMap.defaultFile.startsWith("blob:"));
  assert.equal(disk.files.has("user_user_default_settings.json"), false);
});
