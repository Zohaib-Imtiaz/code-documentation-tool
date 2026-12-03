import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import { useReveal } from "animations/use-reveal";
import Button from "components/Button/Button";
import Icon from "components/Icon/Icon";
import { restoreFocus } from "components/shared/focus";
import { OverlayParentContext } from "components/shared/overlay-stack";
import { cx } from "components/shared/types";
import { useDialogSurface } from "components/shared/use-dialog-surface";
import type { SidePaneProps } from "components/SidePane/SidePane.d";
import structureStyles from "components/SidePane/SidePane.module.css";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("SidePane", structureStyles, motionStyles);

/** Renders SidePane using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed SidePaneProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement | null produced by the described calculation or render.
 * @remarks Inline exit content remains inert until its layout animation finishes; overlays retain native dialog semantics.
 */
export default function SidePane({
  animation = "default",
  open,
  title,
  description,
  children,
  mode = "inline",
  size = "default",
  variant = "framed",
  onClose,
  onAfterClose,
  closeOnEscape = true,
  className,
  bodyClassName,
  bodyPadding = "default",
  footer,
  labelledBy,
}: SidePaneProps): React.ReactElement | null {
  const { t } = useTranslation();

  const slotRef = useRef<HTMLDivElement>(null);
  const inlinePresent = useReveal(open && mode === "inline", slotRef, {
    kind: "pane",
    animation: animation === "slide" ? "default" : animation,
  });
  const present = mode === "inline" ? inlinePresent : open;
  const wasPresent = useRef(present);
  useEffect(
    /** Notifies consumers after retained exit content is released; initial closed renders do not notify. No arguments. Returns: void. */ () => {
      if (wasPresent.current && !present) onAfterClose?.();
      wasPresent.current = present;
    },
    [onAfterClose, present],
  );
  const { dialogRef, layerId } = useDialogSurface({
    open: open && mode === "overlay",
    modal: true,
    initialFocus: "close",
    closeOnEscape,
    closeOnBackdrop: false,
    /** Implements onClose within components/SidePane/SidePane; produces onClose?.(). No arguments. Returns: void | undefined. */ onClose:
      () => onClose?.(),
  });
  const generatedTitleId = useId().replace(/:/g, "");
  const titleId = `side-pane-title-${generatedTitleId}`;
  const descriptionId = description ? `${titleId}-description` : undefined;
  const inlineFocused = useRef(false);
  useEffect(
    /** Runs the lifecycle effect; produces () => { if (inlineFocused.current) restoreFocus(invoker); inlineFocused.current = false; }. No arguments. Returns: (() => void) | undefined. Guards: !open || mode !== "inline". */ () => {
      if (!open || mode !== "inline") return;
      const invoker = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      return /** Runs the returned cleanup/subscription callback; delegates to restoreFocus. No arguments. Returns: void; effect only. Guards: inlineFocused.current. Updates: inlineFocused.current. */ () => {
        if (inlineFocused.current) restoreFocus(invoker);
        inlineFocused.current = false;
      };
    },
    [mode, open],
  );
  if (!present) return null;
  const content = (
    <>
      <div data-dv-animation={animation} className={styles.header}>
        <div>
          <h2 id={titleId}>{title}</h2>
          {description ? <p id={descriptionId}>{description}</p> : null}
        </div>
        {onClose ? (
          <Button
            data-side-pane-close="true"
            variant="text"
            textTone="muted"
            shape="round"
            iconOnly
            aria-label={t("ui.close.value", { p0: String(title) })}
            startIcon={<Icon name="x" size={16} />}
            onClick={onClose}
          />
        ) : null}
      </div>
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
    </>
  );
  const classes = cx(styles.pane, styles[mode], styles[size], styles[variant], className);
  if (mode === "inline")
    return (
      <div
        ref={slotRef}
        className={styles.inlineSlot}
        data-pane-slot="true"
        data-reveal-open={open}
        data-dv-animation={animation}
        inert={!open}
        aria-hidden={!open || undefined}
      >
        <aside
          data-dv-animation={animation}
          className={classes}
          aria-labelledby={labelledBy ?? titleId}
          aria-describedby={descriptionId}
          onFocusCapture={
            /** Handles onFocusCapture for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. Updates: inlineFocused.current. */ () => {
              inlineFocused.current = true;
            }
          }
          onBlurCapture={
            /** Tracks voluntary focus moves while open; closing inert content still restores its invoker. Inputs: event. Returns: void. */ (
              event,
            ) => {
              if (
                open &&
                event.relatedTarget instanceof Node &&
                !event.currentTarget.contains(event.relatedTarget)
              )
                inlineFocused.current = false;
            }
          }
          onKeyDown={
            /** Runs the onKeyDown event/render callback; delegates to event.preventDefault, onClose. Inputs: event. Returns: void; effect only. Guards: event.key === "Escape" && !event.defaultPrevented && closeOnEscape && onClose. */ (
              event,
            ) => {
              if (event.key === "Escape" && !event.defaultPrevented && closeOnEscape && onClose) {
                event.preventDefault();
                onClose();
              }
            }
          }
        >
          {content}
        </aside>
      </div>
    );
  const overlay = (
    <OverlayParentContext value={layerId}>
      <dialog
        data-dv-animation={animation}
        ref={dialogRef}
        className={classes}
        tabIndex={-1}
        aria-modal="true"
        aria-labelledby={labelledBy ?? titleId}
        aria-describedby={descriptionId}
      >
        {content}
      </dialog>
    </OverlayParentContext>
  );
  return typeof document === "undefined" ? overlay : createPortal(overlay, document.body);
}

export type { SidePaneProps } from "components/SidePane/SidePane.d";
