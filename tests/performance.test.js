import assert from "node:assert/strict";
import fs from "node:fs";
import test, { after, before, beforeEach } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { directory, deferred, flush } from "./helpers/integrity-fixtures.js";

let vite, tree, docs, filters, evaluations, store, details, versions, scanner;
const config = {
  layers: { Frontend: "#5e81ac" },
  contentTags: { Source: "#a3be8c" },
  layerRules: {},
  contentTagRules: {},
  scanExcludes: "",
  parseGitignore: false,
};
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });
  [tree, docs, filters, evaluations, store, details, versions, scanner] = await Promise.all(
    [
      "core/WorkspaceTree/WorkspaceTree",
      "core/Documentation/Documentation",
      "core/WorkspaceFilters/WorkspaceFilters",
      "core/WorkspaceFilters/filter-evaluation-cache",
      "state/application-store",
      "runtime/workspace-details-runtime",
      "runtime/version-runtime",
      "core/Workspace/Workspace.scanner",
    ].map((name) => vite.ssrLoadModule(`/src/${name}.ts`)),
  );
});
beforeEach(() => store.applicationStore.setState(structuredClone(store.initialApplicationState)));
after(async () => {
  await vite.close();
});
function fixture() {
  return {
    name: "root",
    path: "root",
    type: "folder",
    children: [
      {
        name: "src",
        path: "root/src",
        type: "folder",
        children: [
          {
            name: "a.ts",
            path: "root/src/a.ts",
            type: "file",
            description: "",
            purpose: "Purpose",
            layer: "Frontend",
            contentTags: ["Source"],
          },
        ],
      },
      {
        name: "other",
        path: "root/other",
        type: "folder",
        children: [
          {
            name: "b.ts",
            path: "root/other/b.ts",
            type: "file",
            description: "Description",
            purpose: "Purpose",
            layer: "Frontend",
            contentTags: ["Source"],
          },
        ],
      },
    ],
  };
}
function freeze(value) {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
function edit(root, path = "root/src/a.ts", name = "a.ts") {
  return tree.updateWorkspaceTreeNode(
    root,
    path,
    {
      name,
      layer: "Frontend",
      contentTags: ["Source"],
      description: "Updated",
      purpose: "Purpose",
    },
    new Set(["Frontend"]),
    new Set(["Source"]),
  ).tree;
}
function publish(root) {
  store.applicationStore.setState((state) => ({
    ...state,
    tree: { ...state.tree, treeData: root, selectedPath: root.path },
    workspace: { ...state.workspace, configuration: config },
  }));
}

test("an immutable root is indexed once and new roots have independent indexes", async () => {
  const index = await vite.ssrLoadModule("/src/core/WorkspaceTree/workspace-tree-index.ts");
  const root = freeze(fixture());
  assert.equal(index.getWorkspaceTreeIndex(root), index.getWorkspaceTreeIndex(root));
  assert.equal(tree.countWorkspaceTreeNodes(root), 5);
  assert.deepEqual(tree.collectWorkspaceFolderPaths(root), ["root", "root/src", "root/other"]);
  const paths = tree.collectWorkspaceFolderPaths(root);
  paths.pop();
  assert.equal(tree.collectWorkspaceFolderPaths(root).length, 3);
  const changed = edit(root, "root/src/a.ts", "renamed.ts");
  assert.notEqual(index.getWorkspaceTreeIndex(changed), index.getWorkspaceTreeIndex(root));
  assert.equal(tree.findWorkspaceTreeNode(changed, "root/src/a.ts"), null);
  assert.equal(tree.findWorkspaceTreeNode(root, "root/src/a.ts"), root.children[0].children[0]);
});

test("cold counts and Header folder options never force a per-file path index", () => {
  const root = fixture();
  for (const folder of root.children)
    Object.defineProperty(folder.children[0], "path", {
      get() {
        throw new Error("Eager file index");
      },
    });
  assert.equal(tree.countWorkspaceTreeNodes(root), 5);
  assert.deepEqual(tree.collectWorkspaceFolderPaths(root), ["root", "root/src", "root/other"]);
  publish(root);
  assert.deepEqual(
    versions.getHeaderSnapshot().folders.map((item) => item.value),
    ["root", "root/src", "root/other"],
  );
});

test("add, edit, rename and delete copy only changed branches and never mutate frozen input", () => {
  const root = freeze(fixture()),
    original = JSON.stringify(root);
  const changed = edit(root);
  assert.notEqual(changed, root);
  assert.notEqual(changed.children[0], root.children[0]);
  assert.equal(changed.children[1], root.children[1]);
  const renamed = edit(root, "root/src", "source");
  assert.equal(renamed.children[0].path, "root/source");
  assert.equal(renamed.children[0].children[0].path, "root/source/a.ts");
  assert.equal(renamed.children[1], root.children[1]);
  const added = tree.addWorkspaceTreeNode(root, {
    targetPath: "root/src",
    type: "file",
    name: "new.ts",
  }).tree;
  assert.equal(tree.countWorkspaceTreeNodes(added), 6);
  assert.equal(added.children[1], root.children[1]);
  assert.equal(added.children[0].children[0], root.children[0].children[0]);
  const deleted = tree.deleteWorkspaceTreeNode(root, "root/src/a.ts").tree;
  assert.equal(tree.countWorkspaceTreeNodes(deleted), 4);
  assert.equal(tree.countWorkspaceTreeNodes(root), 5);
  assert.equal(deleted.children[1], root.children[1]);
  assert.equal(deleted.children[0].children.length, 0);
  assert.equal(JSON.stringify(root), original);
  assert.throws(
    () => tree.addWorkspaceTreeNode(root, { targetPath: "root/src", type: "file", name: "A.ts" }),
    /already exists/,
  );
});

test("health totals reuse unchanged branches and invalidate for changed tree or colors", () => {
  const root = fixture();
  let untouchedVisits = 0;
  Object.defineProperty(root.children[1].children[0], "description", {
    get() {
      untouchedVisits++;
      return "Description";
    },
    enumerable: true,
  });
  const initial = docs.getDocumentationHealth(root, config);
  assert.equal(initial.total, 5);
  assert.equal(initial.described, 1);
  assert.equal(initial.tagged, 2);
  assert.equal(docs.getDocumentationHealth(root, config), initial);
  untouchedVisits = 0;
  const updated = docs.getDocumentationHealth(edit(root), config);
  assert.equal(updated.described, 2);
  assert.equal(updated.total, 5);
  assert.equal(untouchedVisits, 0);
  assert.equal(docs.getDocumentationHealth(root, { ...config, layers: {} }).tagged, 0);
  assert.throws(() => {
    initial.total = 0;
  }, TypeError);
});

test("cached queue output is immutable and edits produce correct fresh issues", () => {
  const root = fixture(),
    initial = docs.getDocumentationWorkItems(root, config);
  assert.equal(docs.getDocumentationWorkItems(root, config), initial);
  assert.throws(() => initial.pop(), TypeError);
  assert.throws(() => initial[0].issues.push("corruption"), TypeError);
  const changed = docs.getDocumentationWorkItems(edit(root), config);
  assert.notEqual(changed, initial);
  assert.equal(
    changed.some((item) => item.path === "root/src/a.ts"),
    false,
  );
  assert.equal(
    initial.some((item) => item.path === "root/src/a.ts"),
    true,
  );
});

test("queue selection reuses the session order while resolved active cards retain their place", () => {
  const items = docs.getDocumentationWorkItems(fixture(), config),
    paths = items.map((item) => item.path);
  const first = docs.stabilizeDocumentationWorkItems(items, paths, paths[0], items[0]);
  assert.equal(docs.stabilizeDocumentationWorkItems(items, paths, paths[1], items[1]), first);
  const resolved = docs.stabilizeDocumentationWorkItems(items.slice(1), paths, paths[0], items[0]);
  assert.equal(resolved[0].path, paths[0]);
  assert.equal(resolved[0].score, 0);
  assert.deepEqual(
    resolved.map((item) => item.path),
    paths,
  );
});

test("sparse subtree matches are reused, including negative results, without revisiting children", () => {
  const root = fixture();
  let visits = 0;
  const children = root.children;
  Object.defineProperty(root, "children", {
    get() {
      visits++;
      return children;
    },
  });
  const criteria = filters.parseWorkspaceSearchQuery("name:missing");
  const evaluation = evaluations.getWorkspaceFilterEvaluation(criteria, config.layers);
  assert.equal(evaluation.hasMatch(root), false);
  visits = 0;
  for (let index = 0; index < 100; index++) assert.equal(evaluation.hasMatch(root), false);
  assert.equal(visits, 0);
  assert.equal(evaluations.getWorkspaceFilterEvaluation(criteria, config.layers), evaluation);
  assert.notEqual(
    evaluations.getWorkspaceFilterEvaluation(criteria, { ...config.layers }),
    evaluation,
  );
  assert.notEqual(
    evaluations.getWorkspaceFilterEvaluation(
      filters.parseWorkspaceSearchQuery("name:missing"),
      config.layers,
    ),
    evaluation,
  );
});

test("Details reads published nodes without cloning and Header reuses folder options", () => {
  const root = freeze(fixture());
  publish(root);
  const runtime = new details.WorkspaceDetailsRuntime(() => {});
  assert.equal(runtime.getSnapshot().node, root);
  assert.equal(runtime.getSnapshot().node, root);
  const first = versions.getHeaderSnapshot();
  assert.equal(versions.getHeaderSnapshot().folders, first.folders);
  assert.deepEqual(
    first.folders.map((item) => item.value),
    ["root", "root/src", "root/other"],
  );
});

test("repeated selection, focus and explicit expansion do not notify subscribers", async () => {
  publish(fixture());
  const { WorkspaceTreeRuntime } = await vite.ssrLoadModule(
    "/src/runtime/workspace-tree-runtime.ts",
  );
  const runtime = new WorkspaceTreeRuntime(() => {});
  runtime.selectNode("root/src/a.ts");
  runtime.toggleFolder("root/src", true);
  let calls = 0;
  const unsubscribe = store.applicationStore.subscribe(() => {
    calls++;
  });
  runtime.selectNode("root/src/a.ts");
  runtime.setKeyboardFocus("root/src/a.ts");
  runtime.toggleFolder("root/src", true);
  assert.equal(calls, 0);
  runtime.selectNode("root/other/b.ts");
  assert.equal(calls, 1);
  unsubscribe();
});

test("closed documentation features never traverse or index the workspace", async () => {
  const root = { name: "root", type: "folder", path: "root" };
  Object.defineProperty(root, "children", {
    get() {
      throw new Error("Closed feature traversed the tree");
    },
  });
  publish(root);
  for (const name of ["DocumentationStatusDialog", "WorkspaceHealthDialog", "DocumentationQueue"]) {
    const Feature = (await vite.ssrLoadModule(`/src/features/Documentation/${name}.tsx`)).default;
    assert.equal(
      renderToStaticMarkup(createElement(Feature, { onOpenItem() {}, onFindUndocumented() {} })),
      "",
    );
  }
});

test("directory enumeration is bounded to eight and preserves sorted children and generated metadata", async () => {
  const root = directory("root"),
    gate = deferred();
  let active = 0,
    maximum = 0;
  for (let index = 0; index < 30; index++) {
    const child = root.directory(`folder-${index}`);
    child.file("z.ts");
    child.file("a.ts");
    child.onEnumerate = async () => {
      active++;
      maximum = Math.max(maximum, active);
      await gate.promise;
      active--;
    };
  }
  root.directory("project_versions").onEnumerate = () => {
    throw new Error("Version data must not be scanned");
  };
  const result = scanner.scanWorkspaceDirectory(root, { configuration: config, ignoreRules: [] });
  await flush();
  assert.equal(active, 8);
  gate.resolve();
  const scanned = await result;
  assert.equal(maximum, 8);
  assert.equal(scanned.children.length, 30);
  assert.deepEqual(
    scanned.children.map((node) => node.name),
    [...scanned.children.map((node) => node.name)].sort((a, b) => a.localeCompare(b)),
  );
  assert.equal(scanned.children[0].description, "Directory containing 2 items.");
  assert.deepEqual(
    scanned.children[0].children.map((node) => node.name),
    ["a.ts", "z.ts"],
  );
});

test("aborting a bounded scan drains its current batch and does not launch queued directories", async () => {
  const root = directory("root"),
    gate = deferred(),
    controller = new AbortController();
  let started = 0;
  for (let index = 0; index < 20; index++) {
    const child = root.directory(`folder-${index}`);
    child.file("a.ts");
    child.onEnumerate = async () => {
      started++;
      await gate.promise;
    };
  }
  const result = scanner.scanWorkspaceDirectory(root, {
    configuration: config,
    ignoreRules: [],
    signal: controller.signal,
  });
  const rejection = assert.rejects(result, { name: "AbortError" });
  await flush();
  assert.equal(started, 8);
  controller.abort();
  gate.resolve();
  await rejection;
  assert.equal(started, 8);
});

test("large queue and folder views bound mounted cards while exposing complete counts", async () => {
  const QueueItems = (
    await vite.ssrLoadModule("/src/features/Documentation/DocumentationQueueItems.tsx")
  ).default;
  const FolderContents = (await vite.ssrLoadModule("/src/features/Details/FolderContents.tsx"))
    .default;
  const items = Array.from({ length: 10000 }, (_, index) => ({
    name: `file-${index}.ts`,
    path: `root/file-${index}.ts`,
    type: "file",
    issues: ["Missing description"],
    score: 1,
  }));
  const queue = renderToStaticMarkup(
    createElement(QueueItems, { items, activePath: null, onOpenItem() {} }),
  );
  assert.ok((queue.match(/data-documentation-path=/g) ?? []).length < 30);
  assert.match(queue, /aria-setsize="10000"/);
  assert.match(queue, /aria-posinset="1"/);
  const folder = renderToStaticMarkup(
    createElement(FolderContents, {
      items,
      iconTheme: "lucide",
      customIconMap: {},
      layerOptions: [],
      onSelect() {},
    }),
  );
  assert.equal((folder.match(/<button/g) ?? []).length, 42);
  assert.match(folder, /1–40 of 10000 items/);
  assert.match(folder, /Folder contents pages/);
});

test("the manual performance fixture passes the actual import schema and exposes 1001 queue items", async () => {
  const { parseWorkspaceImport } = await vite.ssrLoadModule(
    "/src/core/Workspace/Workspace.validation.ts",
  );
  const input = parseWorkspaceImport(
    JSON.parse(fs.readFileSync("tests/fixtures/performance/workspace-1000.json", "utf8")),
  );
  assert.equal(tree.countWorkspaceTreeNodes(input.treeData), 1001);
  assert.equal(
    docs.getDocumentationWorkItems(input.treeData, {
      layers: input.layers,
      contentTags: input.contentTags,
    }).length,
    1001,
  );
});
