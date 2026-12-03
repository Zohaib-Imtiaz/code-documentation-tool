import { useReveal } from "animations/use-reveal";
import Button from "components/Button/Button";
import Icon from "components/Icon/Icon";
import type { SnackbarProps, SnackbarTone } from "components/Snackbar/Snackbar.d";
import styles from "components/Snackbar/Snackbar.module.css";
import { useAutoDismiss } from "components/Snackbar/use-auto-dismiss";
import { cx } from "components/shared/types";
import { useRef, useState } from "react";
import type { IconName } from "shared/icons/icon-names.d";
import { useTranslation } from "shared/localization/use-translation";

const icons: Record<SnackbarTone, IconName> = {
  neutral: "info",
  info: "info",
  success: "check",
  warning: "warning",
  error: "warning",
};

/** Presents consumer-owned, theme-aware transient feedback without moving focus or trapping keyboard navigation.
 * @param props Controlled visibility, semantic tone, placement, optional action, lifetime and motion settings.
 * @returns A persistent live-region host and, while present, a dismissible notification surface.
 * @remarks Only message text is announced; interactive actions stay outside the live region. Hidden/exiting content is inert. Hover, focus and page visibility pause auto-dismissal.
 */
export default function Snackbar({
  open,
  onOpenChange,
  children,
  announcement,
  tone = "neutral",
  placement = "bottom-center",
  size = "default",
  width = "content",
  animation = "fade",
  duration = 0,
  dismissible = true,
  closeLabel: closeLabelOverride,
  action,
  inline = false,
}: SnackbarProps): React.ReactElement {
  "use memo";
  const { t } = useTranslation();
  const closeLabel = closeLabelOverride ?? t("ui.dismiss.notification");

  const surface = useRef<HTMLDivElement>(null);
  const [interaction, setInteraction] = useState({ open, hovered: false, focused: false });
  if (interaction.open !== open) setInteraction({ open, hovered: false, focused: false });
  const present = useReveal(open, surface, { animation, kind: "popup" });
  useAutoDismiss(
    open,
    duration,
    interaction.hovered || interaction.focused,
    /** Requests a timeout dismissal through the controlled consumer callback. Returns: void. */ () =>
      onOpenChange(false, "timeout"),
  );
  return (
    <div
      className={cx(
        styles.host,
        width === "wide" && styles.wide,
        inline ? styles.inline : styles[placement],
      )}
      data-snackbar-host="true"
      data-width={width}
    >
      <span
        className={styles.announcement}
        role={tone === "error" ? "alert" : "status"}
        aria-atomic="true"
      >
        {open ? (announcement ?? children) : null}
      </span>
      {present ? (
        <div
          ref={surface}
          data-snackbar="true"
          data-tone={tone}
          data-dv-animation={animation}
          className={cx(styles.surface, styles[tone], styles[size])}
          inert={!open}
          aria-hidden={!open || undefined}
          onPointerEnter={
            /** Pauses the lifetime while the pointer is over this notification. Returns: void. */ () =>
              setInteraction(
                /** Preserves keyboard interaction while pausing for the pointer. Inputs: state. Returns: interaction state. */ (
                  state,
                ) => ({ ...state, hovered: true }),
              )
          }
          onPointerLeave={
            /** Resumes pointer-paused lifetime after leaving this notification. Returns: void. */ () =>
              setInteraction(
                /** Preserves keyboard pauses after pointer exit. Inputs: state. Returns: interaction state. */ (
                  state,
                ) => ({ ...state, hovered: false }),
              )
          }
          onFocusCapture={
            /** Pauses the lifetime while keyboard focus is inside this notification. Returns: void. */ () =>
              setInteraction(
                /** Preserves pointer interaction while pausing for focus. Inputs: state. Returns: interaction state. */ (
                  state,
                ) => ({ ...state, focused: true }),
              )
          }
          onBlurCapture={
            /** Resumes only after focus leaves the entire notification, including its action and close control. Inputs: focus event. Returns: void. */ (
              event,
            ) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setInteraction(
                  /** Clears only the keyboard pause after focus leaves. Inputs: state. Returns: interaction state. */ (
                    state,
                  ) => ({ ...state, focused: false }),
                );
            }
          }
        >
          <Icon name={icons[tone]} size={18} />
          <div className={styles.message}>{children}</div>
          {action ? (
            <Button variant="secondary" size="compact" onClick={action.onClick}>
              {action.label}
            </Button>
          ) : null}
          {dismissible ? (
            <Button
              variant="text"
              size="compact"
              iconOnly
              startIcon={<Icon name="x" size={16} />}
              aria-label={closeLabel}
              onClick={
                /** Requests explicit dismissal without changing any other notification. Returns: void. */ () =>
                  onOpenChange(false, "close")
              }
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export type {
  SnackbarDismissReason,
  SnackbarPlacement,
  SnackbarProps,
  SnackbarTone,
} from "components/Snackbar/Snackbar.d";
