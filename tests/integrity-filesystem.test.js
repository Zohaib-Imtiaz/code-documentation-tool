import assert from "node:assert/strict";
import test, { before, after, beforeEach } from "node:test";
import { createServer } from "vite";
import {
  browserEnvironment,
  deferred,
  directory,
  flush,
  tree,
  configuration,
  snapshot,
  legacySnapshot,
  versionDirectory,
} from "./helpers/integrity-fixtures.js";

let vite, browser, sync, filesystem, scanner, persistence, validation, versions;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });
  sync = await vite.ssrLoadModule("/src/filesystem/workspace-sync.ts");
  filesystem = await vite.ssrLoadModule("/src/filesystem/browser-filesystem.ts");
  scanner = await vite.ssrLoadModule("/src/core/Workspace/Workspace.scanner.ts");
  persistence = await vite.ssrLoadModule("/src/filesystem/version-persistence.ts");
  validation = await vite.ssrLoadModule("/src/core/Workspace/Workspace.validation.ts");
  versions = await vite.ssrLoadModule("/src/core/Versions/Versions.ts");
});
beforeEach(() => {
  browser = browserEnvironment();
  globalThis.window = browser.window;
});
after(async () => {
  delete globalThis.window;
  await vite.close();
});

test("sync discards a stale scan after stop/restart and does not disturb the new session", async () => {
  const controller = sync.createWorkspaceSyncController();
  const pending = deferred();
  const entered = deferred();
  const applied = [],
    statuses = [];
  let fingerprint = "before";
  await controller.start({
    rootHandle: "old",
    fingerprint: async () => fingerprint,
    getTree: () => tree(),
    scan: async () => {
      entered.resolve();
      return pending.promise;
    },
    onChange: (value) => applied.push(value),
    onStatus: (value) => statuses.push(`old:${value}`),
  });
  fingerprint = "after";
  await browser.tick();
  await entered.promise;
  await controller.start({
    rootHandle: "new",
    fingerprint: async () => "new",
    getTree: () => tree("new"),
    scan: async () => tree("new"),
    onChange: (value) => applied.push(value),
    onStatus: (value) => statuses.push(`new:${value}`),
  });
  const before = [...statuses];
  pending.resolve(tree("old"));
  await flush();
  assert.deepEqual(applied, []);
  assert.deepEqual(statuses, before);
  assert.equal(browser.timers.size, 1);
  controller.stop();
  assert.equal(browser.timers.size, 0);
});

test("stale fingerprint failure cannot publish an error or stop a replacement session", async () => {
  const controller = sync.createWorkspaceSyncController();
  const pending = deferred();
  const errors = [];
  const old = controller.start({
    rootHandle: "old",
    fingerprint: () => pending.promise,
    getTree: () => tree(),
    scan: async () => tree(),
    onChange() {},
    onError: (value) => errors.push(value),
  });
  await controller.start({
    rootHandle: "new",
    fingerprint: async () => "new",
    getTree: () => tree(),
    scan: async () => tree(),
    onChange() {},
  });
  pending.reject(new Error("old permission failure"));
  await old;
  assert.equal(errors.length, 0);
  assert.equal(controller.isRunning(), true);
  assert.equal(browser.timers.size, 1);
  controller.stop();
});

test("failed sync keeps its error and retries the unchanged changed fingerprint", async () => {
  const controller = sync.createWorkspaceSyncController();
  let fingerprint = "before",
    attempts = 0;
  const statuses = [],
    applied = [];
  await controller.start({
    rootHandle: "root",
    fingerprint: async () => fingerprint,
    getTree: () => tree(),
    scan: async () => {
      if (++attempts === 1) throw new Error("temporary failure");
      return tree();
    },
    onChange: (value) => applied.push(value),
    onStatus: (value) => statuses.push(value),
    onError() {},
  });
  fingerprint = "after";
  await browser.tick();
  assert.equal(statuses.at(-1), "error");
  assert.equal(applied.length, 0);
  await browser.tick();
  assert.equal(attempts, 2);
  assert.equal(applied.length, 1);
  assert.equal(statuses.at(-1), "watching");
  controller.stop();
});

test("failed initial fingerprint remains retryable without a reconnect", async () => {
  const controller = sync.createWorkspaceSyncController();
  let reads = 0;
  const statuses = [];
  await controller.start({
    rootHandle: "root",
    fingerprint: async () => {
      if (++reads === 1) throw new Error("permission");
      return "ready";
    },
    getTree: () => tree(),
    scan: async () => tree(),
    onChange() {},
    onStatus: (value) => statuses.push(value),
    onError() {},
  });
  assert.equal(statuses.at(-1), "error");
  await browser.tick();
  assert.equal(statuses.at(-1), "watching");
  controller.stop();
});

test("fingerprint detects same-path file metadata edits and skips configured ignores", async () => {
  const root = directory("root");
  const file = root.file("a.ts", "a", 1);
  const ignored = root.directory("node_modules");
  ignored.onEnumerate = () => {
    throw new Error("ignored directories must not be read");
  };
  const rules = await vite.ssrLoadModule("/src/core/Workspace/Workspace.ignore.ts");
  const options = { ignoreRules: rules.buildWorkspaceIgnoreRules("node_modules/") };
  const before = await sync.fingerprintDirectoryStructure(root, options);
  file.content = "b";
  file.lastModified = 2;
  assert.notEqual(await sync.fingerprintDirectoryStructure(root, options), before);
});

test("unreadable directory rejects the entire scan instead of returning a deletion candidate", async () => {
  const root = directory("root");
  root.file("a.ts", "keep");
  root.directory("restricted").onEnumerate = () => {
    throw new DOMException("Denied", "NotAllowedError");
  };
  await assert.rejects(
    scanner.scanWorkspaceDirectory(root, { configuration, ignoreRules: [], onWarning() {} }),
    { name: "NotAllowedError" },
  );
});

test("aborted scans cannot return a completed tree", async () => {
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(
    scanner.scanWorkspaceDirectory(directory("root"), {
      configuration,
      ignoreRules: [],
      signal: abort.signal,
    }),
    { name: "AbortError" },
  );
});

test("manifest writes preserve authoritative older entries even with a partially hydrated list", async () => {
  const root = versionDirectory();
  const next = snapshot("v4.0");
  await persistence.writeVersionToDisk(root, next, [snapshot("v3.0"), next]);
  const manifest = JSON.parse(root.files.get("manifest.json").content);
  assert.deepEqual(
    manifest.allVersions.map((item) => item.versionLabel),
    ["v1.0", "v2.0", "v3.0", "v4.0"],
  );
});

test("corrupt history or manifest is rejected rather than silently dropped", async () => {
  const root = versionDirectory();
  root.files.get("v1.0.json").content = '{"treeData":null}';
  await assert.rejects(persistence.loadVersionsFromDisk(root), /Invalid version/);
  root.files.get("manifest.json").content = '{"latestVersion":"../escape","allVersions":[]}';
  await assert.rejects(persistence.loadLatestVersionFromDisk(root), /Invalid version manifest/);
});

test("original time-only version timestamps restore without rewriting existing files", async () => {
  const root = versionDirectory();
  for (const label of ["v1.0", "v2.0", "v3.0"])
    root.files.get(`${label}.json`).content = JSON.stringify(legacySnapshot(label));
  const before = [...root.files].map(([name, file]) => [name, file.content]);
  const latest = await persistence.loadLatestVersionFromDisk(root);
  assert.equal(latest.versionLabel, "v3.0");
  assert.equal(latest.timestamp, "13:08:44.123");
  assert.deepEqual(latest.logs, legacySnapshot().logs);
  const history = await persistence.loadVersionsFromDisk(root);
  assert.deepEqual(
    history.map((item) => item.versionLabel),
    ["v1.0", "v2.0", "v3.0"],
  );
  assert.deepEqual(
    [...root.files].map(([name, file]) => [name, file.content]),
    before,
  );
  assert.ok([...root.files.values()].every((file) => file.closes === 0));
});

test("original top-level metadata and absent optional rule maps normalize in memory", async () => {
  const root = versionDirectory(["v3.0"]),
    original = legacySnapshot();
  delete original.filterConfig;
  delete original.layerRules;
  delete original.contentTagRules;
  root.files.get("v3.0.json").content = JSON.stringify(original);
  const loaded = await persistence.loadLatestVersionFromDisk(root);
  assert.deepEqual(loaded.filterConfig, {
    layers: original.layers,
    contentTags: original.contentTags,
    layerRules: {},
    contentTagRules: {},
  });
  assert.equal(root.files.get("v3.0.json").content, JSON.stringify(original));
});

test("invalid original snapshot fields report the failing field and remain untouched", async () => {
  const root = versionDirectory(["v3.0"]);
  for (const [change, expected] of [
    [{ timestamp: "25:08:44.123" }, /timestamp/],
    [{ logs: [{ text: 4 }] }, /logs/],
    [
      { filterConfig: { ...legacySnapshot().filterConfig, layerRules: null } },
      /filterConfig.layerRules/,
    ],
    [{ treeData: null }, /treeData/],
    [{ schemaVersion: 99 }, /schemaVersion/],
    [{ versionLabel: "v2.0" }, /does not match/],
  ]) {
    const content = JSON.stringify({ ...legacySnapshot(), ...change });
    root.files.get("v3.0.json").content = content;
    await assert.rejects(persistence.loadLatestVersionFromDisk(root), expected);
    assert.equal(root.files.get("v3.0.json").content, content);
    assert.equal(root.files.get("v3.0.json").closes, 0);
  }
});

test("schema-versioned snapshots keep required fields and legacy times respect clock bounds", async () => {
  const root = versionDirectory(["v3.0"]),
    original = legacySnapshot();
  for (const timestamp of [
    "00:00:00.000",
    "23:59:59.999",
    "13:08",
    "13:08:44",
    snapshot().timestamp,
  ]) {
    assert.equal(versions.isVersionSnapshot({ ...original, timestamp }), true);
  }
  for (const timestamp of [
    "24:00:00.000",
    "13:60:00.000",
    "13:08:60.123",
    "13:08:44.1234",
    "not a timestamp",
    "",
  ]) {
    assert.equal(versions.isVersionSnapshot({ ...original, timestamp }), false);
  }
  const missingRules = {
    ...original,
    schemaVersion: 1,
    filterConfig: { layers: original.layers, contentTags: original.contentTags },
  };
  root.files.get("v3.0.json").content = JSON.stringify(missingRules);
  await assert.rejects(persistence.loadLatestVersionFromDisk(root), /filterConfig.layerRules/);
});

test("manifest write failure retains the old index and aborts the writable", async () => {
  const root = versionDirectory();
  const manifest = root.files.get("manifest.json");
  const previous = manifest.content;
  manifest.failWrite = new Error("disk full");
  await assert.rejects(
    persistence.writeVersionToDisk(root, snapshot("v4.0"), [snapshot("v4.0")]),
    /disk full/,
  );
  assert.equal(manifest.content, previous);
  assert.equal(manifest.closes, 0);
  assert.equal(manifest.aborts, 1);
});

test("existing version labels cannot be overwritten", async () => {
  const root = versionDirectory();
  const previous = root.files.get("v1.0.json").content;
  await assert.rejects(
    persistence.writeVersionToDisk(root, snapshot("v1.0"), [snapshot("v1.0")]),
    /already exists/,
  );
  assert.equal(root.files.get("v1.0.json").content, previous);
});

test("failed text write aborts and preserves the previous committed file", async () => {
  const root = directory("root");
  const file = root.file("settings.json", "original");
  file.failWrite = new Error("disk full");
  await assert.rejects(filesystem.writeTextFile(root, "settings.json", "replacement"), /disk full/);
  assert.equal(file.content, "original");
  assert.equal(file.aborts, 1);
  assert.equal(file.closes, 0);
});

test("cancelling during a file chunk aborts without committing partial content", async () => {
  const source = directory("source");
  source.file("large.svg", "x".repeat(2 * 1024 * 1024));
  const target = directory("target");
  const file = target.file("large.svg", "original");
  const abort = new AbortController();
  file.onWrite = () => abort.abort();
  await assert.rejects(filesystem.copyDirectory(source, target, { signal: abort.signal }), {
    name: "AbortError",
  });
  assert.equal(file.content, "original");
  assert.equal(file.aborts, 1);
  assert.equal(file.closes, 0);
});

test("filesystem adapters reject parent traversal before touching disk", async () => {
  const root = directory("root");
  await assert.rejects(filesystem.writeTextFile(root, "../outside.json", "x"), /parent/);
  await assert.rejects(filesystem.getFile(root, "/outside.json"), /relative/);
  assert.equal(root.files.size, 0);
});

test("workspace schemas reject duplicate paths, bad metadata, cycles and excessive depth", () => {
  assert.equal(validation.isDirectoryNode(tree()), true);
  const duplicate = tree();
  duplicate.children.push({ ...duplicate.children[0] });
  assert.equal(validation.isDirectoryNode(duplicate), false);
  const cycle = tree();
  cycle.children.push(cycle);
  assert.equal(validation.isDirectoryNode(cycle), false);
  const deep = tree();
  let node = deep;
  for (let i = 0; i <= validation.MAX_WORKSPACE_DEPTH; i++) {
    const child = { name: "nested", type: "folder", path: `${node.path}/nested`, children: [] };
    node.children = [child];
    node = child;
  }
  assert.equal(validation.isDirectoryNode(deep), false);
  assert.throws(
    () => validation.parseWorkspaceImport({ treeData: tree(), layers: { Layer: 7 } }),
    /colors/,
  );
  assert.throws(
    () => validation.parseWorkspaceImport({ treeData: tree(), schemaVersion: 99 }),
    /schema/,
  );
  assert.equal(versions.isVersionSnapshot({ ...snapshot(), logs: [{ text: 4 }] }), false);
});
