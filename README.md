# Directory Visualizer

A React and TypeScript application for exploring local workspaces, maintaining node documentation and tagging rules, managing icon packs, and comparing saved versions. Both playgrounds use production components; feature examples have their own stores and commands.

Requires Node.js 22.12 or newer. Run from this directory:

```bash
npm ci
npm run dev
```

Open `/` for the application, `/playground/components` for editable component props and copyable examples, or `/playground/features` for isolated feature testing. Writable workspace access requires a browser supporting `showDirectoryPicker`; JSON import and the sample project remain available without it.

## Defaults and interface languages

The editable starting data is separated into three files:

- `src/defaults/sample-project.ts`: the sample project and tree factory.
- `src/defaults/architectural-layers.ts`: default layer colors and matching rules.
- `src/defaults/content-tags.ts`: default content-tag colors and matching rules.

Stores clone these defaults. Editing them changes new/default workspaces, while existing saved workspace configuration remains authoritative.

English and Urdu are available in **User Settings → Interface language**. A selection applies to the current user's session. **Save User Settings** persists it through the same browser/workspace profile flow as other preferences; the comparison shows saved and applied values separately. Older profiles default to English. Switching users retains their separate drafts.

`src/languages/en.json` and `ur.json` contain the main catalogs. `loading.json` contains the small startup/recovery catalog. The application uses a typed context, plain-text placeholders, native `Intl` formatting and language/direction attributes; no i18n library is installed. Catalogs are bundled JSON data assets. English is prepared before rendering; Urdu is fetched and cached when required. Failed selection leaves the current language applied and can be retried. Paths, filenames, user-authored labels/documentation and stored activity text retain their original content. Existing technical errors without a known translation remain readable verbatim.

Reusable components translate their own default labels; consumers supply their own option labels. Use `useTranslation().t(key, values)` for new interface messages. Add the same key and placeholders to both catalogs. Numeric counts use plural entries and native `Intl` rules. Do not build translated sentences by concatenating English suffixes, translate stable IDs, or put HTML in catalogs. New supported languages also need language metadata, loading labels, catalog registration and catalog/RTL regression coverage.

## Validation and scripts

```bash
npm run check
npm run test:e2e:install
npm run test:e2e
```

| Command                            | Purpose                                                                                                                                                   |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dev`, `preview`                   | Development server or preview of the production build.                                                                                                    |
| `format`, `format:check`           | Prettier formatting or verification across authored project files. Generated fixtures, dependency/build output and third-party license text are excluded. |
| `typecheck`                        | Toolchain compatibility and strict application, worker and browser-test types.                                                                            |
| `lint`                             | Oxlint using the explicit `.oxlintrc.json`, including hooks and TypeScript rules.                                                                         |
| `test`                             | Deterministic unit, rendering, runtime, worker and contract tests; append filenames after `--` for a focused run.                                         |
| `check:architecture`, `check:docs` | Folder aliases, declaration/source ownership, neutral boundaries, source size, casing and adjacent function documentation.                                |
| `check:compiler`, `check:bundle`   | React Compiler output and production JavaScript budgets; the latter needs a completed build and also reports catalog asset sizes.                         |
| `build`                            | Strict types, compiler verification, production build and bundle budgets.                                                                                 |
| `check`                            | Formatting, architecture/docs, lint, deterministic tests and the complete build checks.                                                                   |
| `test:e2e:install`                 | Install Playwright's Chromium assets.                                                                                                                     |
| `test:e2e`                         | Isolated Chromium regression tests.                                                                                                                       |
| `test:e2e:headed`                  | The same regressions in installed Chrome, one worker, visible and slowed down.                                                                            |
| `test:e2e:walkthrough`             | A continuous application walkthrough in one installed-browser tab.                                                                                        |
| `verify`                           | `check` followed by Chromium regressions.                                                                                                                 |

Babel supports the configured React Compiler through the Vite React plugin. Vite remains the development/build tool; Babel is not a separate application bundler. Prettier is pinned, and `.oxlintrc.json` is the actual lint configuration.

Only Chrome/Chromium-family projects are configured for this release. Firefox and WebKit projects and their CI browser downloads have been removed. The future desktop plan includes native OS WebView testing separately.

## Watch tests in your installed browser

```bash
npm run test:e2e:headed
npm run test:e2e:walkthrough
```

These commands use the installed **Chrome** application and require a graphical desktop. They do not reuse your personal browser profile. Normal regression tests retain independent contexts/pages so one test's settings or workspace cannot contaminate the next test. The walkthrough intentionally performs its steps in one page, then closes it once the scenario ends.

To use installed Edge or change the slowdown in Bash:

```bash
PLAYWRIGHT_CHANNEL=msedge PLAYWRIGHT_SLOW_MO=350 npm run test:e2e:headed
```

In PowerShell:

```powershell
$env:PLAYWRIGHT_CHANNEL = "msedge"
$env:PLAYWRIGHT_SLOW_MO = "350"
npm run test:e2e:headed
```

Channels are `chrome` or `msedge`; slowdown is a non-negative number of milliseconds. For focused visible testing:

```bash
npm run test:e2e:headed -- tests/e2e/localization.spec.ts
npm run test:e2e -- tests/e2e/pane-motion.spec.ts --workers=1 --trace=on --reporter=html
npx playwright show-report
```

Browser assets are separate from npm packages. `Executable doesn't exist` means the matching Playwright browser is absent. An invalid ZIP or HTML response during installation is a download/network failure; a missing shared library is host setup. On a permitted Linux host, `npx playwright install --with-deps chromium` can install browser prerequisites. Locator/assertion failures after a successful launch require investigation of the test and application.

Tests start a fresh server on port 4173 and refuse to reuse another process there. Stop an existing server on that port first. Local regressions use two workers; CI and visible runs use one.

## Manual checks for this release

1. Open Settings with no saved profile. Choose Urdu, verify the translated dialog and RTL layout, then close/reopen without saving. Reload: the unsaved language must not persist. Choose Urdu again, save, reload and verify restoration. Repeat with a writable workspace and a second user.
2. In Urdu, navigate the worktree: Left expands/enters and Right collapses/returns to a parent. Resize the explorer with its handle and keyboard; movement follows the reading direction and the selected width remains clamped. Switch back to English and repeat.
3. Check Settings' close button in both themes. Its visible hover surface stays circular and its icon centered. Open Filters, Add Node, Manage Tags and Version History and verify labels, controls and focus restoration.
4. Run the component and isolated feature playgrounds. Verify Select/MultiSelect keyboard, search, chips and placement, without changing consumer option labels or user data.
5. Load the sample project, open/close Docs Queue, and reopen during closing. The pane should reserve/release space smoothly; the explorer keeps its width. Repeat with reduced motion. Press/hold ordinary buttons with mouse, touch/trackpad, Space and Enter; the visual surface moves while held and the hit target remains fixed. Animation behavior is retained in this release.
6. Connect an existing workspace, restore its saved settings/history/icons, select short/long/empty/image files, and verify that Header/Toolbar/navigation dimensions remain stable. Copy/minimize/reopen an icon pack and confirm its activation separately when copying finishes.

Language catalog and persistence tests run under `npm test`; `tests/e2e/localization.spec.ts` covers real browser language changes, reload, failure/retry, RTL and close-button geometry. Browser test definitions and their discovery/typecheck do not establish that a browser actually ran. Native disk permissions, assistive technology and giant-repository profiling still need real-environment verification.

Delivery verification: 266 deterministic tests passed, along with formatting, architecture/function documentation, Oxlint, all typechecks, React Compiler, production build and JavaScript bundle budgets. Vite is patched to 7.3.7; npm audit reported zero vulnerabilities. Playwright discovered 224 Chromium regressions and one continuous walkthrough. Browser execution could not start in the delivery environment because the Chromium download returned an invalid archive and no installed browser was available; the visible-browser and regression commands above still need to run on your machine.

See [Architecture](docs/ARCHITECTURE.md) and the [Rust/Tauri desktop implementation plan](docs/DESKTOP-IMPLEMENTATION-PLAN.md). No Rust host, WebAssembly module or installed filesystem helper is included in this web release. Third-party attribution remains in `licenses/`.

## License

This project is licensed under the Apache License 2.0 - see the [LICENSE](LICENSE) and [NOTICE](NOTICE) files for details.

