import Checkbox from "components/Checkbox/Checkbox";
import ColorInput from "components/ColorInput/ColorInput";
import Field from "components/Field/Field";
import FileInput from "components/FileInput/FileInput";
import Input from "components/Input/Input";
import TextArea from "components/TextArea/TextArea";
import { DemoCard, Section } from "playground/components/PlaygroundSurface";
import "playground/playground.css";
import { useState, type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
/** Exercises the fields component contracts independently of the application.
 * @returns Interactive, localized fields examples with their existing accessible labels.
 */
export default function FieldsSection(): ReactElement {
  const { t } = useTranslation();

  const [query, setQuery] = useState("");
  const [color, setColor] = useState("#3b82f6");
  return (
    <Section
      id="fields"
      title={t("ui.fields")}
      description={t(
        "ui.labels.descriptions.errors.native.controls.and.explicit.controlled.values",
      )}
    >
      <div className="component-card-grid">
        <DemoCard
          id="field-text"
          title={t("ui.text.controls")}
          description={t("ui.input.and.multiline.text")}
        >
          <div className="stack">
            <Field
              label={t("ui.workspace.name")}
              description={t("ui.the.display.name.for.a.fixture")}
              required
            >
              {
                /** Runs the local callback; produces <Input id={controlId} required aria-describedby={describedBy} defaultValue="directory-visualizer" />. Inputs: props. Returns: Element. */ ({
                  controlId,
                  describedBy,
                }) => (
                  <Input
                    id={controlId}
                    required
                    aria-describedby={describedBy}
                    defaultValue="directory-visualizer"
                  />
                )
              }
            </Field>
            <Field
              label={t("ui.description")}
              description={t("ui.multiline.text.keeps.its.own.draft")}
            >
              {
                /** Runs the local callback; produces <TextArea id={controlId} aria-describedby={describedBy} defaultValue="A reusable field example." />. Inputs: props. Returns: Element. */ ({
                  controlId,
                  describedBy,
                }) => (
                  <TextArea
                    id={controlId}
                    aria-describedby={describedBy}
                    defaultValue="A reusable field example."
                  />
                )
              }
            </Field>
          </div>
        </DemoCard>
        <DemoCard
          id="field-feedback"
          title={t("ui.validation")}
          description={t("ui.search.and.error.messaging")}
        >
          <Field
            label={t("ui.search.query")}
            error={query.length > 12 ? "Keep the fixture query short." : undefined}
          >
            {
              /** Runs the local callback; produces <Input {...controlProps} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search components…" />. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Input
                  {...controlProps}
                  type="search"
                  value={query}
                  onChange={
                    /** Handles onChange for the owning control through the supplied state/callback contract. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => setQuery(event.target.value)
                  }
                  placeholder={t("ui.search.components")}
                />
              )
            }
          </Field>
        </DemoCard>
        <DemoCard
          id="field-choice"
          title={t("ui.choice.controls")}
          description={t("ui.color.and.checkbox.inputs")}
        >
          <div className="stack">
            <Field label={t("ui.theme.color")}>
              {
                /** Runs the local callback; produces <div className="inline-control"><ColorInput id={controlId} aria-label="Theme color" value={color} onChange={(event) => setColor(event.target.value)} /><code>{c…. Inputs: props. Returns: Element. */ ({
                  controlId,
                }) => (
                  <div className="inline-control">
                    <ColorInput
                      id={controlId}
                      aria-label={t("ui.theme.color")}
                      value={color}
                      onChange={
                        /** Handles onChange for the owning control through the supplied state/callback contract. Inputs: event. Returns: void; effect only. */ (
                          event,
                        ) => setColor(event.target.value)
                      }
                    />
                    <code>{color}</code>
                  </div>
                )
              }
            </Field>
            <Field label={t("ui.options")} kind="group">
              <Checkbox label={t("ui.include.generated.files")} defaultChecked />
              <Checkbox label={t("ui.disabled.preference")} disabled />
            </Field>
          </div>
        </DemoCard>
        <DemoCard
          id="field-file"
          title={t("ui.file.input")}
          description={t("ui.native.file.selection.affordance")}
        >
          <Field label={t("ui.fixture.file")}>
            {
              /** Runs the local callback; produces <FileInput {...controlProps} label="Choose fixture" accept=".json,.md" />. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <FileInput {...controlProps} label={t("ui.choose.fixture")} accept=".json,.md" />
              )
            }
          </Field>
        </DemoCard>
      </div>
    </Section>
  );
}
