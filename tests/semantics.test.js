import assert from "node:assert/strict";
import test, { before, after } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let vite, navigation, typeahead, overlays, focus, model;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true },
  });
  navigation = await vite.ssrLoadModule("/src/components/Tree/tree-navigation.ts");
  typeahead = await vite.ssrLoadModule("/src/components/shared/typeahead.ts");
  overlays = await vite.ssrLoadModule("/src/components/shared/overlay-stack.ts");
  focus = await vite.ssrLoadModule("/src/components/shared/focus.ts");
  model = await vite.ssrLoadModule("/src/features/WorkspaceTree/visible-tree-model.ts");
});
after(async () => {
  await vite.close();
});

const rows = [
  {
    id: "disabled",
    parentId: null,
    label: "Disabled",
    hasChildren: false,
    expanded: false,
    disabled: true,
  },
  { id: "a", parentId: null, label: "Alpha", hasChildren: true, expanded: true },
  { id: "a/file", parentId: "a", label: "Alpha file", hasChildren: false, expanded: false },
  { id: "b", parentId: null, label: "Beta", hasChildren: true, expanded: false },
];
test("tree focus skips an initially disabled item and never activates it", () => {
  assert.equal(navigation.resolveTreeFocus(rows, "disabled"), "a");
  assert.equal(navigation.getTreeNavigationAction(rows, "disabled", "Enter"), null);
  assert.equal(navigation.getTreeNavigationAction(rows, "disabled", " "), null);
});
test("tree collapse and deletion recover to the closest available ancestor", () => {
  assert.equal(
    navigation.resolveTreeFocus(
      rows.filter((row) => row.id !== "a/file"),
      "a/file",
      rows,
    ),
    "a",
  );
  assert.equal(
    navigation.resolveTreeFocus(
      rows.filter((row) => !row.id.startsWith("a")),
      "a/file",
      rows,
    ),
    "b",
  );
  assert.equal(navigation.resolveTreeFocus([], "a/file", rows), null);
});
test("tree arrows, boundaries, parent and child commands preserve disabled constraints", () => {
  assert.deepEqual(navigation.getTreeNavigationAction(rows, "a", "Home"), {
    type: "focus",
    id: "a",
  });
  assert.deepEqual(navigation.getTreeNavigationAction(rows, "a", "End"), {
    type: "focus",
    id: "b",
  });
  assert.deepEqual(navigation.getTreeNavigationAction(rows, "a", "ArrowRight"), {
    type: "focus",
    id: "a/file",
  });
  assert.deepEqual(navigation.getTreeNavigationAction(rows, "a/file", "ArrowLeft"), {
    type: "focus",
    id: "a",
  });
  assert.equal(navigation.getTreeNavigationAction(rows, "a", "ArrowUp"), null);
  assert.equal(navigation.getTreeNavigationAction(rows, "b", "ArrowDown"), null);
});
test("tree sibling expansion returns all enabled folders in one batch", () => {
  const siblings = [
    ...rows,
    {
      id: "disabled-folder",
      parentId: null,
      label: "Blocked",
      hasChildren: true,
      expanded: false,
      disabled: true,
    },
  ];
  assert.deepEqual(navigation.getTreeNavigationAction(siblings, "a", "*"), {
    type: "expand-siblings",
    ids: ["a", "b"],
  });
});
test("typeahead builds multi-letter matches, cycles repeated keys and resets after a pause", () => {
  const state = { query: "", time: 0 };
  assert.equal(typeahead.updateTypeahead(state, "b", 1000), "b");
  assert.equal(typeahead.updateTypeahead(state, "e", 1100), "be");
  assert.equal(typeahead.findTypeaheadIndex(["Alpha", "Beta", "Berry"], 1, "be"), 1);
  assert.equal(typeahead.updateTypeahead(state, "a", 2000), "a");
  assert.equal(typeahead.updateTypeahead(state, "a", 2100), "a");
  assert.equal(typeahead.findTypeaheadIndex(["Alpha", "Another", "Beta"], 0, "a"), 1);
});

function element(name) {
  return { isConnected: true, contains: (target) => target === name };
}
function layer(id, parent, name, calls, extra = {}) {
  return {
    id,
    parent,
    root: element(name),
    surface: element(name),
    onEscape: () => calls.push(`${name}:escape`),
    onOutside: () => calls.push(`${name}:outside`),
    ...extra,
  };
}
test("nested Escape dismisses the child even when child effects register before parent", () => {
  const stack = overlays.createDismissStack(),
    calls = [],
    parent = Symbol(),
    child = Symbol();
  const removeChild = stack.add(layer(child, parent, "child", calls));
  stack.add(layer(parent, null, "parent", calls));
  assert.equal(stack.escape(), true);
  assert.deepEqual(calls, ["child:escape"]);
  removeChild();
  stack.escape();
  assert.deepEqual(calls, ["child:escape", "parent:escape"]);
});
test("outside detection preserves actual ancestors but dismisses unrelated popovers", () => {
  const stack = overlays.createDismissStack(),
    calls = [],
    parent = Symbol();
  stack.add(layer(parent, null, "parent", calls));
  stack.add(layer(Symbol(), parent, "portaled-child", calls));
  stack.add(layer(Symbol(), null, "unrelated", calls));
  stack.outside("portaled-child");
  assert.deepEqual(calls, ["unrelated:outside"]);
});
test("clicking the parent dismisses only its child; clicking outside dismisses the popup chain", () => {
  const stack = overlays.createDismissStack(),
    calls = [],
    parent = Symbol();
  stack.add(layer(parent, null, "parent", calls));
  stack.add(layer(Symbol(), parent, "child", calls));
  stack.outside("parent");
  assert.deepEqual(calls, ["child:outside"]);
  calls.length = 0;
  stack.outside("outside");
  assert.deepEqual(calls, ["child:outside", "parent:outside"]);
});
test("modal containment bounds outside dismissal and disappearing layers are ignored", () => {
  const stack = overlays.createDismissStack(),
    calls = [],
    modalId = Symbol();
  stack.add(layer(Symbol(), null, "background", calls));
  const modal = layer(modalId, null, "modal", calls, { modal: true });
  stack.add(modal);
  const child = layer(Symbol(), modalId, "child", calls);
  const remove = stack.add(child);
  assert.equal(stack.topModal(), modal.surface);
  stack.outside("outside");
  assert.deepEqual(calls, ["child:outside"]);
  child.surface.isConnected = false;
  calls.length = 0;
  stack.escape();
  assert.deepEqual(calls, ["modal:escape"]);
  remove();
  assert.equal(stack.size, 2);
});

test("focus eligibility rejects hidden/inert ancestors, disabled controls and detached nodes", () => {
  const previous = globalThis.getComputedStyle;
  globalThis.getComputedStyle = (node) => node.style;
  try {
    const parent = { parentElement: null, style: { display: "none", visibility: "visible" } };
    const node = {
      isConnected: true,
      parentElement: parent,
      style: { display: "block", visibility: "visible" },
      closest: () => null,
      matches: () => false,
      getClientRects: () => [1],
    };
    assert.equal(focus.canFocus(node), false);
    parent.style.display = "block";
    assert.equal(focus.canFocus(node), true);
    node.closest = () => parent;
    assert.equal(focus.canFocus(node), false);
    node.closest = () => null;
    node.matches = () => true;
    assert.equal(focus.canFocus(node), false);
    node.matches = () => false;
    node.isConnected = false;
    assert.equal(focus.canFocus(node), false);
  } finally {
    if (previous) globalThis.getComputedStyle = previous;
    else delete globalThis.getComputedStyle;
  }
});

function inspectMarkup(markup) {
  const tags = [...markup.matchAll(/<([a-z][\w-]*)\b([^<>]*)>/gi)].map((match) => ({
    tag: match[1],
    attrs: Object.fromEntries(
      [...match[2].matchAll(/([\w-]+)="([^"]*)"/g)].map((attr) => [attr[1], attr[2]]),
    ),
  }));
  const ids = tags.filter((tag) => tag.attrs.id).map((tag) => tag.attrs.id);
  assert.equal(ids.length, new Set(ids).size, "duplicate rendered ID");
  for (const tag of tags)
    for (const name of [
      "aria-labelledby",
      "aria-describedby",
      "aria-controls",
      "aria-activedescendant",
      "for",
    ]) {
      for (const ref of (tag.attrs[name] ?? "").split(/\s+/).filter(Boolean))
        assert.ok(ids.includes(ref), `${name} references missing ${ref}`);
    }
  return tags;
}
async function component(path) {
  return (await vite.ssrLoadModule(`/src/${path}.tsx`)).default;
}
test("rendered Field control props link label, description, required and error state", async () => {
  const Field = await component("components/Field/Field"),
    Input = await component("components/Input/Input");
  const markup = renderToStaticMarkup(
    createElement(
      Field,
      { label: "Name", description: "Enter a name", error: "Name is required", required: true },
      ({ controlProps }) => createElement(Input, controlProps),
    ),
  );
  const tags = inspectMarkup(markup),
    input = tags.find((tag) => tag.tag === "input");
  assert.equal(input.attrs["aria-invalid"], "true");
  assert.ok(input.attrs["aria-labelledby"]);
  assert.equal(input.attrs["aria-describedby"].split(" ").length, 2);
  assert.match(markup, /required=""/);
});
test("FileInput exposes one visible button tab path and a selected-file announcement", async () => {
  const Field = await component("components/Field/Field"),
    FileInput = await component("components/FileInput/FileInput");
  const markup = renderToStaticMarkup(
    createElement(Field, { label: "Mapping" }, ({ controlProps }) =>
      createElement(FileInput, { ...controlProps, label: "Choose mapping" }),
    ),
  );
  const tags = inspectMarkup(markup),
    input = tags.find((tag) => tag.tag === "input"),
    button = tags.find((tag) => tag.tag === "button");
  assert.equal(input.attrs.tabindex, "-1");
  assert.equal(input.attrs["aria-hidden"], "true");
  assert.notEqual(input.attrs.id, button.attrs.id);
  assert.ok(button.attrs["aria-labelledby"]);
  assert.ok(tags.some((tag) => tag.attrs["aria-live"] === "polite"));
});
test("grouped fields use a fieldset/legend without a dangling control label", async () => {
  const Field = await component("components/Field/Field");
  const markup = renderToStaticMarkup(
    createElement(
      Field,
      { kind: "group", label: "Options" },
      createElement("button", null, "Action"),
    ),
  );
  const tags = inspectMarkup(markup);
  assert.ok(tags.some((tag) => tag.tag === "fieldset"));
  assert.ok(tags.some((tag) => tag.tag === "legend"));
  assert.ok(!tags.some((tag) => tag.attrs.for));
});
test("the component playground renders unique IDs and complete control references", async () => {
  const Page = await component("playground/components/ComponentPlaygroundPage");
  const tags = inspectMarkup(renderToStaticMarkup(createElement(Page)));
  assert.ok(tags.length > 100);
  assert.ok(!tags.some((tag) => tag.tag === "dialog"));
});
test("disabled initial tree focus is a present enabled treeitem in rendered markup", async () => {
  const Tree = await component("components/Tree/Tree");
  const markup = renderToStaticMarkup(
    createElement(Tree, {
      label: "Tree",
      items: [
        { id: "disabled", value: 1, label: "Disabled", disabled: true },
        { id: "ready", value: 2, label: "Ready" },
      ],
    }),
  );
  const tags = inspectMarkup(markup),
    tree = tags.find((tag) => tag.attrs.role === "tree");
  const active = tags.find((tag) => tag.attrs.id === tree.attrs["aria-activedescendant"]);
  assert.equal(active.attrs.role, "treeitem");
  assert.equal(active.attrs["aria-disabled"], undefined);
  assert.equal(active.attrs["aria-posinset"], "2");
});
test("Select closed-state labels reference its actual trigger and current value", async () => {
  const Field = await component("components/Field/Field"),
    Select = await component("components/Select/Select");
  for (const props of [{}, { searchable: true }, { mode: "multiple", defaultValue: ["a"] }]) {
    const markup = renderToStaticMarkup(
      createElement(Field, { label: "Layer" }, ({ controlProps }) =>
        createElement(Select, {
          ...controlProps,
          options: [{ value: "a", label: "Alpha" }],
          ...props,
        }),
      ),
    );
    const tags = inspectMarkup(markup),
      trigger = tags.find((tag) => tag.attrs["aria-expanded"] === "false");
    assert.equal(trigger.tag, "button");
    assert.equal(trigger.attrs["aria-controls"], undefined);
    assert.equal(trigger.attrs["aria-labelledby"].split(" ").length, 2);
  }
});
test("inline pane is complementary and closed overlay panes emit no dialog DOM", async () => {
  const SidePane = await component("components/SidePane/SidePane");
  const markup = renderToStaticMarkup(
    createElement(SidePane, { open: true, mode: "inline", title: "Queue" }, "Item"),
  );
  const tags = inspectMarkup(markup),
    pane = tags.find((tag) => tag.tag === "aside");
  assert.ok(pane);
  assert.equal(tags.filter((tag) => tag.tag === "aside").length, 1);
  assert.equal(pane.attrs["aria-modal"], undefined);
  assert.ok(!tags.some((tag) => tag.tag === "dialog" || tag.attrs.role === "dialog"));
  assert.equal(
    renderToStaticMarkup(
      createElement(SidePane, { open: false, mode: "overlay", title: "Queue" }, "Item"),
    ),
    "",
  );
});

test("external overlay labels remain external and do not duplicate heading IDs", async () => {
  for (const name of ["Dialog", "SidePane"]) {
    const Component = await component(`components/${name}/${name}`);
    const markup = renderToStaticMarkup(
      createElement(
        "section",
        null,
        createElement("h1", { id: "external-heading" }, "External label"),
        createElement(
          Component,
          {
            open: true,
            title: "Internal title",
            labelledBy: "external-heading",
            onOpenChange: () => undefined,
          },
          "Body",
        ),
      ),
    );
    const tags = inspectMarkup(markup);
    const surface = tags.find((tag) => tag.tag === "dialog" || tag.tag === "aside");
    assert.equal(surface.attrs["aria-labelledby"], "external-heading");
    assert.notEqual(tags.find((tag) => tag.tag === "h2").attrs.id, "external-heading");
  }
});
test("disabled and read-only enhanced inputs cannot expose an active clear action", async () => {
  const Input = await component("components/Input/Input");
  for (const state of [{ disabled: true }, { readOnly: true }]) {
    const tags = inspectMarkup(
      renderToStaticMarkup(
        createElement(Input, { ...state, allowClear: true, defaultValue: "Protected" }),
      ),
    );
    assert.ok(!tags.some((tag) => tag.tag === "button"));
  }
});
test("virtual tree position metadata describes filtered siblings, not just rendered viewport rows", () => {
  const tree = {
    name: "root",
    type: "folder",
    path: "root",
    children: Array.from({ length: 150 }, (_, index) => ({
      name: `file-${index}`,
      path: `root/file-${index}`,
      type: "file",
    })),
  };
  const visible = model.buildVisibleTreeModel(tree, {
    expandedFolders: { root: true },
    selectedPath: null,
    focusRootPath: null,
    matches: () => true,
    hasMatch: (node) => node.path !== "root/file-1",
  });
  assert.equal(visible.rows.length, 150);
  assert.equal(visible.rows[0].setSize, 1);
  assert.equal(visible.rows[2].position, 2);
  assert.equal(visible.rows[2].setSize, 149);
  assert.equal(visible.rows[2].parentPath, "root");
  assert.equal(visible.rows.at(-1).position, 149);
});
