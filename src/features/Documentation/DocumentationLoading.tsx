import Button from "components/Button/Button";
import StatusMessage from "components/StatusMessage/StatusMessage";
import type { DocumentationLoadingProps } from "features/Documentation/DocumentationLoading.d";
import { getDocumentationResource } from "runtime/documentation-resource";
import { useTranslation } from "shared/localization/use-translation";

/** Renders DocumentationLoading using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed DocumentationLoadingProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function DocumentationLoading({
  root,
  configuration,
  snapshot,
}: DocumentationLoadingProps): React.ReactElement {
  const { t } = useTranslation();

  return (
    <StatusMessage tone={snapshot.status === "error" ? "error" : "info"} live="polite">
      {snapshot.error ?? t("ui.calculating.documentation.in.the.background")}
      {snapshot.status === "error" ? (
        <Button
          size="compact"
          variant="secondary"
          onClick={
            /** Runs the onClick event/render callback; produces getDocumentationResource(root, configuration).retry(). No arguments. Returns: void; effect only. */ () =>
              getDocumentationResource(root, configuration).retry()
          }
        >
          {t("ui.retry.documentation")}
        </Button>
      ) : null}
    </StatusMessage>
  );
}
