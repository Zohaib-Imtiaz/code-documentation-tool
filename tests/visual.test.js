import assert from "node:assert/strict";
import fs from "node:fs";
import test, { before, after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let vite, contrast, presets;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });
  contrast = await vite.ssrLoadModule("/src/shared/colors/contrast.ts");
  presets = await vite.ssrLoadModule("/src/core/IconTheme/IconTheme.ts");
});
after(async () => {
  await vite.close();
});
async function component(path) {
  return (await vite.ssrLoadModule(`/src/${path}.tsx`)).default;
}
function attributes(markup) {
  return [...markup.matchAll(/<([a-z][\w-]*)\b([^<>]*)>/gi)].map((match) => ({
    tag: match[1],
    ...Object.fromEntries(
      [...match[2].matchAll(/([\w-]+)="([^"]*)"/g)].map((attr) => [attr[1], attr[2]]),
    ),
  }));
}
function checkReferences(markup) {
  const tags = attributes(markup),
    ids = tags.map((tag) => tag.id).filter(Boolean);
  assert.equal(ids.length, new Set(ids).size);
  for (const tag of tags)
    for (const name of ["aria-labelledby", "aria-describedby", "aria-controls"]) {
      for (const reference of (tag[name] ?? "").split(/\s+/).filter(Boolean))
        assert.ok(ids.includes(reference), `${name} is missing ${reference}`);
    }
  return tags;
}
function variables(mode) {
  const declarations = Object.fromEntries(
    [
      ...[
        fs.readFileSync("src/styles/global-variables.css", "utf8"),
        fs.readFileSync(`src/styles/themes/${mode}-theme-variables.css`, "utf8"),
      ]
        .join("\n")
        .matchAll(/(--[\w-]+):\s*([^;]+);/g),
    ].map((match) => [match[1], match[2].trim()]),
  );
  return (name) => {
    let value = declarations[name];
    for (let depth = 0; value?.startsWith("var(") && depth < 10; depth += 1)
      value = declarations[value.slice(4, -1)];
    assert.ok(value, `Missing ${name}`);
    return value;
  };
}

test("named icons render bundled SVGs with decorative and meaningful accessibility contracts", async () => {
  const Icon = await component("components/Icon/Icon");
  const decorative = renderToStaticMarkup(createElement(Icon, { name: "settings" }));
  assert.match(decorative, /^<svg/);
  assert.match(decorative, /aria-hidden="true"/);
  assert.doesNotMatch(decorative, /aria-label=/);
  const meaningful = attributes(
    renderToStaticMarkup(
      createElement(Icon, { name: "settings", decorative: false, label: "Settings illustration" }),
    ),
  )[0];
  assert.equal(meaningful.role, "img");
  assert.equal(meaningful["aria-label"], "Settings illustration");
  assert.equal(meaningful.focusable, "false");
});

test("Material and Lucide presets render real SVGs, including aliases from saved profiles", async () => {
  const WorkspaceIcon = await component("components/Icon/WorkspaceIcon");
  for (const theme of [
    "lucide",
    "outline",
    "compact",
    "material",
    "emoji",
    "unicode",
    "brackets",
  ]) {
    for (const node of [
      { name: "src", type: "folder" },
      { name: "index.ts", type: "file" },
      { name: "README.md", type: "file" },
    ]) {
      const markup = renderToStaticMarkup(
        createElement(WorkspaceIcon, { theme, node, expanded: true }),
      );
      assert.match(markup, /^<svg/);
      assert.match(markup, /<path/);
      assert.doesNotMatch(markup, /mdi-|<i\b|<img\b/);
    }
  }
  const node = { name: "main.ts", type: "file" };
  assert.deepEqual(
    presets.resolveWorkspacePresetIcon("emoji", node, false),
    presets.resolveWorkspacePresetIcon("lucide", node, false),
  );
  assert.deepEqual(
    presets.resolveWorkspacePresetIcon("unicode", node, false),
    presets.resolveWorkspacePresetIcon("outline", node, false),
  );
});

test("unhydrated disk icons use a preset while hydrated Blob icons retain the custom mapping", () => {
  const node = { name: "main.ts", type: "file" };
  assert.equal(
    presets.resolveWorkspaceIcon("custom", node, false, { defaultFile: "./icons/file.svg" }).kind,
    "named",
  );
  assert.deepEqual(
    presets.resolveWorkspaceIcon("custom", node, false, { defaultFile: "blob:asset" }),
    { kind: "image", value: "blob:asset" },
  );
});

test("shared tree rows preserve selection, expansion, position and accessible names independent of metadata", async () => {
  const TreeItem = await component("components/TreeItem/TreeItem"),
    Badge = await component("components/Badge/Badge");
  const markup = renderToStaticMarkup(
    createElement(
      TreeItem,
      {
        id: "tree-row",
        label: "src",
        level: 2,
        position: 3,
        setSize: 5,
        expanded: true,
        selected: true,
        onSelect() {},
        metadata: createElement(Badge, null, "Frontend"),
      },
      "src",
    ),
  );
  const row = attributes(markup)[0];
  assert.equal(row.role, "treeitem");
  assert.equal(row["aria-label"], "src");
  assert.equal(row["aria-selected"], "true");
  assert.equal(row["aria-expanded"], "true");
  assert.equal(row["aria-posinset"], "3");
  assert.equal(row["aria-setsize"], "5");
  assert.equal(row.tabindex, "-1");
  assert.match(markup, /Frontend/);
});

test("stacked disclosure cards keep valid collapsed references and separate sibling actions", async () => {
  const ExpandableCard = await component("components/ExpandableCard/ExpandableCard"),
    Button = await component("components/Button/Button");
  for (const expanded of [false, true]) {
    const markup = renderToStaticMarkup(
      createElement(
        ExpandableCard,
        {
          title: "Version v3",
          expanded,
          layout: "stacked",
          state: "selected",
          bodyTone: "subtle",
          actions: createElement(Button, null, "Sibling action"),
        },
        "Activity",
      ),
    );
    const tags = checkReferences(markup),
      buttons = tags.filter((tag) => tag.tag === "button");
    assert.equal(buttons.length, 2);
    assert.equal(buttons[0]["aria-expanded"], String(expanded));
    assert.equal(buttons[0]["aria-pressed"], "true");
    assert.doesNotMatch(markup, /<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/);
    const bodyTag = new RegExp(`<div[^>]*id="${buttons[0]["aria-controls"]}"[^>]*>`).exec(
      markup,
    )?.[0];
    assert.equal(bodyTag.includes('hidden=""'), !expanded);
  }
});

test("the open documentation queue has a real heading reference and shared footer controls", async () => {
  const { applicationStore, initialApplicationState } = await vite.ssrLoadModule(
    "/src/state/application-store.ts",
  );
  const Queue = await component("features/Documentation/DocumentationQueue");
  const initial = structuredClone(initialApplicationState);
  initial.documentation.queue.open = true;
  applicationStore.setState(initial);
  const tags = checkReferences(renderToStaticMarkup(createElement(Queue, { onOpenItem() {} })));
  const pane = tags.find((tag) => tag.tag === "aside");
  assert.ok(pane);
  assert.equal(pane["aria-modal"], undefined);
  assert.ok(tags.some((tag) => tag.tag === "footer"));
  assert.ok(!tags.some((tag) => tag.tag === "dialog"));
});

test("disclosure density sizes the trigger without introducing card insets", async () => {
  const ExpandableCard = await component("components/ExpandableCard/ExpandableCard");
  for (const density of ["default", "compact"]) {
    const markup = renderToStaticMarkup(
      createElement(
        ExpandableCard,
        { title: "Compact rule", density, defaultExpanded: true },
        "Rule fields",
      ),
    );
    const tags = checkReferences(markup),
      button = tags.find((tag) => tag.tag === "button");
    assert.equal(tags[0].density, undefined);
    assert.equal(button["aria-expanded"], "true");
    assert.equal(/compact/.test(button.class), density === "compact");
    assert.match(tags[0].class, /padding-none/);
    assert.doesNotMatch(tags[0].class, /padding-default|padding-compact/);
    assert.ok(tags.some((tag) => tag.id === button["aria-controls"]));
  }
});

test("Dropdown exposes nested-content sizing and overflow without leaking style props to HTML", async () => {
  const Dropdown = await component("components/Dropdown/Dropdown"),
    Button = await component("components/Button/Button");
  const markup = renderToStaticMarkup(
    createElement(
      Dropdown,
      {
        defaultOpen: true,
        size: "wide",
        padding: "comfortable",
        overflow: "visible",
        trigger: () => createElement(Button, null, "Preset"),
      },
      "Nested select content",
    ),
  );
  const surface = attributes(markup).find((tag) => tag["data-popover-surface"]);
  assert.ok(surface);
  assert.equal(surface.size, undefined);
  assert.equal(surface.padding, undefined);
  assert.equal(surface.overflow, undefined);
  assert.match(surface.class, /wide/);
  assert.match(surface.class, /comfortable/);
  assert.match(surface.class, /visibleOverflow/);
});

test("theme text, comparison, activity and solid-button tokens satisfy 4.5:1 contrast", () => {
  for (const mode of ["dark", "light"]) {
    const color = variables(mode);
    const pairs = [
      ["--dv-text", "--dv-surface"],
      ["--dv-muted", "--dv-surface"],
      ["--dv-primary-text", "--dv-surface"],
      ["--dv-button-on-solid", "--dv-button-primary-bg"],
      ["--dv-button-on-solid", "--dv-button-danger-bg"],
      ["--dv-button-on-solid", "--dv-button-success-bg"],
      ["--dv-button-warning-text", "--dv-button-warning-bg"],
      ...["added", "removed", "moved", "documentation", "layer", "tags", "type"].map((tone) => [
        `--dv-comparison-${tone}`,
        "--dv-surface-subtle",
      ]),
      ...["text", "accent", "user", "separator", "muted"].map((tone) => [
        `--dv-activity-log-${tone}`,
        "--dv-activity-log-bg",
      ]),
    ];
    for (const [foreground, background] of pairs)
      assert.ok(
        contrast.contrastRatio(color(foreground), color(background)) >= 4.5,
        `${mode}: ${foreground} on ${background} = ${contrast.contrastRatio(color(foreground), color(background)).toFixed(2)}`,
      );
  }
});

test("custom badges choose readable text across pale, dark and user-assigned colors", async () => {
  const Badge = await component("components/Badge/Badge");
  for (const color of [
    "#fff",
    "#000",
    "#5e81ac",
    "#22c55e",
    "#f59e0b",
    "#ef4444",
    "#a855f7",
    "#64748b",
  ]) {
    const text = contrast.badgeTextColor(color);
    assert.ok(contrast.contrastRatio(color, text) >= 4.5);
    const markup = renderToStaticMarkup(createElement(Badge, { color }, "Custom"));
    assert.match(markup, new RegExp(`--dv-badge-text:${text}`));
  }
});
