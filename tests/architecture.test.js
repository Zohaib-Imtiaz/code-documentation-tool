import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after, before } from "node:test";
import ts from "typescript";
import { createServer } from "vite";
import { auditArchitecture } from "../scripts/verify-architecture.mjs";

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

test("the delivered source satisfies declaration, casing and dependency boundaries", () => {
  assert.deepEqual(auditArchitecture().errors, []);
});

test("Vite actually applies React Compiler to the annotated Button", async () => {
  const result = await vite.transformRequest("/src/components/Button/Button.tsx");
  assert.match(result.code, /react[_/]compiler-runtime/);
});

test("Vite and TypeScript agree on every top-level source alias", () => {
  const config = JSON.parse(fs.readFileSync("tsconfig.json", "utf8"));
  for (const entry of fs
    .readdirSync("src", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())) {
    const alias = vite.config.resolve.alias.find((value) => value.find === entry.name);
    assert.ok(alias, `Missing Vite alias: ${entry.name}`);
    assert.equal(
      path.resolve(alias.replacement),
      path.resolve(config.compilerOptions.paths[`${entry.name}/*`][0].slice(0, -2)),
    );
  }
});

function fixture(files, run) {
  const root = fs.mkdtempSync(path.join(process.cwd(), ".architecture-fixture-"));
  try {
    const paths = Object.fromEntries(
      ["core", "runtime", "shared", "features", "state", "components"].map((name) => [
        `${name}/*`,
        [`src/${name}/*`],
      ]),
    );
    fs.mkdirSync(path.join(root, "src"));
    fs.writeFileSync(
      path.join(root, "tsconfig.json"),
      JSON.stringify({
        compilerOptions: { baseUrl: ".", paths, moduleResolution: "Bundler", module: "ESNext" },
        include: ["src/**/*"],
      }),
    );
    for (const [filename, text] of Object.entries(files)) {
      const target = path.join(root, filename);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text);
    }
    run(auditArchitecture(root));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test("a transitive React dependency cannot hide behind a shared runtime helper", () => {
  fixture(
    {
      "src/runtime/action.ts":
        'import { helper } from "shared/helper"; export const action = helper;',
      "src/shared/helper.ts": 'import { useState } from "react"; export const helper = useState;',
    },
    ({ errors }) =>
      assert.ok(
        errors.some(
          (error) =>
            error.includes("React boundary") && error.includes("shared/helper.ts -> react"),
        ),
      ),
  );
});

test("type-only feature contracts do not introduce a runtime React dependency", () => {
  fixture(
    {
      "src/runtime/action.ts":
        'import type { Props } from "features/View/View.d"; export function action(value: Props) { return value; }',
      "src/features/View/View.d.ts":
        'import type { ReactNode } from "react"; export interface Props { title: ReactNode; }',
    },
    ({ errors }) => assert.deepEqual(errors, []),
  );
});

test("catalog URL imports resolve real assets and cannot hide missing or incorrectly cased paths", () => {
  fixture(
    {
      "src/core/catalog.ts": 'import url from "core/en.json?url"; export const catalogUrl=url;',
      "src/core/en.json": '{"message":"Example"}',
    },
    ({ errors }) => assert.deepEqual(errors, []),
  );
  for (const requested of ["missing.json?url", "EN.json?url"]) {
    fixture(
      {
        "src/core/catalog.ts": `import url from "core/${requested}"; export const catalogUrl=url;`,
        "src/core/en.json": '{"message":"Example"}',
      },
      ({ errors }) =>
        assert.ok(
          errors.some((error) => error.includes("Unresolved") && error.includes(requested)),
        ),
    );
  }
});

test("component companions, declaration imports and embedded contracts are enforced", () => {
  fixture(
    {
      "src/components/Example/Example.tsx":
        "export interface Props { label: string; } export default function Example() { return null; }",
      "src/shared/contracts.d.ts": "export interface Input { value: string; }",
      "src/runtime/action.ts":
        'import { Input } from "shared/contracts.d"; export function action(value: Input) { return value; }',
    },
    ({ errors }) => {
      assert.ok(errors.some((error) => error.includes("Move contract")));
      assert.ok(errors.some((error) => error.includes(".module.css")));
      assert.ok(errors.some((error) => error.includes("Declaration import must be type-only")));
    },
  );
});

test("portable import casing is checked against actual source names", () => {
  fixture(
    {
      "src/core/Workspace/Workspace.ts": "export const name = 'workspace';",
      "src/runtime/action.ts":
        'import { name } from "core/workspace/Workspace"; export const action = name;',
    },
    ({ errors }) => {
      assert.ok(errors.some((error) => /[Cc]asing|[Uu]nresolved/.test(error)));
    },
  );
});

test("framework-neutral store notifies only after replacement and supports unsubscribe", async () => {
  const { ApplicationStore, initialApplicationState } = await vite.ssrLoadModule(
    "/src/state/application-store.ts",
  );
  const store = new ApplicationStore(structuredClone(initialApplicationState));
  let calls = 0;
  const unsubscribe = store.subscribe(() => {
    calls += 1;
  });
  const original = store.getSnapshot();
  assert.equal(
    store.setState((state) => state),
    original,
  );
  assert.equal(calls, 0);
  const next = { ...original, ui: { ...original.ui, theme: "light" } };
  assert.equal(store.setState(next), next);
  assert.equal(calls, 1);
  unsubscribe();
  store.setState(original);
  assert.equal(calls, 1);
});

test("header derives its view from the supplied snapshot without mixing global state", async () => {
  const { getHeaderSnapshot } = await vite.ssrLoadModule("/src/runtime/version-runtime.ts");
  const source = {
    tree: {
      treeData: {
        name: "test",
        path: "test",
        type: "folder",
        children: [{ name: "src", path: "test/src", type: "folder" }],
      },
      selectedPath: "test/src",
    },
    workspace: {
      configuration: { layers: { Test: "#ffffff" }, contentTags: { Source: "#123456" } },
    },
    versions: { items: [], currentIndex: -1 },
  };
  const snapshot = getHeaderSnapshot(source);
  assert.equal(snapshot.hasWorkspace, true);
  assert.equal(snapshot.selectedPath, "test/src");
  assert.deepEqual(
    snapshot.folders.map((folder) => folder.value),
    ["test", "test/src"],
  );
  assert.deepEqual(snapshot.layers, [{ value: "Test", label: "Test", color: "#ffffff" }]);
  assert.deepEqual(snapshot.contentTags, [{ value: "Source", label: "Source", color: "#123456" }]);
});

test("consumer types reject unlabeled controls, mismatched selections and mutation of Details views", () => {
  const root = process.cwd();
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile("tsconfig.tests.json", ts.sys.readFile).config,
    ts.sys,
    root,
  );
  const filename = path.join(root, "tests/contracts/invalid-consumer.tsx");
  const source = [
    'import type { ButtonProps } from "components/Button/Button";',
    'import type { SelectProps } from "components/Select/Select";',
    'import type { IconProps } from "components/Icon/Icon";',
    'import type { DetailsSnapshot } from "features/Details/Details.d";',
    "const unlabeled: ButtonProps = { iconOnly: true };",
    'const multiple: SelectProps<string> = { mode: "multiple", options: [], value: "one" };',
    'const single: SelectProps<string> = { mode: "single", options: [], value: ["one"] };',
    'const unlabeledIcon: IconProps = { name: "settings", decorative: false };',
    "declare const snapshot: DetailsSnapshot;",
    'snapshot.node!.name = "Untracked mutation";',
    'snapshot.node!.contentTags!.push("Untracked mutation");',
    "console.log(unlabeled, multiple, single, unlabeledIcon);",
  ].join("\n");
  const host = ts.createCompilerHost(config.options);
  const readFile = host.readFile;
  const fileExists = host.fileExists;
  host.readFile = (target) => (target === filename ? source : readFile(target));
  host.fileExists = (target) => target === filename || fileExists(target);
  const program = ts.createProgram([filename], config.options, host);
  const errors = ts
    .getPreEmitDiagnostics(program)
    .filter((diagnostic) => diagnostic.file?.fileName === filename);
  assert.deepEqual(
    errors.map((diagnostic) => diagnostic.code),
    [2322, 2322, 2322, 2322, 2540, 2339],
  );
});
