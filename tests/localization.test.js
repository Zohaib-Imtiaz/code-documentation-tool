import assert from "node:assert/strict";
import fs from "node:fs";
import test, { after, before, beforeEach } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";
import { browserEnvironment, directory } from "./helpers/integrity-fixtures.js";

let vite, localization, store, filesystem, settings, profiles, initial;
before(async () => {
  vite = await createServer({
    appType: "custom",
    logLevel: "silent",
    server: { middlewareMode: true, watch: null },
  });
  [localization, store, filesystem, settings, profiles, initial] = await Promise.all(
    [
      "/src/core/Localization/Localization.ts",
      "/src/state/application-store.ts",
      "/src/filesystem/browser-filesystem.ts",
      "/src/runtime/settings-runtime.ts",
      "/src/user/profile-service.ts",
      "/src/shared/localization/initial-language.ts",
    ].map((path) => vite.ssrLoadModule(path)),
  );
  localization = {
    ...localization,
    ...(await vite.ssrLoadModule("/src/core/Localization/language-options.ts")),
  };
  settings = { ...settings, ...(await vite.ssrLoadModule("/src/runtime/language-runtime.ts")) };
  await localization.loadLanguageMessages("ur");
});
beforeEach(async () => {
  const browser = browserEnvironment();
  Object.assign(globalThis, {
    document: browser.document,
    window: browser.window,
    localStorage: browser.localStorage,
  });
  filesystem.clearConnectedDirectories();
  store.applicationStore.setState(structuredClone(store.initialApplicationState));
  await settings.initializeSettings();
});
after(async () => {
  filesystem.clearConnectedDirectories();
  delete globalThis.document;
  delete globalThis.window;
  delete globalThis.localStorage;
  await vite.close();
});
const state = () => store.applicationStore.getSnapshot();
const catalog = (language) => JSON.parse(fs.readFileSync(`src/languages/${language}.json`, "utf8"));
const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

test("all language catalogs have the same keys, plural branches and placeholder contracts", () => {
  const english = catalog("en"),
    urdu = catalog("ur");
  assert.deepEqual(Object.keys(urdu).sort(), Object.keys(english).sort());
  assert.ok(Object.keys(english).length > 700);
  for (const [key, entry] of Object.entries(english)) {
    const left = typeof entry === "string" ? { text: entry } : entry;
    const right = typeof urdu[key] === "string" ? { text: urdu[key] } : urdu[key];
    assert.deepEqual(Object.keys(right).sort(), Object.keys(left).sort(), key);
    for (const [branch, text] of Object.entries(left)) {
      assert.equal(typeof right[branch], "string", `${key}.${branch}`);
      assert.ok(right[branch].trim(), `${key}.${branch} must not be empty`);
      assert.deepEqual(placeholders(right[branch]), placeholders(text), `${key}.${branch}`);
    }
  }
  assert.match(urdu["ui.save.user.settings"], /[\u0600-\u06ff]/);
});

test("translation uses native plurals, numbers and dates and keeps technical or user text intact", () => {
  const en = localization.createTranslator("en"),
    ur = localization.createTranslator("ur");
  assert.equal(en.t("common.items", { count: 1 }), "1 item");
  assert.equal(en.t("common.items", { count: 2 }), "2 items");
  assert.equal(ur.number(1200), new Intl.NumberFormat("ur").format(1200));
  assert.equal(
    ur.date("2026-10-21T12:00:00Z", { timeZone: "UTC", dateStyle: "medium" }),
    new Intl.DateTimeFormat("ur", { timeZone: "UTC", dateStyle: "medium" }).format(
      new Date("2026-10-21T12:00:00Z"),
    ),
  );
  assert.equal(ur.date("legacy timestamp"), "legacy timestamp");
  assert.equal(ur.source("src/Light.tsx"), "src/Light.tsx");
  assert.equal(ur.source("Custom user documentation"), "Custom user documentation");
  assert.equal(ur.source("Save User Settings"), catalog("ur")["ui.save.user.settings"]);
  assert.match(
    ur.t("ui.remove.value", { p0: "<script>user value</script>" }),
    /<script>user value<\/script>/,
  );
  assert.match(ur.t("ui.remove.value"), /\{p0\}/);
});

test("normalization and first paint use only a supported saved language", () => {
  for (const value of [undefined, null, {}, 3, "fr", "en-US"]) {
    assert.equal(localization.normalizeLanguage(value), "en");
  }
  for (const value of ["ur", "ur-PK", "UR-pk"])
    assert.equal(localization.normalizeLanguage(value), "ur");
  assert.equal(initial.readInitialLanguage(), "en");
  localStorage.setItem("directoryVisualizer.activeUser", "alice");
  localStorage.setItem("userSettings_alice", JSON.stringify({ language: "ur" }));
  assert.equal(initial.readInitialLanguage(), "ur");
  localStorage.setItem("userSettings_alice", "{");
  assert.equal(initial.readInitialLanguage(), "en");
});

test("applying language creates a session draft and explicit Save persists both targets", async () => {
  const disk = directory("project_versions");
  filesystem.setConnectedVersionsDirectory(disk);
  await settings.setLanguage("ur");
  assert.equal(state().user.settings.language, "ur");
  assert.equal(document.documentElement.lang, "ur");
  assert.equal(document.documentElement.dir, "rtl");
  assert.equal(state().ui.preferences.dirty, true);
  assert.equal(localStorage.getItem("userSettings_user_default"), null);
  assert.equal(disk.files.size, 0);
  await settings.saveUserSettings(state().user.settings);
  assert.equal(state().ui.preferences.dirty, false);
  assert.equal(JSON.parse(localStorage.getItem("userSettings_user_default")).language, "ur");
  assert.equal(
    JSON.parse(disk.files.get("user_user_default_settings.json").content).language,
    "ur",
  );
  await settings.setLanguage("en");
  assert.equal(document.documentElement.dir, "ltr");
  const loader = new profiles.UserProfileService({ getVersionsDirectory: () => disk });
  const restored = await loader.load(state().user.settings, "user_default");
  assert.equal(restored.settings.language, "ur");
  assert.equal(restored.savedProfile.diskSettings.language, "ur");
});

test("old profiles use English and language drafts stay scoped to their users", async () => {
  const disk = directory("project_versions");
  filesystem.setConnectedVersionsDirectory(disk);
  disk.file(
    "user_legacy_settings.json",
    JSON.stringify({ userId: "legacy", theme: "light", iconTheme: "lucide" }),
  );
  const loader = new profiles.UserProfileService({ getVersionsDirectory: () => disk });
  assert.equal((await loader.load(state().user.settings, "legacy")).settings.language, "en");
  await settings.setLanguage("ur");
  await settings.switchUser("second_language_user");
  assert.equal(state().user.settings.language, "en");
  await settings.switchUser("user_default");
  assert.equal(state().user.settings.language, "ur");
  assert.equal(document.documentElement.dir, "rtl");
  assert.equal(disk.files.size, 1, "switching must not save either draft");
});

test("language selection preserves concurrent preference edits and the latest request wins", async () => {
  const pending = settings.setLanguage("ur");
  settings.publishUserSettings({ ...state().user.settings, iconTheme: "outline" });
  await pending;
  assert.equal(state().user.settings.language, "ur");
  assert.equal(state().user.settings.iconTheme, "outline");
  await Promise.all([settings.setLanguage("ur"), settings.setLanguage("en")]);
  assert.equal(state().user.settings.language, "en");
  assert.equal(state().user.settings.iconTheme, "outline");
});

test("feature language selection changes only its fixture store", async () => {
  const { createFeatureCommands } = await vite.ssrLoadModule(
    "/src/playground/features/feature-commands.ts",
  );
  const fixture = new store.ApplicationStore(structuredClone(store.initialApplicationState));
  const before = state();
  const commands = createFeatureCommands(
    fixture,
    () => {},
    async () => false,
  );
  await commands.settings.setLanguage("ur");
  assert.equal(fixture.getSnapshot().user.settings.language, "ur");
  assert.equal(state(), before);
  assert.equal(document.documentElement.dir, "ltr");
  assert.equal(localStorage.getItem("userSettings_user_default"), null);
});

test("localized React surfaces escape values and retain consumer option labels", async () => {
  const LanguageProvider = (
    await vite.ssrLoadModule("/src/shared/localization/LanguageProvider.tsx")
  ).default;
  const Select = (await vite.ssrLoadModule("/src/components/Select/Select.tsx")).default;
  const Dialog = (await vite.ssrLoadModule("/src/components/Dialog/Dialog.tsx")).default;
  const doc = globalThis.document;
  delete globalThis.document;
  try {
    const selected = renderToStaticMarkup(
      createElement(
        LanguageProvider,
        { language: "ur" },
        createElement(Select, {
          label: "User category",
          options: [{ value: "custom", label: "Light" }],
          value: "custom",
        }),
      ),
    );
    assert.match(selected, />Light</);
    const dialog = renderToStaticMarkup(
      createElement(
        LanguageProvider,
        { language: "ur" },
        createElement(Dialog, { open: true, title: "<User title>" }),
      ),
    );
    assert.match(dialog, /dir="rtl"/);
    assert.match(dialog, /&lt;User title&gt;/);
    assert.match(dialog, new RegExp(catalog("ur")["ui.close.dialog"]));
  } finally {
    globalThis.document = doc;
  }
});

test("horizontal tree navigation mirrors for Urdu and retains vertical and activation keys", async () => {
  const { directionalNavigationKey } = await vite.ssrLoadModule(
    "/src/core/Localization/navigation-direction.ts",
  );
  const { getTreeNavigationAction } = await vite.ssrLoadModule(
    "/src/components/Tree/tree-navigation.ts",
  );
  const rows = [{ id: "root", label: "root", parentId: null, hasChildren: true, expanded: false }];
  assert.deepEqual(
    getTreeNavigationAction(rows, "root", directionalNavigationKey("ArrowLeft", "ur")),
    { type: "toggle", id: "root" },
  );
  assert.equal(directionalNavigationKey("ArrowRight", "en"), "ArrowRight");
  for (const key of ["ArrowUp", "ArrowDown", "Enter", " ", "Home", "End"])
    assert.equal(directionalNavigationKey(key, "ur"), key);
});
