import Button from "components/Button/Button";
import Field from "components/Field/Field";
import Icon from "components/Icon/Icon";
import Select from "components/Select/Select";
import type { FeatureName, FeatureScenario } from "playground/features/feature-lab.d";
import FeatureFixture from "playground/features/FeatureFixture";
import styles from "playground/features/FeaturePlaygroundPage.module.css";
import "playground/playground.css";
import { useState } from "react";
import { useTranslation } from "shared/localization/use-translation";
import { applyDocumentTheme } from "shared/theme/applyTheme";

const featureNames: readonly FeatureName[] = [
  "Header",
  "Toolbar",
  "Worktree",
  "Node Details",
  "Filters",
  "Add Node",
  "Manage Tags",
  "Version History",
  "Save Version",
  "User Settings",
  "Documentation Queue",
  "Activity Log",
  "Workspace Connect",
  "Workspace Sync",
];
const scenarios: readonly FeatureScenario[] = ["ready", "empty", "busy", "error"];

/** Renders a single-feature testing surface with explicit fixture controls and navigation to application integration tests.
 * @returns A selector, resettable scoped feature and local events. The application shell and startup runtime are never rendered here.
 */
export default function FeaturePlaygroundPage(): React.ReactElement {
  const { t } = useTranslation();

  const [feature, setFeature] = useState<FeatureName>(
    /** Reads an optional deep link and rejects unknown feature names. Returns: selected feature. */ () => {
      const selected =
        typeof location !== "undefined"
          ? new URLSearchParams(location.search).get("feature")
          : null;
      return (
        featureNames.find(
          /** Matches a registered deep-linked feature. Inputs: name. Returns: match. */ (name) =>
            name === selected,
        ) ?? "Header"
      );
    },
  );
  const [scenario, setScenario] = useState<FeatureScenario>("ready");
  const [reset, setReset] = useState(0);
  const [theme, setTheme] = useState<"light" | "dark">(
    /** Reads the current document palette without loading user persistence. Returns: theme. */ () =>
      typeof document !== "undefined" && document.documentElement.dataset.theme === "light"
        ? "light"
        : "dark",
  );
  /** Applies one palette action from either playground controls or the embedded Header, retaining fixture edits. Returns: void. */
  const toggleTheme = (): void => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    applyDocumentTheme(next);
    setTheme(next);
  };
  return (
    <div className="playground">
      <header className="playground-header">
        <div>
          <span className="eyebrow">{t("ui.directory.visualizer")}</span>
          <h1>{t("ui.feature.playground")}</h1>
          <p>
            {t(
              "ui.choose.one.feature.fixture.commands.operate.on.its.own.data.native.workspace.int",
            )}
          </p>
        </div>
        <div className="header-actions">
          <Button
            variant="secondary"
            startIcon={<Icon name={theme === "dark" ? "sun" : "moon"} />}
            onClick={toggleTheme}
          >
            {theme === "dark" ? t("ui.light") : t("ui.dark")}
          </Button>
          <a href="/playground/components">{t("ui.components.a150ce")}</a>
          <a href="/">{t("ui.application")}</a>
        </div>
      </header>
      <main className={styles.main}>
        <div className={styles.controls}>
          <Field label={t("ui.feature")} labelBehavior="caption">
            {
              /** Binds the feature chooser's accessible name. Inputs: field props. Returns: selector. */ ({
                controlProps,
              }) => (
                <Select
                  {...controlProps}
                  searchable
                  options={featureNames.map(
                    /** Converts a feature name to a chooser item. Inputs: name. Returns: option. */ (
                      name,
                    ) => ({ value: name, label: name }),
                  )}
                  value={feature}
                  onValueChange={
                    /** Switches to a freshly scoped feature. Inputs: selection. Returns: void. */ (
                      next,
                    ) => {
                      if (next) setFeature(next);
                    }
                  }
                />
              )
            }
          </Field>
          <Field
            label={t("ui.fixture.state")}
            labelBehavior="caption"
            description={t(
              "ui.busy.and.error.exercise.header.toolbar.feedback.empty.clears.workspace.data",
            )}
          >
            {
              /** Binds the scenario chooser. Inputs: field props. Returns: selector. */ ({
                controlProps,
              }) => (
                <Select
                  {...controlProps}
                  options={scenarios.map(
                    /** Converts a scenario into an editor choice. Inputs: name. Returns: option. */ (
                      value,
                    ) => ({ value, label: value }),
                  )}
                  value={scenario}
                  onValueChange={
                    /** Selects an independent initial fixture state. Inputs: selection. Returns: void. */ (
                      next,
                    ) => {
                      if (next) setScenario(next);
                    }
                  }
                />
              )
            }
          </Field>
          <Button
            variant="secondary"
            startIcon={<Icon name="refresh" />}
            onClick={
              /** Recreates the selected fixture without reloading or resetting application state. Returns: void. */ () =>
                setReset(
                  /** Advances the fixture identity. Inputs: current revision. Returns: revision. */ (
                    current,
                  ) => current + 1,
                )
            }
          >
            {t("ui.reset.fixture")}
          </Button>
        </div>
        <FeatureFixture
          key={`${feature}-${scenario}-${reset}`}
          name={feature}
          scenario={scenario}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
      </main>
    </div>
  );
}
