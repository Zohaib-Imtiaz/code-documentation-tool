import { useTranslation } from "shared/localization/use-translation";

import Badge from "components/Badge/Badge";

import Icon from "components/Icon/Icon";

import Preview from "components/Preview/Preview";

import type { DetailsFilePreview, DetailsSnapshot } from "features/Details/Details.d";

/** Renders MetadataBadge using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed { label?: string; value?: string; options: DetailsSnapshot["layers"] } fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export function MetadataBadge({
  label,
  value,
  options,
}: {
  label?: string;
  value?: string;
  options: DetailsSnapshot["layers"];
}): React.ReactElement {
  const { t } = useTranslation();

  const color = value
    ? options.find(
        /** Runs the options.find; produces option.value === value. Inputs: option. Returns: boolean. */ (
          option,
        ) => option.value === value,
      )?.color
    : undefined;
  return (
    <Badge tone={value ? "primary" : "muted"} size="compact" color={color}>
      {label ? `${label}: ` : ""}
      {value || t("ui.unassigned")}
    </Badge>
  );
}

/** Renders FilePreview using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed { preview: DetailsFilePreview } fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on preview.kind === "image"; preview.kind === "text"; preview.kind === "empty".
 */
export function FilePreview({ preview }: { preview: DetailsFilePreview }): React.ReactElement {
  const { t, source } = useTranslation();

  if (preview.kind === "image")
    return (
      <Preview variant="image" title={t("ui.preview.of.value", { p0: preview.name })}>
        <img src={preview.url} alt={preview.name} />
      </Preview>
    );
  if (preview.kind === "text")
    return (
      <Preview variant="file" title={t("ui.text.file.preview")}>
        <pre>
          {preview.text === "Loading file content from disk…" ? source(preview.text) : preview.text}
        </pre>
      </Preview>
    );
  if (preview.kind === "empty")
    return <Preview variant="file" state="empty" title={t("ui.empty.file.preview")} />;
  if (preview.kind === "unsupported")
    return (
      <Preview
        variant="file"
        state="unsupported"
        title={source(preview.title)}
        icon={<Icon name={preview.icon} size={22} />}
        description={source(preview.message)}
      />
    );
  return (
    <Preview
      variant="file"
      state={preview.kind === "error" ? "error" : "empty"}
      error={preview.kind === "error" ? source(preview.message) : undefined}
      title={t("ui.file.preview")}
    />
  );
}
