# Architecture

| Directory        | Responsibility                                                                     |
| ---------------- | ---------------------------------------------------------------------------------- |
| `src/app`        | Routes, centered bootstrap/loading, application composition and error boundaries   |
| `src/defaults`   | Separate sample-project factory, architectural layers/rules and content tags/rules |
| `src/languages`  | English/Urdu message data and minimal startup/recovery messages                    |
| `src/components` | Reusable presentation, semantics and interaction contracts                         |
| `src/features`   | User-facing compositions and application actions                                   |
| `src/core`       | Framework-neutral domain rules and processing                                      |
| `src/runtime`    | Workspace orchestration, task coordination and command adapters                    |
| `src/state`      | Immutable application/task snapshots and a separate React subscription adapter     |
| `src/filesystem` | Authorized browser disk access and persistence adapters                            |
| `src/workers`    | Typed background-processing entry point and messages                               |
| `src/animations` | All CSS motion, Web Animations playback, timing and reduced-motion policy          |
| `src/shared`     | Shared icons, theme helpers and cross-cutting contracts                            |
| `src/user`       | User profile serialization, loading and saved/applied comparison                   |
| `src/playground` | Interactive component examples and isolated production features                    |

Source imports use directory aliases configured in TypeScript and Vite. Type contracts live in companion `.d.ts` files; executable code lives in `.ts` or `.tsx`. Framework-neutral code cannot import React components or feature modules. Architecture and documentation scripts enforce these boundaries, filename casing, source length and adjacent function documentation.

Shared components own appearance, sizing, state and animation variants. Feature CSS supplies composition, layout and content spacing. Icon-and-text actions use `startIcon` or `endIcon`; icon-only actions use `iconOnly`. Dialogs use native modal semantics while inline panes remain complementary landmarks. Closed or exiting controls cannot receive focus.

Inline SidePane uses a clipping layout slot and `useReveal` to animate reserved width in row layouts or height in column layouts. Its contents retain their natural size and never receive a second translated entry. Exit presence lasts until the shared animation finishes; `onAfterClose` lets consumers then release subscriptions. Interrupted animations start from the currently rendered extent. `animation="none"`, inherited motion opt-out, unavailable Web Animations and reduced motion keep visibility functional without playback. Focus moves without scrolling the workspace. Overlay panes retain their native dialog path.

Header, Toolbar, workspace navigation and background-task rows retain their natural heights. The main workspace receives the remaining height; the desktop Details panel scrolls internally. The explorer keeps the user's clamped resizable width. On small screens the workspace stacks and scrolls vertically.

Workers are created lazily through the bounded task pool. Revisions, task IDs and abort signals reject stale processing results. Authorized file handles remain in filesystem adapters. Native disk scan, memory pressure and full giant-repository behavior still require browser profiling. No WebAssembly module is included.

User preference edits are applied drafts until Save User Settings persists them. Custom icon copying runs independently of its dialog; minimized progress uses the shared Snackbar, and successful copying asks before activating the new pack. Version persistence retains validated existing history on errors.

Source tests, browser test definitions and fixtures remain part of the project. Generated build output, temporary test results, historical sequence reports, duplicate function reference documents and benchmark reports are excluded from distribution.

Header and Details separate their view from state/subscription models. Tag rule columns, icon hydration, scan review, workspace transfer and configuration validation have focused owners. Playground sections keep their own control drafts while sharing only the bounded event recorder. Splitting these responsibilities preserves the existing sub-500-line source limit after Prettier formatting.

Localization uses `core/Localization` for typed catalogs, native formatting and direction helpers, `shared/localization` for context and document helpers, and `features/Localization` for application/fixture-store integration. No translation package is used. The root bootstrap stays independent of the full catalogs. Catalogs are validated JSON assets; English is ready before UI render, and Urdu is loaded once on demand with retry after failure. The profile runtime prepares a saved language before publication; explicit language commands reject stale workspace/user/request results.

The document language/direction and locale context follow applied preferences, including rollback. Native dialogs retain their provider language through portals; fixture previews have their own direction without mutating application preferences. Logical spacing, mirrored horizontal navigation and direction-aware resize deltas support RTL. Physical popup-placement names and file/code contents retain their meaning. New interface text belongs in catalogs; reusable components do not translate consumer-provided option labels.

Prettier configuration is in `.prettierrc.json`; authored source/configuration/docs are checked by `format:check`. Oxlint uses `.oxlintrc.json`. Chromium is the regression browser; installed Chrome/Edge configurations provide visible runs, and a separate walkthrough intentionally retains one page for its whole scenario. The planned Rust/Tauri boundary and stage-specific acceptance gates are documented in `DESKTOP-IMPLEMENTATION-PLAN.md`.
