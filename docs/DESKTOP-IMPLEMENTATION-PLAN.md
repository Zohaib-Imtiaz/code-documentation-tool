# Rust and Tauri desktop implementation plan

Status: implementation plan, 22 October 2026. No desktop host, Rust application code or native permissions are introduced in this release.

## Product outcome and constraints

Package Directory Visualizer as a desktop application while retaining the existing React application, component APIs, visual language, themes, language catalogs, animations, accessibility contracts and playgrounds. Move operating-system access and measured background workloads behind a platform boundary. Keep the web application usable throughout delivery.

Apply the Engineering Principles and Delivery Playbook to new desktop work as well as replacement of existing behavior. Small responsibilities, explicit contracts, reusable component variants, real progress, reversible workflows and evidence from tests remain release requirements. A native implementation must reproduce accepted behavior before it replaces a working path.

The initial scope is Windows, macOS and Linux. Confirm supported OS versions, CPU architectures, signing identities and distribution channels before the packaging phase. Mobile applications, cloud accounts and automatic updates are separate product decisions.

## Ownership and proposed structure

These are proposed paths to introduce during implementation; they do not exist merely because they appear in this plan.

| Area                                  | Responsibility and boundary                                                                                                                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/components` and `src/animations` | Existing reusable presentation and interaction. No Tauri imports or disk access. Components continue to own sizes, variants, states, motion and accessibility.           |
| `src/features`                        | Compose existing components and consume typed application commands. Retain the isolated feature playground rather than mounting a second application.                    |
| `src/core`                            | Existing web domain behavior and parity reference. Framework-neutral input/output contracts remain testable independently.                                               |
| `src/languages`                       | Shared interface catalogs. Native errors return stable codes and parameters for frontend translation. User file contents, identifiers and stored activity are preserved. |
| `src/platform/contracts`              | Versioned workspace, profile, icon, version, preview and task contracts. No browser handles or Tauri objects escape these contracts.                                     |
| `src/platform/browser`                | Adapt current browser filesystem, worker and persistence implementations to the platform contracts. Preserve browser permission and fallback behavior.                   |
| `src/platform/desktop`                | The only frontend boundary that imports Tauri APIs. Convert command results and progress channels into application commands and task-store updates.                      |
| `crates/workspace-core`               | Framework-neutral Rust models, validation, rules, filtering, documentation health, tree operations and version differences. No WebView or Tauri dependencies.            |
| `src-tauri`                           | Host bootstrap, thin IPC commands, directory grants, persistence, watchers, jobs and desktop lifecycle. Capabilities belong under `src-tauri/capabilities`.              |
| `tests/desktop`                       | Platform adapter contracts, native application acceptance and lifecycle/security fixtures.                                                                               |

Register every new frontend source folder in TypeScript and Vite aliases. Keep existing companion declaration conventions, documented functions, casing rules and source-size checks. Use idiomatic Rust modules, explicit types, Rustdoc and focused tests for Rust; TypeScript declaration-file conventions do not apply to Rust.

Use one React entry and one component system. Tauri loads the production Vite output and uses the development server during development. A platform factory selects the browser or desktop adapter at bootstrap. Keep desktop imports out of the browser dependency graph; do not scatter environment checks through features.

## Contracts and state

1. Inventory current commands and their observable results before adding an adapter: connect/onboard, scan/ignore, sync/resync, sample project, node operations, search/filter, documentation queue/health, icons, profiles, versions and previews.
2. Define a versioned serializable command envelope. Include a request ID, workspace ID, expected revision and validated command parameters. Return structured errors containing a code, safe parameters and retryability. Technical diagnostics stay separate from the localized user message.
3. Derive or verify TypeScript DTOs against Rust `serde` contracts during CI. Choose a maintained generator only after a small compatibility spike; do not hand-maintain silently divergent models. Add fixtures for old version manifests, including the accepted `v3.0` history.
4. React owns transient presentation: open surfaces, focus, selection, editing drafts and pending confirmation. A desktop workspace session owns the authoritative domain revision and committed model in Rust. Publish immutable revisioned results to the existing frontend store. Do not allow two independent authoritative trees.
5. Commands that modify a workspace check the expected revision. Workspace switching cancels or detaches old jobs, subscriptions and previews. Discard messages for a different workspace, request or revision. Preserve the last complete tree until a complete new result is ready.
6. Keep sample project and architectural/tag defaults in the existing separate defaults files. Define a single generated or loaded interchange representation if Rust needs them. Do not introduce a second manually maintained set of defaults.

## Filesystem and persistence behavior

The native host can use OS filesystem APIs after the user selects a workspace. A website cannot silently install a native filesystem bridge. Tauri is an explicitly installed application; WebAssembly by itself does not grant disk permissions.

Use a workspace session identifier rather than accepting arbitrary absolute paths on every command. Resolve paths relative to the session root in Rust. Validate path components, canonical containment, symlinks and Windows junctions; a string-prefix comparison is insufficient. Check authorization in Rust for every operation. Treat a moved or inaccessible root as a recoverable state.

Preserve the distinction between model edits and disk mutations. Existing add/edit/delete-node commands must keep their accepted behavior. Any future operation that creates, renames or deletes actual repository files requires its own explicit product semantics and confirmation.

Retain the current workspace version and profile formats initially. Validate before applying or overwriting data. Stage snapshot/configuration writes and commit the manifest only after referenced content is durable. A multi-file update needs a recovery protocol; renaming one temporary file does not make the entire update transactional. Test failures between each write, disk-full conditions, cancellation and interrupted upgrades.

Custom icon packs keep a completion manifest. Count bytes/files actually copied, support cancellation and cleanup, and list a pack only after completion. Reuse the existing stable-size Snackbar, minimize/reopen controls and activation confirmation. Do not silently apply a newly copied pack or overwrite a user's later selection.

Preview files through bounded native reads and a scoped asset mechanism. Validate file type and size, keep consistent image sizing, release preview resources and prevent arbitrary SVG or document script execution in the application origin. Provide user-readable errors for unavailable files.

## Jobs, watchers and large repositories

Move filesystem enumeration, hashing, rule evaluation and large comparisons to bounded native background jobs as each service is delivered. Avoid blocking the async executor with synchronous filesystem work. Limit concurrency and memory; stream traversal instead of loading every file's contents.

Progress messages should contain a job ID, phase, completed count/bytes, optional known total, workspace revision and terminal status. Use indeterminate progress while discovering totals. Coalesce updates at a measured cadence rather than emitting one React update per file. Use Tauri channels for ordered task streams, unsubscribe on teardown and test late/stale messages.

Reuse the current background-task store and Snackbar presentation. Users can keep browsing the previous complete tree, minimize progress, cancel supported work, inspect an error and retry. Completion publishes a complete revision. Cancellation cannot publish a partial tree or make a partially copied icon pack selectable.

Add a native watcher with debouncing, event coalescing, ignored-directory rules and a full-rescan fallback for overflow or missed events. Do not assume a watcher provides a complete ordered history on every OS. Compare against the accepted metadata-preserving sync and explicit rescan-review behavior.

Keep browser Web Workers for the browser adapter. Select one executor for a task in each platform; do not run the Rust job and browser worker for the same task. Consider WASM only if profiling establishes a benefit from sharing a pure computation. It is optional and does not replace native filesystem access.

Measure representative repositories at 10,000, 100,000 and 1,000,000 nodes where hardware permits, including deep trees, many small files and large excluded directories. Record hardware, cold/warm state, scan time, first usable tree, peak memory, IPC payload volume, cancellation latency and input responsiveness. Set release budgets from the measured baseline before claiming giant-repository support. Keep tree virtualization and avoid sending a full tree for every small change.

## Native security and lifecycle

Use explicit capabilities per window and minimum plugin permissions. Tauri documents that application commands registered with `invoke_handler` are allowed by default; registering commands alone does not create a deny-by-default application policy. Restrict application-command permissions deliberately and enforce workspace authorization inside Rust.

Keep remote navigation outside the privileged application WebView. Define CSP and scoped asset access; do not grant broad shell execution or arbitrary filesystem access to frontend code. Treat imported JSON, icon mappings and filenames as untrusted data. Test traversal, symlink escapes, malformed inputs and oversize payloads.

Use the existing React dialogs for application decisions. Reserve native pickers and OS integration for their actual purposes. Retain semantic headings, labels, focus restoration, modal isolation, keyboard navigation, reduced-motion support and English/Urdu direction handling.

Define behavior for closing a window during unsaved edits, version writes and icon copying. Release watchers, cancel disposable work and finish or recover transactional writes. Define single-instance/workspace-lock behavior and handle an already-open or read-only workspace explicitly. Preferences must keep the distinction between applied drafts, browser/OS saved state and workspace-disk saved state.

## Delivery sequence and test gates

| Stage                        | Deliverable                                                                                                                                            | Automated gate                                                                                                                                      | Manual verification                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 0. Web baseline              | Formatted React release, language catalogs, documented commands and current acceptance fixtures.                                                       | Typecheck, architecture/docs, Oxlint, unit/runtime tests, compiler and bundle checks; Chromium acceptance when a browser is available.              | Use both themes/languages; connect an existing workspace; save/reopen settings; exercise both playgrounds.                    |
| 1. Desktop shell             | Pinned Rust/Tauri toolchain and the same Vite frontend in a native window. Component and isolated feature playgrounds remain available in development. | Build the web target and native shell on all supported OSs. Assert no Tauri dependency leaks into reusable components or the web graph.             | Compare the same component states in the browser and desktop; test resize, keyboard, RTL and reduced motion.                  |
| 2. Platform boundary         | Typed browser/desktop adapters, command validation, session ownership and scoped directory grants.                                                     | Run the same adapter contract fixtures against both implementations; reject stale revisions and invalid paths.                                      | Select/cancel/reconnect a workspace and revoke or lose directory access.                                                      |
| 3. Native workspace I/O      | Connect/onboarding, scan/ignore, explicit rescan review, watcher sync and bounded previews.                                                            | Native temp-directory fixtures; ignore/gitignore parity; metadata preservation; watcher overflow fallback; cancellation and no partial publication. | Connect original history, change files externally, review differences and switch workspace during a scan.                     |
| 4. Rust domain services      | Node operations, tags/rules, filters/search, documentation status/health/queue and tree projection.                                                    | Differential tests using existing TS fixtures as the parity reference; rule priority and unmatched-node cases; queue selection stability.           | Edit/add/delete model nodes, batch rules, filter and navigate very wide/deep trees.                                           |
| 5. Native persisted features | User profiles, user switching, custom packs, version creation/restoration/history and import/export.                                                   | Existing/legacy manifests; interrupted-write recovery; malformed and oversize data; stale-user jobs; exact copy progress and activation choice.     | Copy/minimize/reopen/cancel a pack; save settings; restart; restore and compare old versions without rewriting old bytes.     |
| 6. Scale and resilience      | Bounded jobs, incremental updates and measured repository budgets.                                                                                     | Profile memory/IPC; cancellation deadlines; flood and failure injection; no UI-blocking loops or duplicate executors.                               | Browse, search and edit while scanning a representative large repository; unplug or deny access mid-job.                      |
| 7. Desktop experience        | Menus/shortcuts, clipboard, window state, unsaved-close behavior and accessible lifecycle.                                                             | Native app acceptance on each OS; focus/ARIA/keyboard, RTL, theme and reduced-motion coverage.                                                      | Test OS shortcuts, startup/restart, dialogs, resize and assistive technology on real OS WebViews.                             |
| 8. Release                   | Signed installers, reproducible builds, licenses, upgrade/recovery procedure and release evidence.                                                     | Fresh install/upgrade/uninstall, offline startup, data compatibility, native artifact checks and dependency/security review.                        | Install on clean machines; verify data survives upgrade and recovery; approve the concrete release package before publishing. |

Each stage ends with a reviewable working application and a short test recipe. Do not declare a stage complete because a mock adapter passes while the native path is untested. Keep changes small enough to diagnose and preserve a reproducible preceding release.

## Test and toolchain strategy

Retain the current Chromium-based Playwright suite for the shared web UI. The installed Chrome/Edge headed runner is useful for observing isolated regressions; the single-tab walkthrough is a continuous manual demonstration. Neither certifies the native WebView.

Use Rust unit/integration tests for domain behavior and filesystem services. Require `cargo fmt --check`, `cargo check --locked`, `cargo clippy --all-targets --all-features -- -D warnings`, `cargo test --locked` and Rust documentation checks when Rust is introduced. Pin the toolchain and commit the lockfile.

For native end-to-end tests, evaluate the officially documented WebdriverIO Tauri service on Windows, Linux and macOS. Its embedded driver support differs from driving `tauri-driver` directly, which is documented for Windows/Linux. Select the supported provider per OS during Stage 1. Any test-only IPC mocking or debug instrumentation stays out of production capabilities and binaries.

Run native UI checks on the OS WebViews: Windows uses WebView2 and macOS/Linux use WebKit-based engines. Include native focus, dialog, scrolling, pointer feedback and RTL acceptance rather than assuming browser Chromium results prove native parity.

Use Prettier for authored JS/TS/CSS/JSON/Markdown and Rustfmt for Rust. Keep existing lint/compiler rules and meaningful regression tests. Add dependencies only for a concrete platform requirement; no parallel replacement component library or i18n framework is needed for this plan.

## Decisions to close during implementation

- Supported OS versions/architectures, distribution channels and signing accounts.
- DTO generation approach and schema compatibility policy after a small measured spike.
- Native session locking and cross-window workspace ownership.
- Repository performance budgets on representative user hardware.
- Profile location and precedence between OS-local and workspace-disk settings.
- Optional future actual-disk node operations and their confirmation/recovery policy.

## Official references

Checked 22 October 2026. Recheck versions and platform prerequisites at implementation time.

- [Tauri with Vite](https://v2.tauri.app/start/frontend/vite/): use the existing frontend build.
- [Tauri commands](https://v2.tauri.app/develop/calling-rust/): typed asynchronous command boundary.
- [Tauri channels and events](https://v2.tauri.app/develop/calling-frontend/): task progress and lifecycle delivery.
- [Capabilities](https://v2.tauri.app/security/capabilities/) and [command scopes](https://v2.tauri.app/security/scope/): explicit permissions and Rust-side scope enforcement.
- [Tauri WebDriver testing](https://v2.tauri.app/develop/tests/webdriver/): current service and direct-driver platform support.
