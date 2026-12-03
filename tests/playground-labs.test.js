import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { before, after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import ts from "typescript";

let vite, catalog, helpers, stateModule, fixtureState, commandsModule;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  catalog = await vite.ssrLoadModule("/src/playground/components/lab-registry.ts");
  helpers = await vite.ssrLoadModule("/src/playground/components/lab-helpers.ts");
  stateModule = await vite.ssrLoadModule("/src/state/application-store.ts");
  fixtureState = await vite.ssrLoadModule("/src/playground/features/feature-state.ts");
  commandsModule = await vite.ssrLoadModule("/src/playground/features/feature-commands.ts");
});
after(async () => vite.close());
async function component(name) {
  return (await vite.ssrLoadModule(`/src/${name}.tsx`)).default;
}
function noop() {}
function preview(entry, values = helpers.normalizeValues(entry.controls)) {
  return entry.build({ values, change: noop, log: noop });
}

test("every public shared component export has an interactive entry", () => {
  const expected = fs
    .readdirSync("src/components", { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "shared")
    .flatMap((entry) =>
      fs
        .readdirSync(`src/components/${entry.name}`)
        .filter((file) => file.endsWith(".tsx"))
        .map((file) => file.slice(0, -4)),
    );
  const names = catalog.componentEntries.map((entry) => entry.name);
  assert.equal(new Set(names).size, names.length);
  for (const name of expected) assert.ok(names.includes(name), `Missing public component: ${name}`);
  for (const entry of catalog.componentEntries) {
    assert.ok(entry.controls.length);
    assert.ok(preview(entry).code.includes("export default function Example()"));
  }
});

test("prop drafts reject invalid enum values and bounds while permitting incremental numeric editing", () => {
  const controls = [
    helpers.choice("placement", helpers.placements),
    helpers.numberControl("height", 300, 32, 480),
    helpers.flag("searchable"),
    helpers.textControl("label", "Name"),
  ];
  assert.deepEqual(
    helpers.normalizeValues(controls, {
      placement: "diagonal",
      height: "2",
      searchable: "true",
      label: false,
      extra: 1,
    }),
    { placement: "bottom-left", height: 300, searchable: false, label: "Name" },
  );
  assert.deepEqual(
    helpers.normalizeValues(controls, { height: "220", searchable: true, label: "Edited" }),
    { placement: "bottom-left", height: 220, searchable: true, label: "Edited" },
  );
  assert.equal(helpers.normalizeValues(controls, { height: Infinity }).height, 300);
});

test("all generated defaults, choice variants, booleans and numeric boundaries typecheck as consumer modules", () => {
  const configPath = ts.findConfigFile(process.cwd(), ts.sys.fileExists, "tsconfig.json");
  const raw = ts.readConfigFile(configPath, ts.sys.readFile);
  const config = ts.parseJsonConfigFileContent(raw.config, ts.sys, process.cwd());
  const files = new Map();
  let index = 0;
  for (const entry of catalog.componentEntries) {
    const defaults = helpers.normalizeValues(entry.controls);
    const cases = [
      defaults,
      ...entry.controls.flatMap((control) => {
        const variants =
          control.kind === "choice"
            ? control.choices
            : control.kind === "boolean"
              ? [!control.initial]
              : control.kind === "number"
                ? [control.min, control.max]
                : ['Quoted "value" <tag> & `literal`'];
        return variants.map((value) =>
          helpers.normalizeValues(entry.controls, { ...defaults, [control.key]: value }),
        );
      }),
    ];
    for (const values of cases)
      files.set(
        path.resolve(`tests/contracts/generated/${entry.name.replace(/\W/g, "")}-${index++}.tsx`),
        preview(entry, values).code,
      );
  }
  const host = ts.createCompilerHost(config.options),
    read = host.readFile,
    exists = host.fileExists;
  host.readFile = (filename) => files.get(path.resolve(filename)) ?? read(filename);
  host.fileExists = (filename) => files.has(path.resolve(filename)) || exists(filename);
  const program = ts.createProgram({ rootNames: [...files.keys()], options: config.options, host });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.deepEqual(
    diagnostics.map(
      (diagnostic) =>
        `${diagnostic.file?.fileName ?? "compiler"}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}`,
    ),
    [],
  );
  assert.ok(files.size > 300, `Only ${files.size} consumer examples checked`);
  process.stdout.write(`Consumer examples typechecked: ${files.size}\n`);
});

test("Card padding is independent from default, selected and success states", async () => {
  const Card = await component("components/Card/Card");
  for (const padding of ["none", "compact", "default"])
    for (const state of ["default", "selected", "success"]) {
      const markup = renderToStaticMarkup(createElement(Card, { padding, state }, "Content"));
      const classes = /class="([^"]+)"/.exec(markup)[1];
      assert.match(classes, new RegExp(`padding-${padding}`));
      for (const other of ["none", "compact", "default"].filter((item) => item !== padding))
        assert.doesNotMatch(classes, new RegExp(`padding-${other}`));
      assert.doesNotMatch(markup, /\bpadding="|\bstate="/);
    }
});

test("Snackbar provides all tones, persistent live-region hosts and separate keyboard actions", async () => {
  const Snackbar = await component("components/Snackbar/Snackbar");
  for (const tone of ["neutral", "info", "success", "warning", "error"]) {
    const markup = renderToStaticMarkup(
      createElement(
        Snackbar,
        {
          open: true,
          tone,
          inline: true,
          onOpenChange: noop,
          action: { label: "Undo", onClick: noop },
        },
        "Saved fixture",
      ),
    );
    assert.match(markup, new RegExp(`data-tone="${tone}"`));
    assert.match(markup, new RegExp(`role="${tone === "error" ? "alert" : "status"}"`));
    assert.equal((markup.match(/<button\b/g) ?? []).length, 2);
    assert.doesNotMatch(markup, /duration="|placement="|inline="|dismissible="|<dialog/);
  }
  const closed = renderToStaticMarkup(
    createElement(Snackbar, { open: false, onOpenChange: noop }, "Hidden"),
  );
  assert.match(closed, /role="status"/);
  assert.doesNotMatch(closed, /data-snackbar="true"|Hidden|<button/);
  const persistent = renderToStaticMarkup(
    createElement(Snackbar, { open: true, dismissible: false, onOpenChange: noop }, "Persistent"),
  );
  assert.doesNotMatch(persistent, /<button/);
});

test("Field can place supporting text after a paired control without breaking its description reference", async () => {
  const Field = await component("components/Field/Field"),
    Input = await component("components/Input/Input");
  const markup = renderToStaticMarkup(
    createElement(
      Field,
      { label: "Tags", description: "Choose one or more", descriptionPlacement: "after" },
      ({ controlProps }) => createElement(Input, controlProps),
    ),
  );
  const id = /aria-describedby="([^"]+)"/.exec(markup)[1];
  assert.ok(markup.indexOf("<input") < markup.indexOf(`id="${id}"`));
  assert.equal((markup.match(new RegExp(`id="${id}"`, "g")) ?? []).length, 1);
});

test("Select consumer configuration carries search, all eight placements and bounded height without leaking control props", () => {
  const entry = catalog.componentEntries.find((item) => item.name === "Select");
  for (const placement of helpers.placements) {
    const values = helpers.normalizeValues(entry.controls, {
      searchable: true,
      placement,
      maxDropdownHeight: 128,
    });
    const result = preview(entry, values),
      markup = renderToStaticMarkup(result.preview);
    assert.ok(result.code.includes(`placement={${JSON.stringify(placement)}}`));
    assert.ok(result.code.includes("searchable={true}"));
    assert.ok(result.code.includes("maxDropdownHeight={128}"));
    assert.doesNotMatch(markup, /\bsearchable="|\bplacement="|\bmaxDropdownHeight="/);
  }
});

test("each feature command set owns its tree, rules, versions and preferences without changing the application store", async () => {
  const original = stateModule.applicationStore.getSnapshot();
  const owned = new stateModule.ApplicationStore(fixtureState.createFeatureState("ready", "light"));
  const other = new stateModule.ApplicationStore(fixtureState.createFeatureState("ready", "dark"));
  const untouched = other.getSnapshot(),
    messages = [];
  const commands = commandsModule.createFeatureCommands(
    owned,
    (text) => messages.push(text),
    async () => true,
  );
  await commands.header.addNode({
    targetPath: "playground/src",
    name: "new.ts",
    type: "file",
    layer: "Frontend",
    contentTags: [],
    description: "",
    purpose: "",
  });
  assert.equal(owned.getSnapshot().workspace.nodeCount, 6);
  assert.equal(other.getSnapshot(), untouched);
  await commands.details.save({
    name: "renamed.ts",
    layer: "Config",
    contentTags: ["Config"],
    description: "Owned draft",
    purpose: "Owned purpose",
  });
  assert.equal(owned.getSnapshot().tree.selectedPath, "playground/src/renamed.ts");
  await commands.header.saveVersion({
    intent: "Fixture save",
    done: "Only fixture memory changed",
  });
  assert.equal(owned.getSnapshot().workspace.versionLabel, "v4.0");
  await commands.settings.switchUser("fixture_user");
  assert.equal(owned.getSnapshot().user.userId, "fixture_user");
  await commands.details.deleteSelected();
  assert.equal(owned.getSnapshot().workspace.nodeCount, 5);
  const configuration = owned.getSnapshot().workspace.configuration;
  commands.tags.save({
    ...configuration,
    layerRules: {
      ...configuration.layerRules,
      Backend: { names: ["App.tsx"], paths: [], extensions: [] },
    },
  });
  assert.equal(stateModule.applicationStore.getSnapshot(), original);
  assert.equal(other.getSnapshot(), untouched);
  assert.ok(messages.some((text) => text.includes("Applied rules")));
});

test("fixture deletion waits for confirmation and a cancelled decision leaves the tree intact", async () => {
  const owned = new stateModule.ApplicationStore(fixtureState.createFeatureState("ready", "dark"));
  let answer;
  const commands = commandsModule.createFeatureCommands(
    owned,
    noop,
    () =>
      new Promise((resolve) => {
        answer = resolve;
      }),
  );
  const before = owned.getSnapshot(),
    pending = commands.details.deleteSelected();
  assert.equal(owned.getSnapshot(), before);
  answer(false);
  await pending;
  assert.equal(owned.getSnapshot(), before);
  const deletion = commands.details.deleteSelected();
  answer(true);
  await deletion;
  assert.equal(owned.getSnapshot().workspace.nodeCount, 4);
});

test("fixture confirmation replacement and cleanup settle promises exactly once", async () => {
  const { createFeatureConfirmation } = await vite.ssrLoadModule(
    "/src/playground/features/feature-confirmation.ts",
  );
  const controller = createFeatureConfirmation();
  const replaced = controller.request(),
    active = controller.request();
  assert.equal(await replaced, false);
  controller.settle(true);
  controller.settle(false);
  assert.equal(await active, true);
  const cancelled = controller.request();
  controller.settle(false);
  assert.equal(await cancelled, false);
});

test("feature page defaults to one header preview and no application workspace, toolbar or details shell", async () => {
  const Page = await component("playground/features/FeaturePlaygroundPage");
  const original = stateModule.applicationStore.getSnapshot(),
    markup = renderToStaticMarkup(createElement(Page));
  assert.equal((markup.match(/data-feature-preview=/g) ?? []).length, 1);
  assert.match(markup, /data-feature-preview="Header"/);
  assert.doesNotMatch(
    markup,
    /id="tree-container"|id="detail-pane-container"|id="search-input"|role="tree"/,
  );
  assert.equal((markup.match(/<h1\b/g) ?? []).length, 1);
  assert.equal(stateModule.applicationStore.getSnapshot(), original);
});
