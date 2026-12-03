import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Worker } from "node:worker_threads";
import test, { after, before } from "node:test";
import { build, createServer } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

let vite,
  Pool,
  processTask,
  docs,
  filters,
  resourceModule,
  store,
  TaskProgress,
  workerDirectory,
  scriptUrl;
const configuration = {
  layers: { Frontend: "#5e81ac" },
  contentTags: { Source: "#a3be8c" },
  layerRules: {},
  contentTagRules: {},
  scanExcludes: "",
  parseGitignore: false,
};
const options = { title: "Test processing", revision: "workspace:1", isCurrent: () => true };
const request = (kind, input) => ({ id: "task-1", revision: "workspace:1", kind, input });
function fixture(count = 20) {
  return {
    name: "root",
    type: "folder",
    path: "root",
    children: Array.from({ length: count }, (_, i) => ({
      name: `file-${i}.ts`,
      path: `root/file-${i}.ts`,
      type: "file",
      layer: "Frontend",
      contentTags: ["Source"],
      description: i % 2 ? "Description" : "",
      purpose: "Purpose",
    })),
  };
}
function fakeWorker() {
  return {
    requests: [],
    terminated: 0,
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    postMessage(value) {
      this.requests.push(value);
    },
    terminate() {
      this.terminated += 1;
    },
    send(value) {
      this.onmessage?.({ data: value });
    },
  };
}
function poolHarness(extra = {}) {
  const workers = [],
    events = [];
  const pool = new Pool({
    createWorker: () => {
      const worker = fakeWorker();
      workers.push(worker);
      return worker;
    },
    onTask: (value) => events.push(value),
    executeFallback: async (req, report) => processTask(structuredClone(req), report),
    ...extra,
  });
  return { workers, events, pool };
}
async function waitFor(check) {
  const deadline = performance.now() + 2000;
  while (!check()) {
    if (performance.now() > deadline) throw new Error("Condition did not settle");
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
}
const response = (req, value = fixture()) => ({
  id: req.id,
  revision: req.revision,
  type: "result",
  result: value,
  processingMs: 3,
});
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  const modules = await Promise.all(
    [
      "core/BackgroundTasks/worker-pool.ts",
      "workers/WorkspaceProcessing/workspace-processing.ts",
      "core/Documentation/Documentation.ts",
      "core/WorkspaceFilters/WorkspaceFilters.ts",
      "runtime/documentation-resource.ts",
      "state/application-store.ts",
      "components/TaskProgress/TaskProgress.tsx",
    ].map((name) => vite.ssrLoadModule(`/src/${name}`)),
  );
  [Pool, processTask, docs, filters, resourceModule, store, TaskProgress] = [
    modules[0].WorkspaceWorkerPool,
    modules[1].processWorkspaceTask,
    ...modules.slice(2, 6),
    modules[6].default,
  ];
  workerDirectory = fs.mkdtempSync(path.join(process.cwd(), ".worker-fixture-"));
  await build({
    logLevel: "silent",
    build: {
      outDir: workerDirectory,
      emptyOutDir: true,
      manifest: false,
      minify: false,
      lib: {
        entry: "src/workers/WorkspaceProcessing/workspace.worker.ts",
        formats: ["es"],
        fileName: "processing",
      },
    },
  });
  scriptUrl = pathToFileURL(path.join(workerDirectory, "processing.js")).href;
});
after(async () => {
  await vite.close();
  fs.rmSync(workerDirectory, { recursive: true, force: true });
});

test("two worker lanes bound active work and drain requests in queue order", async () => {
  const { pool, workers, events } = poolHarness();
  const jobs = [0, 1, 2, 3].map(() =>
    pool.run(
      "filter",
      { root: fixture(), criteria: filters.parseWorkspaceSearchQuery(""), layers: {} },
      options,
    ),
  );
  assert.equal(workers.length, 2);
  assert.equal(events.filter((e) => e.status === "running").length, 2);
  workers[0].send(response(workers[0].requests[0]));
  assert.equal(workers[0].requests.length, 2);
  workers[1].send(response(workers[1].requests[0]));
  workers[0].send(response(workers[0].requests[1]));
  workers[1].send(response(workers[1].requests[1]));
  await Promise.all(jobs);
  assert.equal(events.filter((e) => e.status === "completed").length, 4);
  assert.ok(workers.every((worker) => worker.onmessage === null && worker.onerror === null));
  pool.dispose();
});
test("queued cancellation sends no payload and active cancellation terminates computation", async () => {
  const { pool, workers, events } = poolHarness({ concurrency: 1 });
  const first = pool.run("version", { text: "{}", label: "v1.0" }, options);
  const second = pool.run("version", { text: "{}", label: "v2.0" }, options);
  const rejected = Promise.all([
    assert.rejects(first, { name: "AbortError" }),
    assert.rejects(second, { name: "AbortError" }),
  ]);
  pool.cancel(events.findLast((e) => e.status === "queued").id);
  pool.cancel(workers[0].requests[0].id);
  await rejected;
  assert.equal(workers[0].requests.length, 1);
  assert.equal(workers[0].terminated, 1);
  pool.dispose();
});
test("pre-aborted and stale queued operations never create a worker", async () => {
  const { pool, workers } = poolHarness(),
    controller = new AbortController();
  controller.abort();
  await assert.rejects(
    pool.run("version", { text: "{}", label: "v1" }, { ...options, signal: controller.signal }),
    { name: "AbortError" },
  );
  await assert.rejects(
    pool.run("version", { text: "{}", label: "v1" }, { ...options, isCurrent: () => false }),
    { name: "AbortError" },
  );
  assert.equal(workers.length, 0);
  pool.dispose();
});
test("wrong task IDs and revisions are ignored and stale results cannot resolve", async () => {
  let current = true;
  const { pool, workers, events } = poolHarness();
  const job = pool.run(
    "version",
    { text: "{}", label: "v1" },
    { ...options, isCurrent: () => current },
  );
  const req = workers[0].requests[0];
  workers[0].send({ ...response(req), id: "old" });
  workers[0].send({ ...response(req), revision: "old" });
  assert.equal(events.at(-1).status, "running");
  current = false;
  const rejected = assert.rejects(job, { name: "AbortError" });
  workers[0].send(response(req));
  await rejected;
  assert.equal(workers[0].terminated, 1);
  assert.equal(events.at(-1).status, "cancelled");
  pool.dispose();
});
test("late callbacks from a terminated worker cannot finish its replacement", async () => {
  const { pool, workers } = poolHarness({ concurrency: 1 });
  const first = pool.run("version", { text: "{}", label: "v1" }, options),
    oldCallback = workers[0].onmessage,
    oldReq = workers[0].requests[0];
  const rejected = assert.rejects(first, { name: "AbortError" });
  pool.cancel(oldReq.id);
  await rejected;
  const second = pool.run("version", { text: "{}", label: "v2" }, options);
  oldCallback({ data: response(oldReq) });
  workers[1].send(response(workers[1].requests[0], { marker: "replacement" }));
  assert.deepEqual(await second, { marker: "replacement" });
  pool.dispose();
});
test("domain errors are recoverable failures and never trigger worker fallback", async () => {
  let fallback = 0;
  const { pool, workers, events } = poolHarness({
    executeFallback: async () => {
      fallback += 1;
    },
  });
  const job = pool.run("version", { text: "{}", label: "v1" }, options),
    req = workers[0].requests[0];
  const rejected = assert.rejects(job, /Invalid version/);
  workers[0].send({
    id: req.id,
    revision: req.revision,
    type: "error",
    message: "Invalid version",
  });
  await rejected;
  assert.equal(events.at(-1).status, "error");
  assert.equal(fallback, 0);
  pool.dispose();
});
test("worker transport failure falls back once and preserves input ownership", async () => {
  let fallback = 0;
  const root = fixture(),
    original = JSON.stringify(root);
  const { pool, workers, events } = poolHarness({
    executeFallback: async (req, report) => {
      fallback += 1;
      return processTask(structuredClone(req), report);
    },
  });
  const job = pool.run(
    "import",
    { text: JSON.stringify({ treeData: root }), configuration },
    options,
  );
  workers[0].onerror();
  workers[0].onmessageerror();
  const result = await job;
  assert.equal(result.input.treeData.path, "root");
  assert.equal(fallback, 1);
  assert.equal(JSON.stringify(root), original);
  assert.equal(events.at(-1).backend, "fallback");
  assert.match(events.at(-1).message, /main thread/);
  pool.dispose();
});
test("worker absence uses the same validator and errors leave the original untouched", async () => {
  const { pool, events } = poolHarness({ createWorker: () => null });
  await assert.rejects(
    pool.run("import", { text: '{"treeData":{}}', configuration }, options),
    /Invalid workspace/,
  );
  assert.equal(events.at(-1).backend, "fallback");
  assert.equal(events.at(-1).status, "error");
  pool.dispose();
});
test("hung worker times out, terminates and leaves its lane reusable", async () => {
  const { pool, workers, events } = poolHarness({ timeoutMs: 10 });
  await assert.rejects(pool.run("version", { text: "{}", label: "v1" }, options), /timed out/);
  assert.equal(workers[0].terminated, 1);
  assert.equal(events.at(-1).status, "error");
  pool.dispose();
});
test("filter processing matches existing single/multiple/health filter semantics", () => {
  const root = fixture(40);
  for (const query of [
    "",
    "file-13",
    "undocumented",
    "untagged",
    "unassigned",
    "type:file content:Source",
    "name:file-2 ext:ts",
  ]) {
    const criteria = filters.parseWorkspaceSearchQuery(query),
      evaluation = filters.createWorkspaceFilterEvaluation(criteria, {
        workspaceLayers: configuration.layers,
      }),
      progress = [];
    const result = processTask(
      request("filter", { root, criteria, layers: configuration.layers }),
      (value) => progress.push(value),
    );
    const all = [root, ...root.children];
    assert.deepEqual(
      new Set(result.matched),
      new Set(all.filter(evaluation.matchesNode).map((node) => node.path)),
    );
    assert.deepEqual(
      new Set(result.ancestors),
      new Set(all.filter(evaluation.hasMatch).map((node) => node.path)),
    );
    assert.deepEqual(result.expansion, filters.getMatchingFolderExpansion(root, evaluation));
    assert.ok(progress.every((value) => value.completed >= 0 && value.completed <= value.total));
  }
});
test("documentation processing returns the same health and stable priority queue", () => {
  const root = fixture(200),
    result = processTask(request("documentation", { root, configuration }), () => undefined);
  assert.deepEqual(result.health, docs.getDocumentationHealth(root, configuration));
  assert.deepEqual(result.items, docs.getDocumentationWorkItems(root, configuration));
});
test("JSON processing enforces size/schema/path rules and preserves original version compatibility", () => {
  assert.throws(
    () =>
      processTask(
        request("import", {
          text: JSON.stringify({ treeData: { name: "root", path: "wrong", type: "folder" } }),
          configuration,
        }),
        () => undefined,
      ),
    /Invalid workspace/,
  );
  assert.throws(
    () =>
      processTask(
        request("import", {
          text: JSON.stringify({ treeData: fixture(), schemaVersion: 8 }),
          configuration,
        }),
        () => undefined,
      ),
    /Unsupported/,
  );
  assert.throws(
    () =>
      processTask(
        request("import", { text: " ".repeat(32 * 1024 * 1024 + 1), configuration }),
        () => undefined,
      ),
    /32 MiB/,
  );
  const old = {
    versionLabel: "v3.0",
    treeData: fixture(),
    logs: [],
    layers: configuration.layers,
    contentTags: configuration.contentTags,
    intent: "Original",
    done: "Original",
    timestamp: "12:34:56",
  };
  const result = processTask(
    request("version", { text: JSON.stringify(old), label: "v3.0" }),
    () => undefined,
  );
  assert.equal(result.versionLabel, "v3.0");
  assert.equal(result.persisted, true);
});
test("prepared matching paths cannot leak into a changed tree", async () => {
  const cache = await vite.ssrLoadModule("/src/core/WorkspaceFilters/filter-evaluation-cache.ts");
  const root = fixture(),
    criteria = filters.parseWorkspaceSearchQuery("file-1");
  const prepared = cache.prepareWorkspaceFilterEvaluation(criteria, configuration.layers, root, {
    matched: ["root/file-1.ts"],
    ancestors: ["root", "root/file-1.ts"],
  });
  assert.equal(cache.getWorkspaceFilterEvaluation(criteria, configuration.layers, root), prepared);
  const changed = fixture();
  changed.children.push({ name: "file-100.ts", path: "root/file-100.ts", type: "file" });
  const next = cache.getWorkspaceFilterEvaluation(criteria, configuration.layers, changed);
  assert.notEqual(next, prepared);
  assert.equal(next.matchesNode(changed.children.at(-1)), true);
});
test("large documentation resource is lazy, deduplicated and cached across subscribers", async () => {
  const root = fixture(25_000);
  store.applicationStore.setState((previous) => ({
    ...previous,
    tree: { ...previous.tree, treeData: root },
    workspace: { ...previous.workspace, configuration },
  }));
  const resource = resourceModule.getDocumentationResource(root, configuration);
  assert.equal(resource.getSnapshot().status, "idle");
  assert.equal(resourceModule.getDocumentationResource(root, configuration), resource);
  await new Promise((resolve, reject) => {
    const stop = resource.subscribe(() => {
      const snapshot = resource.getSnapshot();
      if (snapshot.status === "ready") {
        stop();
        resolve();
      }
      if (snapshot.status === "error") {
        stop();
        reject(new Error(snapshot.error));
      }
    });
    resource.load();
    resource.load();
  });
  assert.equal(resource.getSnapshot().result.health.total, 25_001);
  assert.equal(
    docs.getDocumentationHealth(root, configuration),
    resource.getSnapshot().result.health,
  );
});
test("shared task progress uses truthful unknown/count ARIA without fake completion", () => {
  const task = {
    id: "test",
    revision: "1",
    title: "Task",
    status: "running",
    backend: "worker",
    progress: { phase: "Reading" },
    startedAt: 0,
  };
  const unknown = renderToStaticMarkup(
    createElement(TaskProgress, { task, onCancel: () => undefined }),
  );
  assert.match(unknown, /role="progressbar"/);
  assert.doesNotMatch(unknown, /aria-valuenow/);
  assert.match(unknown, /Cancel Task/);
  const known = renderToStaticMarkup(
    createElement(TaskProgress, {
      task: { ...task, progress: { phase: "Matching", completed: 10, total: 20 } },
    }),
  );
  assert.match(known, /aria-valuenow="10"/);
  assert.match(known, /aria-valuemax="20"/);
  assert.match(known, /10 \/ 20 nodes/);
  const failed = renderToStaticMarkup(
    createElement(TaskProgress, {
      task: { ...task, status: "error", message: "Recoverable" },
      onDismiss: () => undefined,
    }),
  );
  assert.doesNotMatch(failed, /role="progressbar"/);
  assert.match(failed, /Dismiss Task/);
  assert.match(failed, /Recoverable/);
});
async function realWorkerJob(req) {
  const worker = new Worker(new URL("./helpers/node-workspace-worker.mjs", import.meta.url), {
      workerData: { scriptUrl },
    }),
    progress = [];
  try {
    return await new Promise((resolve, reject) => {
      worker.on("error", reject);
      worker.on("message", (data) => {
        if (data.type === "ready") {
          worker.postMessage(req);
          return;
        }
        assert.equal(data.id, req.id);
        assert.equal(data.revision, req.revision);
        if (data.type === "progress") progress.push(data.progress);
        if (data.type === "error") reject(new Error(data.message));
        if (data.type === "result")
          resolve({ result: data.result, progress, processingMs: data.processingMs });
      });
    });
  } finally {
    await worker.terminate();
  }
}
test("emitted web-worker bundle executes off-thread with typed progress/result parity", async () => {
  const root = fixture(10_000),
    criteria = filters.parseWorkspaceSearchQuery("file-9999"),
    req = request("filter", { root, criteria, layers: configuration.layers });
  let ticks = 0;
  const timer = setInterval(() => {
    ticks += 1;
  }, 2);
  try {
    const actual = await realWorkerJob(req),
      expected = processTask(req, () => undefined);
    assert.deepEqual(actual.result, expected);
    assert.ok(actual.processingMs >= 0);
    assert.ok(ticks > 2);
    assert.ok(actual.progress.some((value) => value.total === 10_001));
  } finally {
    clearInterval(timer);
  }
});
test("emitted worker reports malformed imports as task errors without crashing", async () => {
  await assert.rejects(
    realWorkerJob(request("import", { text: "{", configuration })),
    /JSON|property|Unexpected/,
  );
});
test("workspace replacement cancels pending documentation and never seeds its replacement cache", async () => {
  const first = fixture(25_000),
    second = fixture(25_000);
  store.applicationStore.setState((previous) => ({
    ...previous,
    tree: { ...previous.tree, treeData: first },
    workspace: { ...previous.workspace, configuration },
  }));
  const resource = resourceModule.getDocumentationResource(first, configuration);
  resource.load();
  store.applicationStore.setState((previous) => ({
    ...previous,
    tree: { ...previous.tree, treeData: second },
  }));
  await waitFor(() => resource.getSnapshot().status === "idle");
  assert.equal(resource.getSnapshot().status, "idle");
  const replacement = resourceModule.getDocumentationResource(second, configuration);
  assert.equal(replacement.getSnapshot().status, "idle");
  assert.equal(replacement.getSnapshot().result, null);
});
test("large search cancels earlier queries and clears without an invisible old filter", async () => {
  const { WorkspaceTreeRuntime } = await vite.ssrLoadModule(
    "/src/runtime/workspace-tree-runtime.ts",
  );
  const runtime = new WorkspaceTreeRuntime(() => undefined),
    root = fixture(25_000);
  store.applicationStore.setState((previous) => ({
    ...previous,
    tree: { ...previous.tree, treeData: root, expandedFolders: { root: true } },
    workspace: { ...previous.workspace, configuration },
  }));
  runtime.applySearch("file-1");
  runtime.applySearch("file-4999");
  await waitFor(
    () => store.applicationStore.getSnapshot().filters.criteria.text[0] === "file-4999",
  );
  const state = store.applicationStore.getSnapshot();
  assert.equal(state.filters.query, "file-4999");
  assert.deepEqual(state.filters.criteria.text, ["file-4999"]);
  runtime.applySearch("undocumented");
  runtime.applySearch("");
  await new Promise((resolve) => setTimeout(resolve, 20));
  const cleared = store.applicationStore.getSnapshot();
  assert.equal(cleared.filters.query, "");
  assert.deepEqual(cleared.filters.criteria.text, []);
  assert.equal(cleared.filters.criteria.undocumented, false);
});
test("import validation rejects a changed tree after asynchronous file reading", async () => {
  const first = fixture(),
    second = fixture();
  store.applicationStore.setState((previous) => ({
    ...previous,
    tree: { ...previous.tree, treeData: first },
    workspace: { ...previous.workspace, configuration },
  }));
  let release;
  const transfers = await vite.ssrLoadModule("/src/runtime/workspace-transfer-runtime.ts");
  const pending = transfers.importWorkspaceJson({
    name: "delayed.json",
    size: 100,
    text: () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  });
  store.applicationStore.setState((previous) => ({
    ...previous,
    tree: { ...previous.tree, treeData: second },
  }));
  const rejected = assert.rejects(pending, { name: "AbortError" });
  release(JSON.stringify({ treeData: first }));
  await rejected;
  assert.equal(store.applicationStore.getSnapshot().tree.treeData, second);
});
test("manual documentation cancellation remains recoverable instead of immediately restarting", async () => {
  const root = fixture(25_000),
    tasks = await vite.ssrLoadModule("/src/state/background-task-store.ts"),
    runtime = await vite.ssrLoadModule("/src/runtime/background-task-runtime.ts");
  store.applicationStore.setState((previous) => ({
    ...previous,
    tree: { ...previous.tree, treeData: root },
    workspace: { ...previous.workspace, configuration },
  }));
  const resource = resourceModule.getDocumentationResource(root, configuration);
  resource.load();
  const task = tasks.backgroundTaskStore
    .getSnapshot()
    .findLast((item) => item.title === "Documentation: root" && item.status === "running");
  assert.ok(task);
  runtime.workspaceWorkerPool.cancel(task.id);
  await waitFor(() => resource.getSnapshot().status === "error");
  assert.equal(resource.getSnapshot().status, "error");
  assert.match(resource.getSnapshot().error, /cancelled/);
  resource.load();
  assert.equal(resource.getSnapshot().status, "error");
  await new Promise((resolve, reject) => {
    const stop = resource.subscribe(() => {
      if (resource.getSnapshot().status === "ready") {
        stop();
        resolve();
      } else if (resource.getSnapshot().status === "error") {
        stop();
        reject(new Error(resource.getSnapshot().error));
      }
    });
    resource.retry();
  });
  assert.equal(resource.getSnapshot().result.health.total, 25_001);
});
test("small JSON uses the common direct validator while large JSON reports worker/fallback processing", async () => {
  const runtime = await vite.ssrLoadModule("/src/runtime/workspace-processing-runtime.ts"),
    taskModule = await vite.ssrLoadModule("/src/state/background-task-store.ts");
  const text = JSON.stringify({ treeData: fixture() }),
    before = taskModule.backgroundTaskStore.getSnapshot();
  const result = await runtime.processWorkspaceJson(
    "import",
    { text, configuration },
    Buffer.byteLength(text),
    options,
  );
  assert.equal(result.input.treeData.path, "root");
  assert.equal(taskModule.backgroundTaskStore.getSnapshot(), before);
  await runtime.processWorkspaceJson(
    "import",
    { text, configuration },
    runtime.JSON_WORKER_THRESHOLD_BYTES,
    { ...options, title: "Threshold test" },
  );
  const task = taskModule.backgroundTaskStore
    .getSnapshot()
    .find((value) => value.title === "Threshold test");
  assert.equal(task.status, "completed");
  assert.equal(task.backend, "fallback");
});
test("documentation refresh retains visible cards but cannot reuse another scope/configuration", () => {
  const result = processTask(
    request("documentation", { root: fixture(), configuration }),
    () => undefined,
  );
  const previous = { path: "root", configuration, result },
    pending = { status: "loading", result: null, error: null };
  const refreshing = resourceModule.resolveDocumentationView(
    pending,
    "root",
    configuration,
    previous,
  );
  assert.equal(refreshing.result.items, result.items);
  assert.equal(refreshing.refreshing, true);
  assert.equal(refreshing.status, "loading");
  const newScope = resourceModule.resolveDocumentationView(
    pending,
    "root/subfolder",
    configuration,
    previous,
  );
  assert.equal(newScope.result, null);
  assert.equal(newScope.refreshing, false);
  const newConfiguration = resourceModule.resolveDocumentationView(
    pending,
    "root",
    { ...configuration, layers: { Backend: "#bf616a" } },
    previous,
  );
  assert.equal(newConfiguration.result, null);
  const failed = resourceModule.resolveDocumentationView(
    { ...pending, status: "error", error: "Cancelled" },
    "root",
    configuration,
    previous,
  );
  assert.equal(failed.result.items, result.items);
  assert.equal(failed.error, "Cancelled");
});
test("manual 30k fixture is within schema limits and exercises all worker thresholds", () => {
  const text = fs.readFileSync("tests/fixtures/workers/workspace-30000.json", "utf8");
  const prepared = processTask(request("import", { text, configuration }), () => undefined);
  assert.ok(Buffer.byteLength(text) > 256 * 1024);
  assert.ok(Buffer.byteLength(text) < 32 * 1024 * 1024);
  const result = processTask(
    request("documentation", {
      root: prepared.input.treeData,
      configuration: prepared.configuration,
    }),
    () => undefined,
  );
  assert.equal(result.health.total, 30_001);
  assert.equal(result.items.length, 30_000);
  const filtered = processTask(
    request("filter", {
      root: prepared.input.treeData,
      criteria: filters.parseWorkspaceSearchQuery("name:file-29999"),
      layers: prepared.configuration.layers,
    }),
    () => undefined,
  );
  assert.deepEqual(filtered.matched, ["worker-demo/file-29999.ts"]);
});
test("refreshing queue preserves cards and tab entry with explicit unavailable/busy semantics", async () => {
  const { default: Items } = await vite.ssrLoadModule(
    "/src/features/Documentation/DocumentationQueueItems.tsx",
  );
  const items = docs.getDocumentationWorkItems(fixture(1000), configuration);
  const markup = renderToStaticMarkup(
    createElement(Items, {
      items,
      activePath: items[0].path,
      busy: true,
      onOpenItem: () => undefined,
    }),
  );
  assert.match(markup, /aria-busy="true"/);
  assert.match(markup, /aria-disabled="true"/);
  assert.match(markup, /tabindex="0"/);
  assert.ok((markup.match(/data-documentation-path=/g) ?? []).length < 30);
  assert.match(markup, /aria-current="true"/);
});
