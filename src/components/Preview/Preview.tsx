import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { PreviewProps } from "components/Preview/Preview.d";
import structureStyles from "components/Preview/Preview.module.css";
import StatusMessage from "components/StatusMessage/StatusMessage";
import type { ReactNode } from "react";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("Preview", structureStyles, motionStyles);

/** Renders Preview using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed PreviewProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Branches on state === "loading"; state === "empty"; state === "unsupported". Assignments: content.
 */
export default function Preview({
  animation = "default",
  state = "ready",
  variant = "default",
  title: titleOverride,
  children,
  error,
  icon,
  description,
  className,
}: PreviewProps): React.ReactElement {
  "use memo";
  const { t } = useTranslation();
  const title = titleOverride ?? t("ui.preview");

  let content: ReactNode = children;
  if (state === "loading") content = <span aria-live="polite">{t("ui.loading.preview")}</span>;
  if (state === "empty") content = <span>{t("ui.no.preview.available")}</span>;
  if (state === "unsupported")
    content = (
      <div data-dv-animation={animation} className={styles.message}>
        {icon}
        <strong>{title}</strong>
        <span>{description ?? t("ui.this.file.type.cannot.be.previewed")}</span>
      </div>
    );
  if (state === "error")
    content = (
      <StatusMessage tone="error" live="assertive">
        {error ?? t("ui.unable.to.load.preview")}
      </StatusMessage>
    );
  return (
    <section
      data-dv-animation={animation}
      className={`${styles.preview} ${styles[variant]} ${className ?? ""}`}
      aria-label={title}
    >
      {content}
    </section>
  );
}

export type { PreviewProps, PreviewState } from "components/Preview/Preview.d";
