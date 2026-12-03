import assert from "node:assert/strict";
import fs from "node:fs";
import test, { before, after, beforeEach } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import postcss from "postcss";

let vite, store;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  store = await vite.ssrLoadModule("/src/state/application-store.ts");
});
beforeEach(() => {
  delete globalThis.location;
  store.applicationStore.setState(structuredClone(store.initialApplicationState));
});
after(async () => {
  delete globalThis.location;
  await vite.close();
});
async function component(path) {
  return (await vite.ssrLoadModule(`/src/${path}.tsx`)).default;
}
function elements(markup) {
  return [...markup.matchAll(/<([\w-]+)\b([^<>]*)>/g)].map((match) => ({
    tag: match[1],
    ...Object.fromEntries(
      [...match[2].matchAll(/([\w-]+)="([^"]*)"/g)].map((attr) => [attr[1], attr[2]]),
    ),
  }));
}
test("native control boundaries have no hover/active transforms that can cancel a border click", () => {
  const css = postcss.parse(fs.readFileSync("src/animations/component-motion.module.css", "utf8"));
  const affected = [];
  css.walkRules((rule) => {
    if (
      !/\.(Button_button|Card_card|Breadcrumb_link|MenuButton_item|Checkbox_input|ColorInput_input)[\w\s:[\]="'-]*:(active|hover)/.test(
        rule.selector,
      )
    )
      return;
    if (/>\s*svg/.test(rule.selector)) return;
    rule.walkDecls((decl) => {
      if (/^(scale|transform)$/.test(decl.prop) && decl.value !== "none")
        affected.push(`${rule.selector}: ${decl.prop}`);
    });
  });
  assert.deepEqual(affected, []);
});

test("Button retains one labelled native control and one visual surface in every size and state", async () => {
  const Button = await component("components/Button/Button");
  for (const size of ["compact", "default", "comfortable"])
    for (const state of [{}, { disabled: true }, { loading: true }]) {
      const markup = renderToStaticMarkup(
        createElement(
          Button,
          { size, ...state, startIcon: "icon", "aria-label": "Save node" },
          "Save node",
        ),
      );
      const tags = elements(markup);
      assert.equal(tags.filter((tag) => tag.tag === "button").length, 1);
      assert.equal(tags.filter((tag) => tag["data-press-surface"] === "true").length, 1);
      assert.equal(tags[0]["aria-label"], "Save node");
      if (state.disabled) assert.equal(tags[0].disabled, "");
      if (state.loading) assert.equal(tags[0]["aria-disabled"], "true");
    }
});

test("Card wraps only interactive content, leaving ordinary consumer layouts unchanged", async () => {
  const Card = await component("components/Card/Card");
  const ordinary = renderToStaticMarkup(
    createElement(Card, { as: "section" }, createElement("h3", null, "Details")),
  );
  assert.doesNotMatch(ordinary, /data-press-surface/);
  assert.match(ordinary, /<section[^>]*><h3>/);
  const interactive = renderToStaticMarkup(
    createElement(Card, { as: "button", type: "button", interactive: true }, "Open node"),
  );
  assert.match(
    interactive,
    /<button[^>]*><span[^>]*data-press-surface="true"[^>]*>Open node<\/span><\/button>/,
  );
});

test("Filters tags fill their column with their help preceding and describing the control", async () => {
  const Filters = await component("features/WorkspaceFilters/WorkspaceFiltersDialog");
  const markup = renderToStaticMarkup(
    createElement(Filters, { open: true, query: "", onOpenChange() {}, onApply() {} }),
  );
  const label = /<span\b([^>]*)>Content Tags<\/span>/.exec(markup);
  const labelId = /\bid="([^"]+)"/.exec(label?.[1] ?? "")?.[1];
  const tags = elements(markup),
    control = tags.find(
      (tag) => tag.tag === "button" && tag["aria-labelledby"]?.split(" ").includes(labelId),
    );
  assert.ok(control, "Content Tags retains a named trigger");
  const help = tags.find((tag) => tag.id === control["aria-describedby"]);
  assert.ok(help, "Help text must be associated through aria-describedby");
  assert.ok(markup.indexOf(`id="${help.id}"`) < markup.indexOf(`id="${control.id}"`));
  const fieldStart = markup.lastIndexOf("Content Tags", markup.indexOf(`id="${control.id}"`));
  assert.match(markup.slice(fieldStart, markup.indexOf(`id="${control.id}"`)), /anchor-fill/);
});

test("Snackbar has a visible section and a deep link that initializes its actual prop controls", async () => {
  const Page = await component("playground/components/ComponentPlaygroundPage");
  const markup = renderToStaticMarkup(createElement(Page));
  assert.match(markup, /href="#snackbars">Snackbar<\/a>/);
  assert.match(markup, /id="snackbars"/);
  for (const tone of ["neutral", "info", "success", "warning", "error"])
    assert.ok(markup.includes(`${tone}: Example notification`));
  assert.ok(markup.includes("/playground/components?component=Snackbar#interactive"));
  globalThis.location = { search: "?component=Snackbar" };
  const Lab = await component("playground/components/ComponentLab");
  const selected = renderToStaticMarkup(createElement(Lab));
  assert.ok(selected.includes("Your changes have been saved."));
  assert.ok(selected.includes(">duration</label>"));
  assert.match(selected, /<input[^>]*type="number"/);
  assert.ok(selected.includes("Snackbar"));
  globalThis.location = { search: "?component=unregistered" };
  assert.ok(renderToStaticMarkup(createElement(Lab)).includes("Save changes"));
});

test("the dependency lock resolves the patched source-map-js release", () => {
  const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
  const maps = Object.entries(lock.packages).filter(([key]) =>
    key.endsWith("node_modules/source-map-js"),
  );
  assert.ok(maps.length > 0);
  for (const [, dependency] of maps) {
    const [major, minor, patch] = dependency.version.split(".").map(Number);
    assert.ok(
      major > 1 || (major === 1 && (minor > 2 || (minor === 2 && patch >= 2))),
      dependency.version,
    );
    assert.ok(dependency.integrity);
    assert.match(dependency.resolved, /source-map-js/);
  }
});
