import assert from "node:assert/strict";
import test, { before, beforeEach, after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { browserEnvironment, deferred, directory } from "./helpers/integrity-fixtures.js";

let vite, store, filesystem, settings, icons, tasks, copyStore;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  [store, filesystem, settings, icons, tasks, copyStore] = await Promise.all(
    [
      "/src/state/application-store.ts",
      "/src/filesystem/browser-filesystem.ts",
      "/src/runtime/settings-runtime.ts",
      "/src/runtime/custom-icon-runtime.ts",
      "/src/runtime/icon-copy-task.ts",
      "/src/state/icon-copy-store.ts",
    ].map((path) => vite.ssrLoadModule(path)),
  );
});
beforeEach(async () => {
  const environment = browserEnvironment();
  Object.assign(globalThis, {
    window: environment.window,
    document: environment.document,
    localStorage: environment.localStorage,
  });
  filesystem.clearConnectedDirectories();
  tasks.iconCopyTask.dismiss();
  store.applicationStore.setState(structuredClone(store.initialApplicationState));
  await settings.initializeSettings();
});
after(async () => {
  filesystem.clearConnectedDirectories();
  tasks.iconCopyTask.dismiss();
  delete globalThis.window;
  delete globalThis.document;
  delete globalThis.localStorage;
  await vite.close();
});
const state = () => store.applicationStore.getSnapshot();
const input = () => ({
  nickname: "New Icons",
  mappingFile: new File(['{"folderClosed":"D","folderOpen":"D","defaultFile":"F"}'], "theme.json"),
  assetDirectory: null,
});
function bind() {
  const disk = directory("project_versions");
  filesystem.setConnectedVersionsDirectory(disk);
  return disk;
}
async function render(path, props = {}) {
  const Component = (await vite.ssrLoadModule(`/src/${path}.tsx`)).default,
    previous = globalThis.document;
  delete globalThis.document;
  try {
    return renderToStaticMarkup(createElement(Component, props));
  } finally {
    globalThis.document = previous;
  }
}
function fixture(copy, activate = async () => {}) {
  const view = new copyStore.IconCopyStore();
  let revision = 1,
    owner = { userId: "alice", iconTheme: "lucide", packId: "" },
    listener,
    unsubscribed = 0;
  const controller = new tasks.IconCopyTaskController(
    {
      copy,
      activate,
      getRevision: () => revision,
      getOwner: () => owner,
      closeDialog() {},
      openDialog() {},
      subscribeContext(next) {
        listener = next;
        return () => {
          listener = undefined;
          unsubscribed++;
        };
      },
    },
    view,
  );
  return {
    controller,
    view,
    owner(next) {
      owner = next;
    },
    revision(next) {
      revision = next;
      listener?.();
    },
    unsubscribed: () => unsubscribed,
  };
}

test("successful real copying publishes a ready pack and never applies or saves user preferences", async () => {
  const disk = bind(),
    original = state().user.settings;
  await tasks.iconCopyTask.start(input());
  const ready = copyStore.iconCopyTaskStore.getSnapshot(),
    packs = await icons.listCustomIconPacks();
  assert.equal(ready.status, "ready");
  assert.equal(ready.packId, packs[0].id);
  assert.equal(packs[0].status, "ready");
  assert.equal(state().user.settings, original);
  assert.equal(disk.files.has("user_user_default_settings.json"), false);
  assert.equal(state().ui.feedback, null);
});

test("Later dismisses readiness but retains the saved pack and unchanged current theme", async () => {
  bind();
  await tasks.iconCopyTask.start(input());
  const id = copyStore.iconCopyTaskStore.getSnapshot().packId;
  tasks.iconCopyTask.dismiss();
  assert.equal(copyStore.iconCopyTaskStore.getSnapshot(), null);
  assert.equal(state().user.settings.iconTheme, "lucide");
  assert.equal((await icons.listCustomIconPacks())[0].id, id);
  await tasks.iconCopyTask.start(input());
  assert.equal((await icons.listCustomIconPacks()).length, 2);
});

test("explicit activation applies a ready pack and preserves a theme changed after copying; saving remains explicit", async () => {
  const disk = bind();
  await tasks.iconCopyTask.start(input());
  const id = copyStore.iconCopyTaskStore.getSnapshot().packId;
  await settings.toggleTheme();
  assert.equal(state().user.settings.iconTheme, "lucide");
  await tasks.iconCopyTask.activate();
  assert.equal(state().user.settings.theme, "light");
  assert.equal(state().user.settings.iconTheme, "custom");
  assert.equal(state().user.settings.customIconPackId, id);
  assert.equal(copyStore.iconCopyTaskStore.getSnapshot(), null);
  assert.equal(state().ui.preferences.dirty, true);
  assert.equal(disk.files.has("user_user_default_settings.json"), false);
});

test("copying forces automatic activation off even when a lower-level consumer requests it", async () => {
  let command,
    activated = 0;
  const f = fixture(
    async (value) => {
      command = value;
      return "ready-pack";
    },
    async () => {
      activated++;
    },
  );
  await f.controller.start({ ...input(), shouldActivate: () => true });
  assert.equal(command.shouldActivate(), false);
  assert.equal(activated, 0);
  assert.equal(f.view.getSnapshot().status, "ready");
  f.controller.dismiss();
  assert.equal(f.unsubscribed(), 1);
});

test("activation deduplicates rapid confirmation and cannot be dismissed during its commit", async () => {
  const entered = deferred(),
    release = deferred();
  let count = 0;
  const f = fixture(
    async () => "ready-pack",
    async (id) => {
      assert.equal(id, "ready-pack");
      count++;
      entered.resolve();
      await release.promise;
    },
  );
  await f.controller.start(input());
  const operation = f.controller.activate();
  await entered.promise;
  assert.equal(f.controller.activate(), operation);
  f.controller.dismiss();
  assert.equal(f.view.getSnapshot().status, "activating");
  release.resolve();
  await operation;
  assert.equal(count, 1);
  assert.equal(f.view.getSnapshot(), null);
  assert.equal(f.unsubscribed(), 1);
});

test("activation failure retains the ready pack and retries activation without transferring assets again", async () => {
  let copies = 0,
    activations = 0;
  const f = fixture(
    async () => {
      copies++;
      return "ready-pack";
    },
    async () => {
      if (++activations === 1) throw new Error("permission denied");
    },
  );
  await f.controller.start(input());
  await f.controller.activate();
  assert.equal(f.view.getSnapshot().status, "activation-error");
  assert.equal(f.view.getSnapshot().packId, "ready-pack");
  assert.match(f.view.getSnapshot().message, /permission denied/);
  await f.controller.activate();
  assert.equal(copies, 1);
  assert.equal(activations, 2);
  assert.equal(f.view.getSnapshot(), null);
});

test("workspace replacement invalidates a readiness decision before activation while leaving the old ready pack intact", async () => {
  const disk = bind();
  await tasks.iconCopyTask.start(input());
  const id = copyStore.iconCopyTaskStore.getSnapshot().packId;
  const replacement = directory("replacement");
  filesystem.setConnectedVersionsDirectory(replacement);
  await tasks.iconCopyTask.activate();
  assert.equal(copyStore.iconCopyTaskStore.getSnapshot(), null);
  assert.equal(state().user.settings.iconTheme, "lucide");
  assert.equal(replacement.directories.size, 0);
  assert.equal(
    JSON.parse(
      disk.directories.get("custom_icon_packs").directories.get(id).files.get("pack-manifest.json")
        .content,
    ).status,
    "ready",
  );
});

test("activation superseded by a user change cannot show an error prompt to the replacement user", async () => {
  const entered = deferred(),
    release = deferred();
  const f = fixture(
    async () => "ready-pack",
    async () => {
      entered.resolve();
      await release.promise;
      throw new DOMException("Superseded", "AbortError");
    },
  );
  await f.controller.start(input());
  const operation = f.controller.activate();
  await entered.promise;
  f.owner({ userId: "bob", iconTheme: "outline", packId: "" });
  release.resolve();
  await operation;
  assert.equal(f.view.getSnapshot(), null);
  assert.equal(f.unsubscribed(), 1);
});

test("workspace binding notifications remove a stale readiness prompt and release its observer", async () => {
  let activated = 0;
  const f = fixture(
    async () => "ready-pack",
    async () => {
      activated++;
    },
  );
  await f.controller.start(input());
  assert.equal(f.view.getSnapshot().status, "ready");
  f.revision(2);
  assert.equal(f.view.getSnapshot(), null);
  assert.equal(f.unsubscribed(), 1);
  await f.controller.activate();
  assert.equal(activated, 0);
});

test("copy readiness and activation errors render an accessible explicit choice with no extra Snackbar", async () => {
  bind();
  await tasks.iconCopyTask.start(input());
  let markup = await render("features/IconCopyTask/IconCopyReadyDialog");
  assert.match(markup, /role="alertdialog"/);
  assert.match(markup, /Icon pack copied/);
  assert.match(markup, /available now/);
  assert.match(markup, />Later</);
  assert.match(markup, />Activate pack</);
  assert.doesNotMatch(
    await render("features/IconCopyTask/IconCopySnackbar"),
    /data-snackbar="true"/,
  );
  const ready = copyStore.iconCopyTaskStore.getSnapshot();
  copyStore.iconCopyTaskStore.publish({
    ...ready,
    status: "activation-error",
    message: "disk read failed",
  });
  markup = await render("features/IconCopyTask/IconCopyReadyDialog");
  assert.match(markup, /disk read failed/);
  assert.match(markup, /Retry activation/);
});

test("progress truncation preserves full path semantics while the copy Snackbar requests stable shared width", async () => {
  const path = "icons/very/long/nested/directory/" + "filename".repeat(30) + ".svg";
  copyStore.iconCopyTaskStore.publish({
    id: 1,
    label: "Icons",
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
        currentPath: path,
      },
    },
    minimized: true,
    cancelRequested: false,
    message: "",
  });
  const markup = await render("features/IconCopyTask/IconCopySnackbar");
  assert.match(markup, /data-width="wide"/);
  assert.match(markup, /data-label-overflow="ellipsis"/);
  assert.ok(markup.includes(path));
  assert.match(markup, /aria-valuenow="10"/);
  assert.match(markup, /aria-valuemax="20"/);
  copyStore.iconCopyTaskStore.publish(null);
});

test("both Filters help cards share their surface and heading contract without a legend", async () => {
  const markup = await render("features/WorkspaceFilters/WorkspaceFiltersDialog", {
    open: true,
    query: "",
    onOpenChange() {},
    onApply() {},
  });
  const conditions = markup.match(/<section([^>]*)><h3[^>]*>Documentation and tagging conditions/),
    syntax = markup.match(/<section([^>]*)><h3[^>]*>Direct syntax remains available/);
  assert.ok(conditions);
  assert.ok(syntax);
  assert.equal(conditions[1].match(/class="([^"]+)"/)[1], syntax[1].match(/class="([^"]+)"/)[1]);
  assert.doesNotMatch(markup, /<legend/);
});

test("version comparison sections use shared independent disclosures with counts, semantic accents and valid controlled targets", async () => {
  const comparison = {
    added: ["root/new.ts"],
    removed: [],
    moved: [],
    documentation: [],
    layers: [],
    contentTags: [],
    nodeTypes: [],
  };
  const markup = await render("features/Header/VersionComparisonSections", { comparison });
  assert.equal((markup.match(/data-expandable-card="true"/g) ?? []).length, 7);
  assert.equal((markup.match(/aria-expanded="true"/g) ?? []).length, 1);
  assert.equal((markup.match(/aria-expanded="false"/g) ?? []).length, 6);
  assert.match(markup, /root\/new.ts/);
  assert.match(markup, /--card-accent-color:var\(--dv-comparison-added\)/);
  for (const [, id] of markup.matchAll(/aria-controls="([^"]+)"/g))
    assert.ok(markup.includes(`id="${id}"`));
});

test("shared accent props retain consumer inline styles and image Preview uses its dedicated frame variant", async () => {
  const markup = await render("components/Card/Card", {
    accentColor: "var(--dv-warning)",
    style: { minWidth: 0 },
    children: "Card",
  });
  assert.match(markup, /min-width:0/);
  assert.match(markup, /--card-accent-color:var\(--dv-warning\)/);
  assert.doesNotMatch(markup, /accentColor=/);
  const image = await render("components/Preview/Preview", {
    variant: "image",
    title: "PNG",
    children: createElement("img", { src: "sample.png", alt: "Sample PNG" }),
  });
  assert.match(image, /aria-label="PNG"/);
  assert.match(image, /_image_/);
  assert.match(image, /alt="Sample PNG"/);
});
