import { suspendThemeMotion } from "animations/theme-motion";
import type { ThemeMode } from "shared/theme/applyTheme.d";

/** Implements normalizeTheme within shared/theme/applyTheme; produces value === "light" ? "light" : "dark".
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns ThemeMode produced by the described calculation or render.
 */
export function normalizeTheme(value: string | null | undefined): ThemeMode {
  return value === "light" ? "light" : "dark";
}

/** Applies the light/dark palette to every root selector in one guarded style update, preventing staggered color transitions.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @returns ThemeMode produced by the described calculation or render.
 * @remarks Unchanged themes are idempotent. Interaction transitions resume after the new palette has painted; no preference is persisted here.
 */
export function applyDocumentTheme(value: string | null | undefined): ThemeMode {
  const theme = normalizeTheme(value);
  const root = document.documentElement;
  if (root.dataset.theme === theme && document.body.dataset.theme === theme) return theme;
  const commit = suspendThemeMotion(root);
  root.dataset.theme = theme;
  document.body.dataset.theme = theme;
  document.body.classList.toggle("light-mode", theme === "light");
  commit();
  return theme;
}

export type { ThemeMode } from "shared/theme/applyTheme.d";
