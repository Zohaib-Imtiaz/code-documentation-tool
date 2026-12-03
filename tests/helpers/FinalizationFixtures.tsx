import { createRoot } from "react-dom/client";
import Field from "components/Field/Field";
import Select from "components/Select/Select";

/** Mounts consumer examples for measuring empty and growing controls without altering application data. */
export function mountSelectSizingFixture(container: HTMLElement): () => void {
  const root = createRoot(container);
  const options = ["Frontend", "Domain", "Infrastructure", "Configuration"].map((label) => ({
    value: label,
    label,
  }));
  root.render(
    <section aria-label="Select sizing fixtures" style={{ display: "grid", gap: 12, padding: 12 }}>
      <Field label="Minimum single" labelBehavior="caption">
        {({ controlProps }) => <Select {...controlProps} options={options} width="content" />}
      </Field>
      <Field label="Minimum multiple" labelBehavior="caption">
        {({ controlProps }) => (
          <Select {...controlProps} mode="multiple" options={options} width="content" />
        )}
      </Field>
      <Field label="Fill single" labelBehavior="caption">
        {({ controlProps }) => <Select {...controlProps} options={options} width="fill" />}
      </Field>
    </section>,
  );
  return () => root.unmount();
}
