import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { before, after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import postcss from "postcss";

let vite, frames, bind, initialTheme, theme;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  frames = await vite.ssrLoadModule("/src/animations/reveal-frames.ts");
  bind = await vite.ssrLoadModule("/src/animations/bind-motion-styles.ts");
  initialTheme = await vite.ssrLoadModule("/src/shared/theme/initialTheme.ts");
  theme = await vite.ssrLoadModule("/src/shared/theme/applyTheme.ts");
});
after(async () => {
  delete globalThis.document;
  delete globalThis.localStorage;
  await vite.close();
});
async function component(name) {
  return (await vite.ssrLoadModule(`/src/components/${name}/${name}.tsx`)).default;
}
function tags(markup) {
  return [...markup.matchAll(/<([\w-]+)\b([^<>]*)>/g)].map((match) => ({
    tag: match[1],
    ...Object.fromEntries(
      [...match[2].matchAll(/([\w-]+)="([^"]*)"/g)].map((attr) => [attr[1], attr[2]]),
    ),
  }));
}
function sources(directory) {
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? sources(path.join(directory, entry.name))
        : [path.join(directory, entry.name)],
    );
}

test("component CSS owns appearance while all CSS animation rules and JavaScript playback live in animations", () => {
  const errors = [];
  for (const file of sources("src").filter((file) => !file.startsWith("src/animations/"))) {
    if (file.endsWith(".css")) {
      const ast = postcss.parse(fs.readFileSync(file, "utf8"));
      ast.walkDecls((node) => {
        if (/^(animation|transition)(-|$)/.test(node.prop)) errors.push(`${file}: ${node.prop}`);
      });
      ast.walkAtRules((node) => {
        if (/keyframes$/.test(node.name) || /prefers-reduced-motion/.test(node.params))
          errors.push(`${file}: ${node.name} ${node.params}`);
      });
    }
    if (/\.tsx?$/.test(file) && /\.animate\s*\(/.test(fs.readFileSync(file, "utf8")))
      errors.push(`${file}: playback outside animations`);
  }
  assert.deepEqual(errors, []);
});

test("motion binding preserves structural slots and also exposes slots containing only motion", () => {
  const structure = Object.freeze({ root: "layout", part: "appearance" });
  assert.deepEqual(
    bind.bindMotionStyles("Button", structure, {
      Button_root: "feedback",
      Button_spinner: "spin",
      Other_root: "other",
    }),
    { root: "layout feedback", part: "appearance", spinner: "spin" },
  );
});

test("inline pane entry and exit reserve layout space without translating or scaling adjacent content", () => {
  for (const axis of ["width", "height"])
    for (const animation of ["default", "fade"]) {
      const options = { kind: "pane", animation, axis };
      const entry = frames.revealFrames(true, 380, options),
        exit = frames.revealFrames(false, 380, options);
      assert.equal(entry[0][axis], "0px");
      assert.equal(entry[1][axis], "380px");
      assert.deepEqual(exit, [...entry].reverse());
      assert.ok(entry.every((frame) => frame.transform === undefined && frame.scale === undefined));
    }
});

test("an initially closed inline pane does not render or derive expensive children", async () => {
  const SidePane = await component("SidePane");
  function ExpensiveChild() {
    assert.fail("A closed queue must not derive its contents");
  }
  assert.equal(
    renderToStaticMarkup(
      createElement(SidePane, { open: false, title: "Queue" }, createElement(ExpensiveChild)),
    ),
    "",
  );
  const markup = renderToStaticMarkup(
    createElement(SidePane, { open: true, title: "Queue" }, "Work items"),
  );
  assert.equal(tags(markup).filter((tag) => tag.tag === "aside").length, 1);
  assert.ok(!markup.includes("<dialog"));
});

test("disclosure expand and collapse interpolate height in reverse without translating sibling layout", () => {
  const options = { animation: "expand", kind: "disclosure" };
  const open = frames.revealFrames(true, 128, options),
    close = frames.revealFrames(false, 128, options);
  assert.equal(open[0].height, "0px");
  assert.equal(open[1].height, "128px");
  assert.deepEqual(close, [...open].reverse());
  assert.ok(open.every((frame) => frame.transform === undefined && frame.scale === undefined));
});

test("popup reveal uses independent scale and fade uses opacity, keeping all eight placement transforms intact", () => {
  const expand = frames.revealFrames(true, 128, { animation: "expand", kind: "popup" });
  const fade = frames.revealFrames(false, 128, { animation: "fade", kind: "popup" });
  assert.equal(expand[0].scale, "1 .96");
  assert.equal(expand[1].scale, "1 1");
  assert.deepEqual(fade, [{ opacity: 1 }, { opacity: 0 }]);
  assert.ok(expand.every((frame) => frame.transform === undefined && frame.height === undefined));
});

test("button defaults to press while none and scale remain typed component props rather than HTML attributes", async () => {
  const Button = await component("Button");
  for (const [animation, expected] of [
    [undefined, "press"],
    ["none", "none"],
    ["scale", "scale"],
  ]) {
    const markup = renderToStaticMarkup(createElement(Button, { animation }, "Action"));
    const button = tags(markup).find((tag) => tag.tag === "button");
    assert.equal(button["data-dv-animation"], expected);
    assert.equal(button.animation, undefined);
  }
});

test("single select keeps its value before the trailing chevron and both select modes disable trigger press", async () => {
  const Select = await component("Select");
  const single = renderToStaticMarkup(
    createElement(Select, {
      options: [{ value: "a", label: "Alpha", color: "#88c0d0" }],
      defaultValue: "a",
    }),
  );
  const buttonIndex = single.indexOf("<button"),
    valueIndex = single.indexOf("Alpha", buttonIndex),
    chevronIndex = single.indexOf("<svg", buttonIndex);
  assert.ok(valueIndex < chevronIndex);
  for (const mode of ["single", "multiple"]) {
    const markup = renderToStaticMarkup(
      createElement(Select, {
        mode,
        options: [{ value: "a", label: "Alpha" }],
        defaultValue: mode === "single" ? "a" : ["a"],
      }),
    );
    assert.equal(
      tags(markup).find((tag) => tag["aria-expanded"] === "false")["data-dv-animation"],
      "none",
    );
  }
});

test("caption labels retain accessible naming without forwarding label activation into custom select triggers", async () => {
  const Field = await component("Field"),
    Select = await component("Select");
  const markup = renderToStaticMarkup(
    createElement(Field, { label: "Layer", labelBehavior: "caption" }, ({ controlProps }) =>
      createElement(Select, { ...controlProps, options: [] }),
    ),
  );
  const elements = tags(markup),
    button = elements.find((element) => element.tag === "button");
  assert.ok(button["aria-labelledby"]);
  assert.ok(!elements.some((element) => element.for));
  for (const id of button["aria-labelledby"].split(" "))
    assert.ok(elements.some((element) => element.id === id));
});

test("native input fields retain normal focus labels and descriptive associations", async () => {
  const Field = await component("Field"),
    Input = await component("Input");
  const elements = tags(
    renderToStaticMarkup(
      createElement(Field, { label: "Name", description: "Enter a name" }, ({ controlProps }) =>
        createElement(Input, controlProps),
      ),
    ),
  );
  const label = elements.find((element) => element.tag === "label"),
    input = elements.find((element) => element.tag === "input");
  assert.equal(label.for, input.id);
  assert.equal(input["aria-labelledby"], label.id);
  assert.ok(input["aria-describedby"]);
});

test("closed disclosure content is hidden and inert, and its trigger never receives press motion", async () => {
  const Card = await component("ExpandableCard");
  const elements = tags(
    renderToStaticMarkup(createElement(Card, { title: "Rules", animation: "expand" }, "Fields")),
  );
  const button = elements.find((element) => element.tag === "button"),
    body = elements.find((element) => element.id === button["aria-controls"]);
  assert.equal(button["data-dv-animation"], "none");
  assert.equal(button["aria-expanded"], "false");
  assert.equal(body.hidden, "");
  assert.equal(body.inert, "");
  assert.equal(body["aria-hidden"], "true");
});

test("browser bootstrap reads the selected saved profile and never writes draft preferences", () => {
  const values = new Map([
    ["directoryVisualizer.activeUser", "reviewer"],
    ["userSettings_reviewer", JSON.stringify({ theme: "light" })],
  ]);
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem() {
      assert.fail("Bootstrap must not persist settings");
    },
  };
  assert.equal(initialTheme.readInitialTheme(), "light");
  values.set("userSettings_reviewer", JSON.stringify({ theme: "unexpected" }));
  assert.equal(initialTheme.readInitialTheme(), "dark");
  values.set("userSettings_reviewer", "malformed");
  assert.equal(initialTheme.readInitialTheme(), "dark");
  globalThis.localStorage = {
    getItem() {
      throw new Error("Storage blocked");
    },
  };
  assert.equal(initialTheme.readInitialTheme(), "dark");
});

test("theme updates are guarded before token mutation and restore only after paint, including rapid switches", () => {
  const pending = new Map(),
    observations = [];
  let id = 0;
  const view = {
    requestAnimationFrame(callback) {
      pending.set(++id, callback);
      return id;
    },
    cancelAnimationFrame(key) {
      pending.delete(key);
    },
  };
  const root = {
    dataset: {},
    ownerDocument: { defaultView: view },
    get offsetHeight() {
      observations.push({ ...this.dataset });
      return 100;
    },
  };
  globalThis.document = {
    documentElement: root,
    body: { dataset: {}, classList: { toggle() {} } },
  };
  theme.applyDocumentTheme("light");
  assert.deepEqual(observations, [
    { themeChanging: "true" },
    { themeChanging: "true", theme: "light" },
  ]);
  assert.equal(document.body.dataset.theme, "light");
  assert.equal(pending.size, 1);
  theme.applyDocumentTheme("dark");
  assert.equal(pending.size, 1);
  function frame() {
    const callbacks = [...pending.values()];
    pending.clear();
    callbacks.forEach((callback) => callback());
  }
  frame();
  assert.equal(root.dataset.themeChanging, "true");
  frame();
  assert.equal(root.dataset.themeChanging, undefined);
  const count = observations.length;
  theme.applyDocumentTheme("dark");
  assert.equal(observations.length, count);
});

test("documentation cache has executable identity-based WeakMap behavior, separate from its declaration contract", async () => {
  const { getDocumentationCache } = await vite.ssrLoadModule(
    "/src/core/Documentation/documentation-cache.ts",
  );
  const configuration = { layers: { UI: "#fff" }, contentTags: {} },
    node = { type: "file", path: "root/a.ts" };
  const cache = getDocumentationCache(configuration);
  assert.ok(cache.health instanceof WeakMap);
  assert.ok(cache.items instanceof WeakMap);
  cache.health.set(node, { total: 1 });
  assert.equal(getDocumentationCache(configuration).health.get(node).total, 1);
  assert.notEqual(
    getDocumentationCache({ ...configuration, layers: { ...configuration.layers } }),
    cache,
  );
});
