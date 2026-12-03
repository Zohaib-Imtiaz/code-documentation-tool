import assert from "node:assert/strict";
import test, { before, beforeEach, after } from "node:test";
import { createServer } from "vite";
import {
  browserEnvironment,
  deferred,
  directory,
  tree,
  configuration,
  snapshot,
  versionDirectory,
} from "./helpers/integrity-fixtures.js";
let vite, store, filesystem, settings, feedback, tags, persistence, profiles, browser;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  store = await vite.ssrLoadModule("/src/state/application-store.ts");
  filesystem = await vite.ssrLoadModule("/src/filesystem/browser-filesystem.ts");
  settings = await vite.ssrLoadModule("/src/runtime/settings-runtime.ts");
  feedback = await vite.ssrLoadModule("/src/runtime/feedback-controller.ts");
  tags = await vite.ssrLoadModule("/src/runtime/tag-manager-runtime.ts");
  persistence = await vite.ssrLoadModule("/src/filesystem/version-persistence.ts");
  profiles = await vite.ssrLoadModule("/src/user/profile-service.ts");
});
beforeEach(async () => {
  browser = browserEnvironment();
  Object.assign(globalThis, {
    window: browser.window,
    document: browser.document,
    localStorage: browser.localStorage,
  });
  filesystem.clearConnectedDirectories();
  store.applicationStore.setState(structuredClone(store.initialApplicationState));
  await settings.initializeSettings();
});
after(async () => {
  filesystem.clearConnectedDirectories();
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.localStorage;
  await vite.close();
});
const state = () => store.applicationStore.getSnapshot();
function bind(disk = directory("project_versions")) {
  filesystem.setConnectedVersionsDirectory(disk);
  return disk;
}

test("quick theme and icon changes never write a profile until explicit Save", async () => {
  const disk = bind();
  let writes = 0;
  disk.file("user_user_default_settings.json", "previous bytes").onWrite = () => {
    writes++;
  };
  await settings.toggleTheme();
  await settings.changeIconTheme("outline");
  assert.equal(state().ui.theme, "light");
  assert.equal(state().user.settings.iconTheme, "outline");
  assert.equal(state().ui.preferences.dirty, true);
  assert.equal(writes, 0);
  assert.equal(localStorage.getItem("userSettings_user_default"), null);
  await settings.saveUserSettings(state().user.settings);
  assert.equal(writes, 1);
  assert.equal(state().ui.preferences.dirty, false);
  assert.equal(
    JSON.parse(disk.files.get("user_user_default_settings.json").content).theme,
    "light",
  );
});

test("user switching preserves separate session drafts without auto-saving", async () => {
  const disk = bind();
  settings.publishUserSettings(state().user.settings, true);
  await settings.toggleTheme();
  await settings.switchUser("bob");
  assert.equal(state().ui.theme, "dark");
  await settings.changeIconTheme("outline");
  await settings.switchUser("user_default");
  assert.equal(state().ui.theme, "light");
  assert.equal(state().user.settings.iconTheme, "lucide");
  assert.equal(state().ui.preferences.dirty, true);
  await settings.switchUser("bob");
  assert.equal(state().user.settings.iconTheme, "outline");
  assert.equal(disk.files.size, 0);
  assert.equal(localStorage.getItem("userSettings_bob"), null);
});

test("explicitly saved preferences survive a fresh loader while unsaved changes do not", async () => {
  const disk = bind();
  await settings.toggleTheme();
  await settings.saveUserSettings(state().user.settings);
  await settings.changeIconTheme("outline");
  const loader = new profiles.UserProfileService({ getVersionsDirectory: () => disk });
  const result = await loader.load(state().user.settings, "user_default");
  assert.equal(result.settings.theme, "light");
  assert.equal(result.settings.iconTheme, "lucide");
});

test("a failed profile disk save leaves both persistence targets unchanged and the draft retryable", async () => {
  const disk = bind(),
    profile = disk.file("user_user_default_settings.json", "saved bytes");
  localStorage.setItem("userSettings_user_default", "saved browser bytes");
  profile.failWrite = new Error("disk denied");
  await settings.toggleTheme();
  await assert.rejects(settings.saveUserSettings(state().user.settings), /disk denied/);
  assert.equal(profile.content, "saved bytes");
  assert.equal(localStorage.getItem("userSettings_user_default"), "saved browser bytes");
  assert.equal(state().ui.preferences.dirty, true);
  assert.equal(state().ui.preferences.saving, false);
  assert.match(state().ui.preferences.error, /disk denied/);
  delete profile.failWrite;
  await settings.saveUserSettings(state().user.settings);
  assert.equal(state().ui.preferences.dirty, false);
  assert.equal(state().ui.preferences.error, "");
});

test("browser storage failure rolls back an already committed profile disk write", async () => {
  const disk = bind(),
    profile = disk.file("user_user_default_settings.json", "original profile");
  await settings.toggleTheme();
  const original = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key.startsWith("userSettings_")) throw new Error("quota");
    original(key, value);
  };
  await assert.rejects(settings.saveUserSettings(state().user.settings), /quota/);
  assert.equal(profile.content, "original profile");
  assert.equal(state().ui.preferences.dirty, true);
});

test("a quick change during Save is retained as a newer unsaved draft", async () => {
  const disk = bind(),
    entered = deferred(),
    release = deferred();
  disk.file("user_user_default_settings.json", "{}").onWrite = async () => {
    entered.resolve();
    await release.promise;
  };
  await settings.toggleTheme();
  const captured = state().user.settings;
  const saving = settings.saveUserSettings(captured);
  await entered.promise;
  await settings.changeIconTheme("outline");
  release.resolve();
  await saving;
  assert.equal(state().user.settings.iconTheme, "outline");
  assert.equal(state().ui.preferences.dirty, true);
  assert.equal(
    JSON.parse(disk.files.get("user_user_default_settings.json").content).iconTheme,
    "lucide",
  );
});

test("duplicate saves and switching during Save are rejected before another write", async () => {
  const disk = bind(),
    entered = deferred(),
    release = deferred();
  let count = 0;
  disk.file("user_user_default_settings.json", "{}").onWrite = async () => {
    count++;
    entered.resolve();
    await release.promise;
  };
  const saving = settings.saveUserSettings(state().user.settings);
  await entered.promise;
  await assert.rejects(settings.saveUserSettings(state().user.settings), /already saving/);
  await assert.rejects(settings.switchUser("bob"), /Wait for/);
  release.resolve();
  await saving;
  assert.equal(count, 1);
});

test("a workspace switch during Save rolls back the old target and cannot publish into the new one", async () => {
  const disk = bind(),
    entered = deferred(),
    release = deferred();
  const profile = disk.file("user_user_default_settings.json", "original");
  profile.onWrite = async () => {
    entered.resolve();
    await release.promise;
  };
  await settings.toggleTheme();
  const saving = settings.saveUserSettings(state().user.settings);
  await entered.promise;
  filesystem.clearConnectedDirectories();
  store.applicationStore.setState(structuredClone(store.initialApplicationState));
  release.resolve();
  await assert.rejects(saving, { name: "AbortError" });
  assert.equal(profile.content, "original");
  assert.equal(state().ui.theme, "dark");
  assert.equal(state().ui.preferences.saving, false);
  assert.equal(localStorage.getItem("userSettings_user_default"), null);
});

test("a late user load cannot replace a more recent user switch", async () => {
  const disk = bind(),
    entered = deferred(),
    release = deferred();
  disk.file("user_alice_settings.json", '{"theme":"light"}').onRead = async () => {
    entered.resolve();
    await release.promise;
  };
  const alice = settings.switchUser("alice");
  await entered.promise;
  await settings.switchUser("bob");
  release.resolve();
  await assert.rejects(alice, { name: "AbortError" });
  assert.equal(state().user.userId, "bob");
});

test("loading another user's partial saved profile never inherits the current user's icon preference", async () => {
  const disk = bind();
  await settings.changeIconTheme("outline");
  disk.file("user_alice_settings.json", '{"theme":"light"}');
  await settings.switchUser("alice");
  assert.equal(state().ui.theme, "light");
  assert.equal(state().user.settings.iconTheme, "lucide");
});

test("unreadable saved preferences produce an actionable recovery notice", async () => {
  const disk = bind();
  disk.file("user_alice_settings.json", "{}").failRead = new Error("permission denied");
  await settings.switchUser("alice");
  assert.equal(state().user.userId, "alice");
  assert.match(state().ui.feedback.message, /permission denied/);
});

test("failed tag persistence cannot mutate the tree or browser configuration", async () => {
  const disk = bind(),
    root = tree();
  disk.file("workspace_config.json", "old config").failWrite = new Error("denied");
  store.applicationStore.setState((previous) => ({
    ...previous,
    tree: { ...previous.tree, treeData: root },
  }));
  const before = state().workspace.configuration;
  await assert.rejects(tags.saveTagsAndLayers(configuration), /denied/);
  assert.equal(state().tree.treeData, root);
  assert.equal(state().workspace.configuration, before);
  assert.equal(localStorage.getItem("directoryVisualizer.workspaceConfiguration"), null);
});

test("a failed manifest commit rolls back snapshot and configuration and permits a clean retry", async () => {
  const disk = bind(versionDirectory(["v1.0"])),
    manifest = disk.files.get("manifest.json"),
    original = manifest.content;
  disk.file("workspace_config.json", "original config");
  manifest.failWrite = new Error("manifest denied");
  await assert.rejects(
    persistence.writeVersionToDisk(
      disk,
      snapshot("v2.0"),
      [snapshot("v1.0"), snapshot("v2.0")],
      configuration,
    ),
    /manifest denied/,
  );
  assert.equal(manifest.content, original);
  assert.equal(disk.files.has("v2.0.json"), false);
  assert.equal(disk.files.get("workspace_config.json").content, "original config");
  delete manifest.failWrite;
  await persistence.writeVersionToDisk(
    disk,
    snapshot("v2.0"),
    [snapshot("v1.0"), snapshot("v2.0")],
    configuration,
  );
  assert.equal(JSON.parse(manifest.content).latestVersion, "v2.0");
});

test("incomplete rollback is explicit and never reports a successful save", async () => {
  const disk = bind(versionDirectory(["v1.0"]));
  disk.files.get("manifest.json").failWrite = new Error("denied");
  disk.failRemove = new Error("cleanup denied");
  await assert.rejects(
    persistence.writeVersionToDisk(disk, snapshot("v2.0"), [snapshot("v2.0")]),
    /recovery was incomplete/,
  );
  assert.equal(JSON.parse(disk.files.get("manifest.json").content).latestVersion, "v1.0");
});

test("an orphaned version file is never overwritten on retry", async () => {
  const disk = bind(versionDirectory(["v1.0"]));
  disk.file("v2.0.json", "recover this snapshot");
  await assert.rejects(
    persistence.writeVersionToDisk(disk, snapshot("v2.0"), [snapshot("v2.0")]),
    /Unindexed version/,
  );
  assert.equal(disk.files.get("v2.0.json").content, "recover this snapshot");
});

test("a notice replacing a pending confirmation settles it as declined", async () => {
  const confirmation = feedback.showApplicationConfirm({ title: "Delete?", message: "Confirm" });
  feedback.showApplicationNotice({ title: "Disk error", message: "Retry" });
  assert.equal(await confirmation, false);
  assert.equal(state().ui.feedback.kind, "notice");
});

test("async event actions catch sync and async failures; stale failures do not open another workspace's notice", async () => {
  assert.equal(
    await feedback.runApplicationAction("Download failed", async () => {
      throw new Error("disk gone");
    }),
    false,
  );
  assert.equal(state().ui.feedback.title, "Download failed");
  const previous = state().ui.feedback;
  assert.equal(
    await feedback.runApplicationAction(
      "Stale",
      () => {
        throw new Error("late");
      },
      () => false,
    ),
    false,
  );
  assert.equal(state().ui.feedback, previous);
});

test("malformed saved profile fields recover visibly instead of publishing invalid React inputs", async () => {
  const disk = bind();
  disk.file("user_alice_settings.json", '{"theme":42,"customIconMap":"wrong"}');
  await settings.switchUser("alice");
  assert.equal(state().ui.theme, "dark");
  assert.deepEqual(state().user.settings.customIconMap, {});
  assert.match(state().ui.feedback.message, /Invalid user preference/);
});
