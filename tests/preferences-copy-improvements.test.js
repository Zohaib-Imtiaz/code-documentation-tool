import assert from "node:assert/strict";
import fs from "node:fs";
import test, { before, beforeEach, after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { browserEnvironment, deferred, directory } from "./helpers/integrity-fixtures.js";

let vite, store, filesystem, settings, profiles, comparison, rules, icons, copyStore, tasks;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  [store, filesystem, settings, profiles, comparison, rules, icons, copyStore, tasks] =
    await Promise.all(
      [
        "/src/state/application-store.ts",
        "/src/filesystem/browser-filesystem.ts",
        "/src/runtime/settings-runtime.ts",
        "/src/user/profile-service.ts",
        "/src/user/preference-comparison.ts",
        "/src/core/Workspace/Workspace.rule-draft.ts",
        "/src/runtime/custom-icon-runtime.ts",
        "/src/state/icon-copy-store.ts",
        "/src/runtime/icon-copy-task.ts",
      ].map((path) => vite.ssrLoadModule(path)),
    );
});
beforeEach(async () => {
  const browser = browserEnvironment();
  Object.assign(globalThis, {
    window: browser.window,
    document: browser.document,
    localStorage: browser.localStorage,
  });
  filesystem.clearConnectedDirectories();
  store.applicationStore.setState(structuredClone(store.initialApplicationState));
  copyStore.iconCopyTaskStore.publish(null);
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
function bind() {
  const disk = directory("project_versions");
  filesystem.setConnectedVersionsDirectory(disk);
  return disk;
}
async function render(path, props) {
  const component = (await vite.ssrLoadModule(`/src/${path}.tsx`)).default,
    document = globalThis.document;
  delete globalThis.document;
  try {
    return renderToStaticMarkup(createElement(component, props));
  } finally {
    globalThis.document = document;
  }
}
function taskFixture(copy) {
  const view = new copyStore.IconCopyStore();
  let revision = 1,
    owner = { userId: "alice", iconTheme: "lucide", packId: "" },
    closed = 0,
    opened = 0;
  const controller = new tasks.IconCopyTaskController(
    {
      copy,
      activate: async () => {},
      getRevision: () => revision,
      getOwner: () => owner,
      closeDialog: () => {
        closed++;
      },
      openDialog: () => {
        opened++;
      },
    },
    view,
  );
  return {
    controller,
    view,
    setRevision(value) {
      revision = value;
    },
    setOwner(value) {
      owner = value;
    },
    counts: () => ({ closed, opened }),
  };
}
const input = () => ({
  nickname: "My Icons",
  mappingFile: new File(['{"defaultFile":"./icons/file.svg"}'], "theme.json"),
  assetDirectory: null,
});
const progress = {
  phase: "copying",
  copy: {
    filesCopied: 2,
    totalFiles: 10,
    directoriesCopied: 0,
    totalDirectories: 1,
    bytesCopied: 200,
    totalBytes: 1000,
    currentPath: "file.svg",
  },
};

test("first-time profiles explicitly have no saved values, both unbound and in a connected workspace", async () => {
  assert.equal(state().ui.preferences.savedProfile.settings, null);
  assert.equal(state().ui.preferences.savedProfile.diskStatus, "unavailable");
  const disk = bind();
  await settings.loadConnectedSettings();
  assert.equal(state().ui.preferences.savedProfile.source, "defaults");
  assert.equal(state().ui.preferences.savedProfile.diskStatus, "missing");
  assert.equal(disk.files.size, 0);
  await settings.saveUserSettings(state().user.settings);
  assert.equal(state().ui.preferences.savedProfile.diskStatus, "saved");
  assert.deepEqual(
    state().ui.preferences.savedProfile.diskSettings,
    JSON.parse(disk.files.get("user_user_default_settings.json").content),
  );
});

test("disk values remain distinguishable from applied drafts and comparison reports exactly the changed fields", async () => {
  const disk = bind();
  disk.file("user_user_default_settings.json", '{"theme":"dark","iconTheme":"outline"}');
  await settings.loadConnectedSettings();
  await settings.toggleTheme();
  settings.setRuleDeletionConfirmation(false);
  const profile = state().ui.preferences.savedProfile;
  assert.equal(profile.diskSettings.theme, "dark");
  assert.equal(state().user.settings.theme, "light");
  assert.deepEqual(
    comparison
      .compareUserPreferences(state().user.settings, profile.settings)
      .filter((row) => row.changed)
      .map((row) => row.label),
    ["Interface theme", "Confirm rule deletion"],
  );
  assert.equal(
    JSON.parse(disk.files.get("user_user_default_settings.json").content).confirmRuleDeletion,
    undefined,
  );
});

test("opening Settings refreshes actual disk values without replacing a live preference draft", async () => {
  const disk = bind(),
    file = disk.file("user_user_default_settings.json", '{"theme":"dark","iconTheme":"lucide"}');
  await settings.loadConnectedSettings();
  await settings.toggleTheme();
  const live = state().user.settings;
  file.content = '{"theme":"dark","iconTheme":"outline"}';
  await settings.refreshSavedUserProfile();
  assert.equal(state().user.settings, live);
  assert.equal(state().user.settings.theme, "light");
  assert.equal(state().ui.preferences.savedProfile.diskSettings.iconTheme, "outline");
  assert.equal(state().ui.preferences.dirty, true);
});

test("a stale comparison refresh cannot replace metadata from a completed save", async () => {
  const disk = bind(),
    file = disk.file("user_user_default_settings.json", '{"theme":"dark"}');
  await settings.loadConnectedSettings();
  await settings.toggleTheme();
  const entered = deferred(),
    release = deferred();
  file.onRead = async () => {
    entered.resolve();
    await release.promise;
  };
  const refreshing = settings.refreshSavedUserProfile();
  await entered.promise;
  delete file.onRead;
  await settings.saveUserSettings(state().user.settings);
  const saved = state().ui.preferences.savedProfile;
  release.resolve();
  await refreshing;
  assert.equal(state().ui.preferences.savedProfile, saved);
  assert.equal(saved.diskSettings.theme, "light");
});

test("missing or unreadable disk profiles preserve browser provenance without claiming a saved disk file", async () => {
  const disk = bind();
  localStorage.setItem("userSettings_alice", '{"theme":"light"}');
  const loader = new profiles.UserProfileService({ getVersionsDirectory: () => disk });
  let result = await loader.load(state().user.settings, "alice");
  assert.equal(result.savedProfile.source, "browser storage");
  assert.equal(result.savedProfile.diskStatus, "missing");
  assert.equal(result.savedProfile.diskSettings, null);
  disk.file("user_alice_settings.json", "broken JSON");
  result = await loader.load(state().user.settings, "alice");
  assert.equal(result.savedProfile.diskStatus, "error");
  assert.equal(result.settings.theme, "light");
  assert.ok(result.warning);
});

test("confirmation suppression is per user, persists only on explicit Save, and older profiles default to confirmation", async () => {
  const disk = bind();
  await settings.loadConnectedSettings();
  settings.setRuleDeletionConfirmation(false);
  assert.equal(disk.files.size, 0);
  assert.equal(localStorage.getItem("userSettings_user_default"), null);
  await settings.switchUser("bob");
  assert.equal(state().user.settings.confirmRuleDeletion, true);
  await settings.switchUser("user_default");
  assert.equal(state().user.settings.confirmRuleDeletion, false);
  await settings.saveUserSettings(state().user.settings);
  const loader = new profiles.UserProfileService({ getVersionsDirectory: () => disk });
  assert.equal(
    (await loader.load(state().user.settings, "user_default")).settings.confirmRuleDeletion,
    false,
  );
  disk.file("user_older_settings.json", '{"theme":"light"}');
  assert.equal(
    (await loader.load(state().user.settings, "older")).settings.confirmRuleDeletion,
    true,
  );
  disk.file("user_invalid_settings.json", '{"confirmRuleDeletion":"no"}');
  const invalid = await loader.load(state().user.settings, "invalid");
  assert.equal(invalid.savedProfile.diskStatus, "error");
  assert.equal(invalid.settings.confirmRuleDeletion, true);
});

test("failed saving retains the old disk comparison and a newer applied preference remains dirty during saving", async () => {
  const disk = bind(),
    file = disk.file("user_user_default_settings.json", '{"theme":"dark"}');
  await settings.loadConnectedSettings();
  const saved = state().ui.preferences.savedProfile;
  await settings.toggleTheme();
  file.failWrite = new Error("denied");
  await assert.rejects(settings.saveUserSettings(state().user.settings), /denied/);
  assert.equal(state().ui.preferences.savedProfile, saved);
  delete file.failWrite;
  const entered = deferred(),
    release = deferred();
  file.onWrite = async () => {
    entered.resolve();
    await release.promise;
  };
  const saving = settings.saveUserSettings(state().user.settings);
  await entered.promise;
  settings.setRuleDeletionConfirmation(false);
  release.resolve();
  await saving;
  assert.equal(state().ui.preferences.savedProfile.diskSettings.confirmRuleDeletion, true);
  assert.equal(state().user.settings.confirmRuleDeletion, false);
  assert.equal(state().ui.preferences.dirty, true);
});

test("removing a rule is immutable, removes only its own matching rules and protects the final layer", () => {
  const draft = structuredClone(state().workspace.configuration),
    original = structuredClone(draft);
  const tag = Object.keys(draft.contentTags)[0];
  assert.ok(tag);
  const removed = rules.removeRuleDefinition(draft, "content", tag);
  assert.equal(Object.hasOwn(removed.contentTags, tag), false);
  assert.equal(Object.hasOwn(removed.contentTagRules, tag), false);
  assert.equal(removed.layers, draft.layers);
  assert.deepEqual(draft, original);
  assert.equal(rules.removeRuleDefinition(draft, "content", "already removed"), draft);
  assert.throws(
    () => rules.removeRuleDefinition({ ...draft, layers: { Only: "#000" } }, "layer", "Only"),
    /At least one/,
  );
});

test("minimizing/restoring preserves one copy, its signal and measured progress; successful copying waits for activation consent", async () => {
  const entered = deferred(),
    release = deferred();
  let count = 0,
    command;
  const fixture = taskFixture(async (value) => {
    count++;
    command = value;
    entered.resolve();
    await release.promise;
    return "my-icons";
  });
  const promise = fixture.controller.start(input());
  await entered.promise;
  assert.equal(fixture.controller.start(input()), promise);
  fixture.controller.minimize();
  assert.equal(command.signal.aborted, false);
  command.onProgress(progress);
  assert.equal(fixture.view.getSnapshot().minimized, true);
  assert.deepEqual(fixture.view.getSnapshot().progress, progress);
  fixture.controller.restore();
  assert.equal(fixture.view.getSnapshot().minimized, false);
  fixture.controller.minimize();
  release.resolve();
  await promise;
  assert.equal(count, 1);
  assert.equal(fixture.view.getSnapshot().status, "ready");
  assert.equal(fixture.view.getSnapshot().packId, "my-icons");
  assert.deepEqual(fixture.counts(), { closed: 3, opened: 1 });
  fixture.controller.dismiss();
});

test("background copying never activates over a newer icon choice or another user", async () => {
  const entered = deferred(),
    release = deferred();
  let command;
  const fixture = taskFixture(async (value) => {
    command = value;
    entered.resolve();
    await release.promise;
    return "my-icons";
  });
  const pending = fixture.controller.start(input());
  await entered.promise;
  assert.equal(command.shouldActivate(), false);
  fixture.setOwner({ userId: "alice", iconTheme: "outline", packId: "" });
  assert.equal(command.shouldActivate(), false);
  fixture.setOwner({ userId: "bob", iconTheme: "lucide", packId: "" });
  assert.equal(command.shouldActivate(), false);
  release.resolve();
  await pending;
  assert.equal(fixture.counts().closed, 1);
  assert.equal(fixture.view.getSnapshot().status, "ready");
  fixture.controller.dismiss();
});

test("workspace changes discard stale progress/completion and make an old retry unavailable", async () => {
  const entered = deferred(),
    release = deferred();
  let command;
  const fixture = taskFixture(async (value) => {
    command = value;
    entered.resolve();
    await release.promise;
    throw new DOMException("Changed", "AbortError");
  });
  const pending = fixture.controller.start(input());
  await entered.promise;
  fixture.setRevision(2);
  command.onProgress(progress);
  assert.equal(fixture.view.getSnapshot().progress.phase, "preparing");
  assert.equal(command.shouldActivate(), false);
  release.resolve();
  await pending;
  assert.equal(fixture.view.getSnapshot(), null);
  assert.equal(fixture.counts().closed, 0);
  await fixture.controller.retry();
  assert.equal(fixture.view.getSnapshot(), null);
});

test("minimized failures remain recoverable and retry once; task dismissal cannot cancel a running copy", async () => {
  let calls = 0;
  const fixture = taskFixture(async () => {
    if (++calls === 1) throw new Error("disk full");
    return "my-icons";
  });
  const pending = fixture.controller.start(input());
  fixture.controller.minimize();
  fixture.controller.dismiss();
  assert.equal(fixture.view.getSnapshot().status, "running");
  await pending;
  assert.equal(fixture.view.getSnapshot().status, "error");
  assert.equal(fixture.view.getSnapshot().message, "disk full");
  assert.equal(fixture.view.getSnapshot().minimized, true);
  await fixture.controller.retry();
  assert.equal(calls, 2);
  assert.equal(fixture.view.getSnapshot().status, "ready");
  await fixture.controller.activate();
  assert.equal(fixture.view.getSnapshot(), null);
});

test("a changed workspace binding promptly aborts IO and releases its context subscription; ordinary edits do not", async () => {
  const view = new copyStore.IconCopyStore(),
    entered = deferred();
  let revision = 1,
    notify,
    command,
    unsubscribed = 0;
  const controller = new tasks.IconCopyTaskController(
    {
      activate: async () => {},
      getRevision: () => revision,
      getOwner: () => ({ userId: "alice", iconTheme: "lucide", packId: "" }),
      closeDialog() {
        assert.fail("Stale work must not close a new workspace's dialog");
      },
      openDialog() {},
      subscribeContext(listener) {
        notify = listener;
        return () => {
          unsubscribed++;
        };
      },
      async copy(value) {
        command = value;
        entered.resolve();
        await new Promise((_, reject) =>
          value.signal.addEventListener("abort", () => reject(value.signal.reason), { once: true }),
        );
        return "unused";
      },
    },
    view,
  );
  const pending = controller.start(input());
  await entered.promise;
  notify();
  assert.equal(command.signal.aborted, false);
  revision = 2;
  notify();
  assert.equal(command.signal.aborted, true);
  await pending;
  assert.equal(view.getSnapshot(), null);
  assert.equal(unsubscribed, 1);
});

test("Cancel aborts the copy, retains terminal feedback and is blocked during activation", async () => {
  const entered = deferred();
  let command;
  const fixture = taskFixture(async (value) => {
    command = value;
    entered.resolve();
    await new Promise((_, reject) =>
      value.signal.addEventListener("abort", () => reject(value.signal.reason), { once: true }),
    );
    return "unused";
  });
  const pending = fixture.controller.start(input());
  await entered.promise;
  command.onProgress({ phase: "activating" });
  fixture.controller.cancel();
  assert.equal(command.signal.aborted, false);
  command.onProgress(progress);
  fixture.controller.cancel();
  assert.equal(command.signal.aborted, true);
  assert.equal(fixture.view.getSnapshot().cancelRequested, true);
  await pending;
  assert.equal(fixture.view.getSnapshot().status, "cancelled");
  fixture.controller.dismiss();
  assert.equal(fixture.view.getSnapshot(), null);
});

test("a successfully copied pack stays ready when auto-activation is declined, without changing the user's preset", async () => {
  const disk = bind();
  await icons.saveCustomIconPack({ ...input(), shouldActivate: () => false });
  const packs = await icons.listCustomIconPacks();
  assert.equal(packs.length, 1);
  assert.equal(packs[0].status, "ready");
  assert.equal(state().user.settings.iconTheme, "lucide");
  assert.equal(state().ui.feedback, null);
  assert.equal(disk.files.has("user_user_default_settings.json"), false);
});

test("a workspace switch during mapping-file reading cannot create icon directories in the replacement workspace", async () => {
  bind();
  const replacement = directory("replacement"),
    entered = deferred(),
    release = deferred(),
    command = input();
  Object.defineProperty(command.mappingFile, "text", {
    value: async () => {
      entered.resolve();
      await release.promise;
      return '{"defaultFile":"./icons/file.svg"}';
    },
  });
  const pending = icons.saveCustomIconPack(command);
  await entered.promise;
  filesystem.setConnectedVersionsDirectory(replacement);
  release.resolve();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(replacement.directories.size, 0);
  assert.equal(replacement.files.size, 0);
});

test("settings comparison renders first-time state and real saved/applied values in a semantic table", async () => {
  let markup = await render("features/Header/UserPreferenceComparison", {
    settings: state().user.settings,
    profile: state().ui.preferences.savedProfile,
  });
  assert.match(markup, /first-time profile/);
  assert.match(markup, /Not saved yet/);
  assert.match(markup, /<caption>/);
  const saved = { ...state().user.settings, theme: "dark" },
    applied = { ...saved, theme: "light" };
  markup = await render("features/Header/UserPreferenceComparison", {
    settings: applied,
    profile: { source: "disk", settings: saved, diskStatus: "saved", diskSettings: saved },
  });
  assert.match(markup, /Saved on disk/);
  assert.match(markup, /Dark/);
  assert.match(markup, /Light/);
  assert.match(markup, /Changed/);
});

test("saved pack metadata is compared individually while hydrated asset URLs never produce false changes", () => {
  const saved = {
    ...state().user.settings,
    iconTheme: "custom",
    customIconPackId: "pack",
    customIconPackName: "Icons",
    customIconPackNickname: "Old",
    customIconMap: {},
  };
  const applied = {
    ...saved,
    customIconPackNickname: "New",
    customIconMap: { defaultFile: "blob:session-asset" },
  };
  const changed = comparison.compareUserPreferences(applied, saved).filter((row) => row.changed);
  assert.deepEqual(
    changed.map((row) => row.label),
    ["Pack nickname"],
  );
  assert.equal(changed[0].saved, "Old");
  assert.equal(changed[0].applied, "New");
});

test("a minimized structured Snackbar announces plain text and renders its Cancel and Restore controls exactly once", async () => {
  copyStore.iconCopyTaskStore.publish({
    id: 1,
    label: "Icons",
    status: "running",
    progress,
    minimized: true,
    cancelRequested: false,
    message: "",
  });
  const markup = await render("features/IconCopyTask/IconCopySnackbar");
  assert.equal((markup.match(/>Cancel copy</g) ?? []).length, 1);
  assert.equal((markup.match(/>Restore dialog</g) ?? []).length, 1);
  const live = markup.match(/<span[^>]*role="status"[^>]*>(.*?)<\/span>/)?.[1];
  assert.equal(live, "Icons: copying icon pack.");
  assert.equal((markup.match(/role="progressbar"/g) ?? []).length, 1);
  assert.match(markup, /aria-valuenow="200"/);
  assert.match(markup, /aria-valuemax="1000"/);
});

test("the dialog's configurable close glyph uses the shared icon-only Button; deletion actions use trash", async () => {
  const Icon = (await vite.ssrLoadModule("/src/components/Icon/Icon.tsx")).default;
  const markup = await render("components/Dialog/Dialog", {
    open: true,
    title: "Copy",
    closeLabel: "Minimize icon copying",
    closeIcon: createElement(Icon, { name: "minimize" }),
    onOpenChange() {},
    children: "Body",
  });
  assert.match(markup, /aria-label="Minimize icon copying"/);
  assert.match(markup, /lucide-minus/);
  const tagSource =
    fs.readFileSync("src/features/Toolbar/TagManagerDialog.tsx", "utf8") +
    fs.readFileSync("src/features/Toolbar/TagRuleColumn.tsx", "utf8");
  assert.match(tagSource, /startIcon=\{\s*<Icon\b[^>]*name="trash"/);
  assert.doesNotMatch(tagSource, /name="x"/);
  assert.match(
    fs.readFileSync("src/features/Details/Details.tsx", "utf8"),
    /variant="danger"[\s\S]*?startIcon=\{\s*<Icon\b[^>]*name="trash"/,
  );
});

test("filter conditions use a titled group inside the Card, without a border-crossing legend", async () => {
  const markup = await render("features/WorkspaceFilters/WorkspaceFiltersDialog", {
    open: true,
    query: "",
    onOpenChange() {},
    onApply() {},
  });
  assert.match(markup, /role="group" aria-labelledby="[^"]+"/);
  assert.match(markup, /<h3[^>]*>Documentation and tagging conditions<\/h3>/);
  assert.doesNotMatch(markup, /<legend>/);
});

test("Select typography is public, normal by default, and exposed in both live playground configurators", async () => {
  const registry = (await vite.ssrLoadModule("/src/playground/components/lab-registry.ts"))
    .componentEntries;
  const source = fs.readFileSync("src/components/Select/Select.tsx", "utf8");
  assert.doesNotMatch(source, /<strong>/);
  assert.match(source, /optionTypography \?\? "normal"/);
  for (const name of ["Select", "MultiSelect"]) {
    const entry = registry.find((item) => item.name === name);
    const control = entry.controls.find((item) => item.key === "optionTypography");
    assert.deepEqual(control.choices, ["normal", "bold", "italic"]);
    assert.equal(control.initial, "normal");
  }
});
