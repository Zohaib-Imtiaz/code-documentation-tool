import Field from "components/Field/Field";
import Select from "components/Select/Select";
import type { PlaygroundSectionProps } from "playground/components/ComponentPlaygroundPage.d";
import { DemoCard, Section } from "playground/components/PlaygroundSurface";
import { options, placements } from "playground/components/playground-examples";
import "playground/playground.css";
import { useState, type ReactElement } from "react";
import { useTranslation } from "shared/localization/use-translation";
/** Exercises the selection component contracts independently of the application.
 * @param props Shared event recorder and bounded example history.
 * @returns Interactive, localized selection examples with their existing accessible labels.
 */
export default function SelectionSection({
  appendLog,
}: Pick<PlaygroundSectionProps, "appendLog">): ReactElement {
  const { t } = useTranslation();

  const [single, setSingle] = useState<string | null>("frontend");
  const [multi, setMulti] = useState<readonly string[]>(["frontend"]);
  return (
    <Section
      id="selection"
      title={t("ui.select.and.multiselect")}
      description={t(
        "ui.single.multiple.searchable.disabled.option.keyboard.and.placement.fixtures",
      )}
    >
      <div className="component-card-grid">
        <DemoCard id="single-select" title={t("ui.select")} description={t("ui.single.value")}>
          <Field labelBehavior="caption" label={t("ui.single.select")}>
            {
              /** Runs the local callback; produces <Select {...controlProps} options={options} value={single} onValueChange={(value) => { setSingle(value); appendLog(`Single: ${value ?? "none"}`); }} aria-label…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Select
                  {...controlProps}
                  options={options}
                  value={single}
                  onValueChange={
                    /** Runs the onValueChange event/render callback; delegates to appendLog. Inputs: value. Returns: void; effect only. */ (
                      value,
                    ) => {
                      setSingle(value);
                      appendLog(`Single: ${value ?? "none"}`);
                    }
                  }
                  aria-label={t("ui.single.select")}
                />
              )
            }
          </Field>
        </DemoCard>
        <DemoCard
          id="searchable-select"
          title={t("ui.searchable.select")}
          description={t("ui.search.field.with.content.width.trigger")}
        >
          <Field labelBehavior="caption" label={t("ui.searchable.select.c4ccd0")}>
            {
              /** Runs the local callback; produces <Select width="content" {...controlProps} options={options} searchable value={single} onValueChange={(value) => setSingle(value)} aria-label="Searchable Select…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Select
                  width="content"
                  {...controlProps}
                  options={options}
                  searchable
                  value={single}
                  onValueChange={
                    /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                      value,
                    ) => setSingle(value)
                  }
                  aria-label={t("ui.searchable.select.c4ccd0")}
                  placement="bottom-right"
                />
              )
            }
          </Field>
        </DemoCard>
        <DemoCard
          id="multi-select"
          title={t("ui.multiselect")}
          description={t("ui.content.width.trigger.with.removable.chips")}
        >
          <Field labelBehavior="caption" label={t("ui.multiselect")}>
            {
              /** Runs the local callback; produces <Select width="content" mode="multiple" {...controlProps} options={options} value={multi} onValueChange={(value) => { setMulti(value); appendLog(`Multiple: ${v…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Select
                  width="content"
                  mode="multiple"
                  {...controlProps}
                  options={options}
                  value={multi}
                  onValueChange={
                    /** Runs the onValueChange event/render callback; delegates to appendLog, value.join. Inputs: value. Returns: void; effect only. */ (
                      value,
                    ) => {
                      setMulti(value);
                      appendLog(`Multiple: ${value.join(", ")}`);
                    }
                  }
                  aria-label={t("ui.multiselect")}
                />
              )
            }
          </Field>
        </DemoCard>
        <DemoCard
          id="searchable-multi-select"
          title={t("ui.searchable.multiselect")}
          description={t("ui.search.plus.removable.chips")}
        >
          <Field labelBehavior="caption" label={t("ui.searchable.multiselect")}>
            {
              /** Runs the local callback; produces <Select<string> mode="multiple" {...controlProps} options={options} searchable value={multi} onValueChange={setMulti} aria-label="Searchable MultiSelect" place…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Select<string>
                  mode="multiple"
                  {...controlProps}
                  options={options}
                  searchable
                  value={multi}
                  onValueChange={setMulti}
                  aria-label={t("ui.searchable.multiselect")}
                  placement="top-left"
                />
              )
            }
          </Field>
        </DemoCard>
        <DemoCard
          id="select-placement-matrix"
          title={t("ui.select.placement.matrix")}
          description={t("ui.bottom.top.and.side.placement.variants")}
          className="span-4"
        >
          <div className="placement-grid select-placement-grid">
            {placements.map(
              /** Runs the placements.map; produces <div className="placement-demo selection-placement" key={placement}><span className="tile-label">{placement}</span><Select options={options.slice(0, 3)} defaul…. Inputs: placement. Returns: Element. */ (
                placement,
              ) => (
                <div className="placement-demo selection-placement" key={placement}>
                  <span className="tile-label">{placement}</span>
                  <Select
                    options={options.slice(0, 3)}
                    defaultValue="frontend"
                    placement={placement}
                    aria-label={t("ui.single.value.24d4f2", { p0: placement })}
                  />
                  <Select
                    options={options.slice(0, 3)}
                    searchable
                    defaultValue="frontend"
                    placement={placement}
                    aria-label={t("ui.searchable.value", { p0: placement })}
                  />
                  <Select
                    mode="multiple"
                    options={options.slice(0, 3)}
                    defaultValue={["frontend"]}
                    placement={placement}
                    aria-label={t("ui.multiple.value", { p0: placement })}
                  />
                  <Select
                    mode="multiple"
                    options={options.slice(0, 3)}
                    searchable
                    defaultValue={["frontend"]}
                    placement={placement}
                    aria-label={t("ui.searchable.multiple.value", { p0: placement })}
                  />
                </div>
              ),
            )}
          </div>
        </DemoCard>
      </div>
    </Section>
  );
}
