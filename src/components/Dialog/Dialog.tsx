import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import Button from "components/Button/Button";
import type { DialogProps } from "components/Dialog/Dialog.d";
import structureStyles from "components/Dialog/Dialog.module.css";
import Icon from "components/Icon/Icon";
import { OverlayParentContext } from "components/shared/overlay-stack";
import { cx } from "components/shared/types";
import { useDialogSurface } from "components/shared/use-dialog-surface";
import { useId } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("Dialog", structureStyles, motionStyles);

/** Renders Dialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed DialogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement | null produced by the described calculation or render.
 * @remarks Branches on !open; typeof document === "undefined".
 */
export default function Dialog({
  animation = "default",
  open,
  onOpenChange,
  title,
  description,
  modal = true,
  closeOnEscape = true,
  closeOnBackdrop = true,
  closeDisabled = false,
  closeIcon,
  closeLabel: closeLabelOverride,
  initialFocus = "first",
  size = "default",
  height = "content",
  children,
  className,
  bodyClassName,
  bodyPadding = "default",
  footer,
  labelledBy,
  role = "dialog",
}: DialogProps): React.ReactElement | null {
  const { t, language } = useTranslation();
  const closeLabel = closeLabelOverride ?? t("ui.close.dialog");

  const { dialogRef, layerId } = useDialogSurface({
    open,
    modal,
    closeOnEscape: closeOnEscape && !closeDisabled,
    closeOnBackdrop: closeOnBackdrop && !closeDisabled,
    initialFocus,
    /** Requests controlled dismissal only while closing is enabled. Inputs: reason. Returns: void. */ onClose:
      (reason) => {
        if (!closeDisabled) onOpenChange(false, reason);
      },
  });
  const generatedTitleId = useId().replace(/:/g, "");
  const titleId = `dialog-title-${generatedTitleId}`;
  const descriptionId = description ? `${titleId}-description` : undefined;
  if (!open) return null;
  const content = (
    <OverlayParentContext value={layerId}>
      <dialog
        dir={language === "ur" ? "rtl" : "ltr"}
        data-dv-animation={animation}
        ref={dialogRef}
        tabIndex={-1}
        className={cx(styles.dialog, styles[`size-${size}`], styles[`height-${height}`], className)}
        role={role}
        aria-modal={modal || undefined}
        aria-labelledby={labelledBy ?? titleId}
        aria-describedby={descriptionId}
      >
        <div data-dv-animation={animation} className={styles.surface}>
          <header data-dv-animation={animation} className={styles.header}>
            <div>
              <h2 id={titleId}>{title}</h2>
              {description ? <p id={descriptionId}>{description}</p> : null}
            </div>
            <Button
              data-dialog-close="true"
              variant="text"
              textTone="muted"
              shape="round"
              iconOnly
              disabled={closeDisabled}
              aria-label={closeLabel}
              startIcon={closeIcon ?? <Icon name="x" size={16} />}
              onClick={
                /** Requests dismissal from the enabled shared close control. Returns: void. */ () =>
                  onOpenChange(false, "close-button")
              }
            />
          </header>
          <div
            data-dv-animation={animation}
            className={cx(styles.body, bodyPadding === "none" && styles.noPadding, bodyClassName)}
          >
            {children}
          </div>
          {footer ? (
            <footer data-dv-animation={animation} className={styles.footer}>
              {footer}
            </footer>
          ) : null}
        </div>
      </dialog>
    </OverlayParentContext>
  );
  if (typeof document === "undefined") return content;
  return createPortal(content, document.body);
}

/** Renders AlertDialog using its typed props and shared theme/component contracts; exposes alertdialog semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed props input.
 * @returns React.ReactElement | null produced by the described calculation or render.
 */
export function AlertDialog(
  props: Omit<DialogProps, "modal" | "closeOnBackdrop" | "role">,
): React.ReactElement | null {
  return <Dialog {...props} modal closeOnBackdrop={false} role="alertdialog" />;
}

export type {
  DialogCloseReason,
  DialogHeight,
  DialogProps,
  DialogSize,
} from "components/Dialog/Dialog.d";
