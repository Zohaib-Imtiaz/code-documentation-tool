import assert from "node:assert/strict";
import test, { before, after, beforeEach } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let vite, store;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  store = await vite.ssrLoadModule("/src/state/application-store.ts");
});
beforeEach(() => store.applicationStore.setState(structuredClone(store.initialApplicationState)));
after(async () => {
  await vite.close();
});
async function component(path) {
  return (await vite.ssrLoadModule(`/src/${path}.tsx`)).default;
}
function tags(markup) {
  return [...markup.matchAll(/<([\w-]+)\b([^<>]*)>/g)].map((match) => ({
    tag: match[1],
    ...Object.fromEntries(
      [...match[2].matchAll(/([\w-]+)="([^"]*)"/g)].map((attr) => [attr[1], attr[2]]),
    ),
  }));
}
const commands = {
  applySearch() {},
  changeIconTheme() {},
  openCustomIconManager() {},
  openTagManager() {},
  setAllFoldersExpanded() {},
  openDocumentationQueue() {},
};

test("menus and panel dropdowns share a labelled trigger with no press/loading state or leaked control props", async () => {
  const Trigger = await component("components/Dropdown/DropdownTrigger"),
    MenuButton = await component("components/MenuButton/MenuButton");
  for (const variant of ["default", "success"]) {
    const menuMarkup = renderToStaticMarkup(
      createElement(MenuButton, { label: "Actions", variant, items: [] }),
    );
    const panelMarkup = renderToStaticMarkup(
      createElement(
        Trigger,
        { open: true, controls: "settings-panel", popupRole: "dialog", variant },
        "Settings",
      ),
    );
    const menu = tags(menuMarkup).find((tag) => tag.tag === "button"),
      panel = tags(panelMarkup)[0];
    assert.equal(menu["data-dv-animation"], "none");
    assert.equal(panel["data-dv-animation"], "none");
    assert.equal(menu["aria-haspopup"], "menu");
    assert.equal(panel["aria-haspopup"], "dialog");
    assert.equal(panel["aria-controls"], "settings-panel");
    assert.equal(panel["aria-expanded"], "true");
    assert.equal(panel["data-state"], "idle");
    assert.equal(panel.open, undefined);
    assert.equal(panel.controls, undefined);
    assert.match(panel.class, new RegExp(variant));
    assert.match(panelMarkup, /<svg/);
  }
});

test("restoring custom icons keeps the toolbar trigger unchanged while failed and missing assets remain visible", async () => {
  const Toolbar = await component("features/Toolbar/Toolbar");
  const render = (hydration) => {
    store.applicationStore.setState((state) => ({
      ...state,
      ui: { ...state.ui, iconHydration: hydration },
    }));
    return renderToStaticMarkup(createElement(Toolbar, { commands }));
  };
  const ready = render({
    status: "ready",
    packId: "custom-pack",
    message: "Icons ready",
    missingAssets: 0,
  });
  const loading = render({
    status: "loading",
    packId: "custom-pack",
    message: "Loading custom icons…",
    missingAssets: 0,
  });
  assert.equal(loading, ready);
  assert.doesNotMatch(loading, /Loading custom icons|aria-busy="true"|data-state="loading"/);
  assert.match(
    render({
      status: "error",
      packId: "custom-pack",
      message: "Icon restoration failed",
      missingAssets: 0,
    }),
    /Icon restoration failed/,
  );
  assert.match(
    render({
      status: "ready",
      packId: "custom-pack",
      message: "Two icon assets are missing",
      missingAssets: 2,
    }),
    /Two icon assets are missing/,
  );
});

test("both Select modes bind consumer width and motion to the actual positioning anchor", async () => {
  const Select = await component("components/Select/Select");
  for (const mode of ["single", "multiple"])
    for (const width of ["content", "fill"]) {
      const markup = renderToStaticMarkup(
        createElement(Select, {
          mode,
          width,
          animation: "fade",
          options: [{ value: "a", label: "A" }],
        }),
      );
      const anchor = tags(markup).find((tag) => tag["data-popover-root"]);
      assert.match(anchor.class, new RegExp(`anchor-${width}`));
      assert.equal(anchor["data-dv-animation"], "fade");
      assert.equal(anchor.width, undefined);
      assert.equal(anchor.anchorWidth, undefined);
      assert.equal(tags(markup).find((tag) => tag["aria-expanded"])["data-dv-animation"], "none");
    }
});

test("disclosure always owns no padding and preserves independent actions", async () => {
  const ExpandableCard = await component("components/ExpandableCard/ExpandableCard"),
    Button = await component("components/Button/Button");
  for (const state of ["default", "selected", "success"]) {
    const markup = renderToStaticMarkup(
      createElement(
        ExpandableCard,
        {
          title: "Rules",
          state,
          defaultExpanded: true,
          actions: createElement(Button, null, "Remove rule"),
        },
        "Fields",
      ),
    );
    const elements = tags(markup),
      card = elements[0],
      disclosure = elements.find((tag) => tag["aria-expanded"]);
    assert.equal(card["data-padding"], "none");
    assert.match(card.class, /padding-none/);
    assert.doesNotMatch(card.class, /padding-default|padding-compact/);
    assert.equal(disclosure["aria-expanded"], "true");
    assert.equal(disclosure["data-dv-animation"], "none");
    assert.doesNotMatch(markup, /<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/);
  }
});

test("Manage Tags requests flush padding for every architectural and content rule card", async () => {
  const Manager = await component("features/Toolbar/TagManagerDialog");
  store.applicationStore.setState((state) => ({
    ...state,
    ui: { ...state.ui, tagManagerOpen: true },
  }));
  const cards = tags(renderToStaticMarkup(createElement(Manager))).filter(
    (tag) => tag["data-expandable-card"],
  );
  assert.ok(cards.length > 1);
  assert.ok(cards.every((card) => card["data-padding"] === "none"));
});

test("history renders newest first, expands the active snapshot immediately and leaves storage order intact", async () => {
  const History = await component("features/Header/VersionHistoryDialog");
  const treeData = { name: "root", type: "folder", path: "root", children: [] };
  const versions = [2, 1, 10].map((number) => ({
    versionLabel: `v${number}.0`,
    timestamp: "2026-10-05T12:00:00Z",
    treeData,
    logs: [
      { timestamp: "2026-10-05T12:00:00Z", userId: "reviewer", text: `Activity for v${number}` },
    ],
  }));
  const snapshot = {
    hasWorkspace: true,
    selectedPath: null,
    folders: [],
    layers: [],
    contentTags: [],
    versions,
    currentVersionIndex: 0,
  };
  const markup = renderToStaticMarkup(
    createElement(History, { open: true, snapshot, onClose() {}, onLoadVersion() {} }),
  );
  const disclosures = [...markup.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].filter(
    (match) => /aria-pressed=/.test(match[1]),
  );
  assert.deepEqual(
    disclosures.map((match) => /<strong>(v\d+\.0)<\/strong>/.exec(match[2])?.[1]),
    ["v10.0", "v2.0", "v1.0"],
  );
  assert.match(disclosures[1][1], /aria-expanded="true"/);
  assert.match(disclosures[1][1], /aria-pressed="true"/);
  const controlId = /aria-controls="([^"]+)"/.exec(disclosures[1][1])[1];
  const activeBody = new RegExp(`<div[^>]*id="${controlId}"[^>]*>`).exec(markup)[0];
  assert.doesNotMatch(activeBody, /hidden=""|inert=""|aria-hidden="true"/);
  assert.ok(
    tags(markup)
      .filter((tag) => tag["data-expandable-card"])
      .every((tag) => tag["data-padding"] === "none"),
  );
  assert.deepEqual(
    versions.map((version) => version.versionLabel),
    ["v2.0", "v1.0", "v10.0"],
  );
});
