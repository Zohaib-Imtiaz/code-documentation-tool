import Button from "components/Button/Button";
import Icon from "components/Icon/Icon";
import ComponentLab from "playground/components/ComponentLab";
import type { EventLogEntry } from "playground/components/ComponentPlaygroundPage.d";
import AccessibilitySection from "playground/components/sections/AccessibilitySection";
import CompositesSection from "playground/components/sections/CompositesSection";
import DataSection from "playground/components/sections/DataSection";
import FieldsSection from "playground/components/sections/FieldsSection";
import FoundationsSection from "playground/components/sections/FoundationsSection";
import OverlaysSection from "playground/components/sections/OverlaysSection";
import SelectionSection from "playground/components/sections/SelectionSection";
import SnackbarsSection from "playground/components/sections/SnackbarsSection";
import TasksSection from "playground/components/sections/TasksSection";
import VisualSection from "playground/components/sections/VisualSection";
import "playground/playground.css";
import { useState, type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
import { applyDocumentTheme } from "shared/theme/applyTheme";

/** Renders ComponentPlaygroundPage using its typed props and shared theme/component contracts; exposes status, region semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @returns ReactElement produced by the described calculation or render.
 */
export default function ComponentPlaygroundPage(): ReactElement {
  const { t } = useTranslation();

  const [theme, setTheme] = useState<"dark" | "light">(
    /** Uses the already applied document palette without a first-render theme reset. No arguments. Returns: light or dark. */ () =>
      typeof document !== "undefined" && document.documentElement.dataset.theme === "light"
        ? "light"
        : "dark",
  );
  const [log, setLog] = useState<EventLogEntry[]>([]);

  /** Implements appendLog within playground/components/ComponentPlaygroundPage; produces setLog((previous) => [{ timestamp: new Date().toISOString().slice(0, 16).replace("T", " "), user: "user_default", message }, ...previous].slice(0, 5)).
   * @param message Typed message input.
   * @returns No return value; applies the described interaction or side effect.
   */
  const appendLog = (message: string): void =>
    setLog(
      /** Computes the next Log state from [{ timestamp: new Date().toISOString().slice(0, 16).replace("T", " "), user: "user_default", message }, ...previous].slice(0, 5); preserves unchanged fields through the returned value. Inputs: previous. Returns: EventLogEntry[]. */ (
        previous,
      ) =>
        [
          {
            timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
            user: "user_default",
            message,
          },
          ...previous,
        ].slice(0, 5),
    );
  /** Applies playground palette tokens before updating the theme button's presentation.
   * @returns No return value; changes only this page's document theme and local state, without saving preferences.
   * @remarks Reads the current document palette so rapid successive clicks cannot reuse a stale state closure.
   */
  const togglePlaygroundTheme = (): void => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    applyDocumentTheme(next);
    setTheme(next);
  };
  return (
    <div className={`playground ${theme}`}>
      <header className="playground-header">
        <div>
          <div className="eyebrow">{t("ui.directory.visualizer")}</div>
          <h1>{t("ui.component.playground")}</h1>
          <p>
            {t(
              "ui.reusable.component.contracts.visual.states.keyboard.behavior.and.accessible.name",
            )}
          </p>
        </div>
        <div className="header-actions">
          <Button
            variant="secondary"
            onClick={togglePlaygroundTheme}
            startIcon={<Icon name={theme === "dark" ? "sun" : "moon"} />}
          >
            {theme === "dark" ? t("ui.light") : t("ui.dark")}
          </Button>
          <Button
            variant="text"
            onClick={
              /** Runs the onClick event/render callback; produces appendLog("Application link selected"). No arguments. Returns: void; effect only. */ () =>
                appendLog("Application link selected")
            }
          >
            {t("ui.application")}
          </Button>
        </div>
      </header>
      <main className="playground-main">
        <nav className="playground-nav" aria-label={t("ui.playground.sections")}>
          <a href="#interactive">{t("ui.interactive.lab")}</a>
          <a href="#foundations">{t("ui.foundations")}</a>
          <a href="#snackbars">{t("ui.snackbar")}</a>
          <a href="#fields">{t("ui.fields")}</a>
          <a href="#overlays">{t("ui.overlays")}</a>
          <a href="#selection">{t("ui.selection")}</a>
          <a href="#composites">{t("ui.composites")}</a>
          <a href="#data">{t("ui.data")}</a>
          <a href="#visual">{t("ui.visual.contracts")}</a>
          <a href="#accessibility">{t("ui.accessibility")}</a>
        </nav>

        <ComponentLab />

        <FoundationsSection appendLog={appendLog} log={log} />

        <SnackbarsSection />

        <FieldsSection />

        <OverlaysSection appendLog={appendLog} />

        <SelectionSection appendLog={appendLog} />

        <CompositesSection appendLog={appendLog} />

        <DataSection appendLog={appendLog} />
        <TasksSection />
        <VisualSection />
        <AccessibilitySection />
      </main>
      <footer className="playground-footer">
        <span>{t("ui.component.playground")}</span>
        <span>{t("ui.every.example.is.deterministic.and.isolated.from.application.state")}</span>
      </footer>
    </div>
  );
}
