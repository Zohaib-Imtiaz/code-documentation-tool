import ActivityLog from "components/ActivityLog/ActivityLog";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Checkbox from "components/Checkbox/Checkbox";
import Field from "components/Field/Field";
import Icon from "components/Icon/Icon";
import Input from "components/Input/Input";
import Select from "components/Select/Select";
import Snackbar from "components/Snackbar/Snackbar";
import styles from "playground/components/ComponentLab.module.css";
import { normalizeValues } from "playground/components/lab-helpers";
import { componentEntries } from "playground/components/lab-registry";
import type { LabValue } from "playground/components/lab.d";
import { useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

/** Provides live component prop editors, a matching consumer example, reset, clipboard feedback and a local interaction log.
 * @returns A complete lab isolated from application state. Unknown values are rejected by the selected entry's schema.
 * @remarks Existing catalog fixtures remain available below this lab for side-by-side variant and accessibility checks.
 */
export default function ComponentLab(): React.ReactElement {
  const { t } = useTranslation();

  const [name, setName] = useState(
    /** Resolves a component deep link against the public catalogue; unknown names use Button. Returns: registered export name. */ () => {
      const requested =
        typeof location !== "undefined"
          ? new URLSearchParams(location.search).get("component")
          : null;
      return (
        componentEntries.find(
          /** Matches a validated component deep link. Inputs: entry. Returns: whether its public name matches. */ (
            item,
          ) => item.name === requested,
        )?.name ?? "Button"
      );
    },
  );
  const entry =
    componentEntries.find(
      /** Resolves the selected public component export. Inputs: catalog entry. Returns: match. */ (
        item,
      ) => item.name === name,
    ) ?? componentEntries[0];
  const [values, setValues] = useState(
    /** Initializes the selected component's public defaults, including deep-linked entries. Returns: validated values. */ () =>
      normalizeValues(entry.controls),
  );
  const [events, setEvents] = useState<{ timestamp: string; userId: string; text: string }[]>([]);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  /** Logs a preview interaction without invoking application commands. Inputs: event text. Returns: void. */
  const log = (text: string): void =>
    setEvents(
      /** Keeps the eight latest local events. Inputs: previous events. Returns: updated log. */ (
        current,
      ) =>
        [{ timestamp: new Date().toISOString(), userId: "playground", text }, ...current].slice(
          0,
          8,
        ),
    );
  /** Keeps an editable draft; the preview validates it before passing props to a component. Inputs: key and value. Returns: void. */
  const change = (key: string, value: LabValue): void =>
    setValues(
      /** Preserves incremental numeric edits until the preview validates its props. Inputs: current values. Returns: validated draft. */ (
        current,
      ) => ({ ...current, [key]: value }),
    );
  /** Switches component and resets its configuration, avoiding props from a previous component. Inputs: export name. Returns: void. */
  const choose = (next: string): void => {
    const item = componentEntries.find(
      /** Finds the next registered component. Inputs: entry. Returns: match. */ (candidate) =>
        candidate.name === next,
    );
    if (item) {
      setName(next);
      setValues(normalizeValues(item.controls));
      setEvents([]);
    }
  };
  const example = entry.build({ values: normalizeValues(entry.controls, values), change, log });
  /** Copies the complete current example and reports browser clipboard failures as actionable feedback. Returns: completion promise; errors are shown locally. */
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(example.code);
      setCopyError("");
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyError("Clipboard is unavailable. Select and copy the code below.");
    }
  };
  return (
    <section
      id="interactive"
      className={styles.lab}
      aria-labelledby="component-lab-title"
      data-component-lab="true"
    >
      <div className={styles.heading}>
        <div>
          <h2 id="component-lab-title">{t("ui.interactive.component.lab")}</h2>
          <p>
            {t("ui.edit.public.props.interact.with.the.preview.then.copy.a.complete.react.example")}
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={
            /** Restores this component's defaults without affecting application state. Returns: void. */ () => {
              setValues(normalizeValues(entry.controls));
              setEvents([]);
            }
          }
        >
          {t("ui.reset.props")}
        </Button>
      </div>
      <div className={styles.layout}>
        <Card
          tone="subtle"
          padding="default"
          as="aside"
          aria-label={t("ui.component.prop.editor")}
          className={styles.controls}
        >
          <Field label={t("ui.component")} labelBehavior="caption">
            {
              /** Labels the component chooser without native label activation. Inputs: field bindings. Returns: chooser. */ ({
                controlProps,
              }) => (
                <Select
                  {...controlProps}
                  options={componentEntries.map(
                    /** Creates a public export choice. Inputs: entry. Returns: option. */ (
                      item,
                    ) => ({ value: item.name, label: item.name }),
                  )}
                  value={name}
                  onValueChange={
                    /** Selects a catalog component. Inputs: name. Returns: void. */ (next) => {
                      if (next) choose(next);
                    }
                  }
                  searchable
                />
              )
            }
          </Field>
          <div className={styles.editors}>
            {entry.controls.map(
              /** Renders the appropriate shared editor for each public prop. Inputs: control schema. Returns: accessible field. */ (
                control,
              ) => (
                <Field
                  key={control.key}
                  label={control.label}
                  labelBehavior={control.kind === "choice" ? "caption" : "focus"}
                  variant="compact"
                >
                  {
                    /** Applies generated labels and descriptions to a real shared editor. Inputs: field bindings. Returns: typed editor. */ ({
                      controlProps,
                    }) =>
                      control.kind === "choice" ? (
                        <Select
                          {...controlProps}
                          size="compact"
                          options={control.choices.map(
                            /** Projects enum values into prop-editor choices. Inputs: enum value. Returns: option. */ (
                              value,
                            ) => ({ value, label: value }),
                          )}
                          value={String(values[control.key])}
                          onValueChange={
                            /** Updates the enum prop. Inputs: selected value. Returns: void. */ (
                              value,
                            ) => change(control.key, value ?? control.initial)
                          }
                        />
                      ) : control.kind === "boolean" ? (
                        <Checkbox
                          {...controlProps}
                          checked={Boolean(values[control.key])}
                          onChange={
                            /** Captures a boolean editor value synchronously. Inputs: event. Returns: void. */ (
                              event,
                            ) => change(control.key, event.currentTarget.checked)
                          }
                        />
                      ) : (
                        <Input
                          {...controlProps}
                          size="compact"
                          type={control.kind === "number" ? "number" : "text"}
                          min={control.kind === "number" ? control.min : undefined}
                          max={control.kind === "number" ? control.max : undefined}
                          value={String(values[control.key])}
                          onChange={
                            /** Captures text or finite numeric input before a state update. Inputs: event. Returns: void. */ (
                              event,
                            ) => change(control.key, event.currentTarget.value)
                          }
                        />
                      )
                  }
                </Field>
              ),
            )}
          </div>
        </Card>
        <div className={styles.results}>
          <Card
            tone="panel"
            padding="default"
            as="section"
            aria-label={t("ui.live.component.preview")}
            className={styles.preview}
          >
            <div className={styles.previewContent} key={name}>
              {example.preview}
            </div>
          </Card>
          <Card
            tone="subtle"
            padding="default"
            as="section"
            aria-label={t("ui.consumer.example")}
            className={styles.source}
          >
            <div className={styles.heading}>
              <h3>{t("ui.consumer.code")}</h3>
              <Button
                variant="secondary"
                startIcon={<Icon name="copy" />}
                onClick={
                  /** Copies the currently displayed source. Returns: void. */ () => void copy()
                }
              >
                {t("ui.copy.code")}
              </Button>
            </div>
            <pre role="region" tabIndex={0} aria-label={t("ui.copyable.react.code")}>
              <code>{example.code}</code>
            </pre>
          </Card>
          <ActivityLog label={t("ui.interactive.component.events")} entries={events} limit={8} />
        </div>
      </div>
      <Snackbar
        open={copied || Boolean(copyError)}
        tone={copyError ? "error" : "success"}
        duration={copyError ? 0 : 5000}
        onOpenChange={
          /** Clears clipboard feedback after dismissal. Returns: void. */ () => {
            setCopied(false);
            setCopyError("");
          }
        }
      >
        {copyError || t("ui.react.example.copied")}
      </Snackbar>
    </section>
  );
}
