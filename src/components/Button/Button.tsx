import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import { usePressFeedback } from "animations/use-press-feedback";
import type { ButtonProps } from "components/Button/Button.d";
import structureStyles from "components/Button/Button.module.css";
import { cx, getReactNodeText } from "components/shared/types";
import type { MouseEventHandler } from "react";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("Button", structureStyles, motionStyles);

/** Renders a semantic native button with typed variants, size, loading, disabled and fixed start/end icon slots. Loading blocks activation while retaining focus; icon-only controls require an accessible label. Press feedback transforms the control without moving adjacent layout.
 * @param props Typed ButtonProps fields; defaults are specified in the destructured signature.
 * @returns A stable native hit target containing a separately animated visual surface; native click, form and keyboard behavior remain on the outer button.
 */
export default function Button({
  animation = "default",
  variant = "default",
  size = "default",
  loading = false,
  disabled = false,
  loadingLabel: loadingLabelOverride,
  startIcon,
  endIcon,
  block = false,
  align = "center",
  contentLayout = "inline",
  textTone = "primary",
  shape = "default",
  iconOnly = false,
  className,
  children,
  onClick,
  onKeyDown,
  onKeyUp,
  onBlur,
  type = "button",
  ref,
  ...nativeProps
}: ButtonProps): React.ReactElement {
  "use memo";
  const { t } = useTranslation();
  const loadingLabel = loadingLabelOverride ?? t("ui.loading");

  const pressEnabled =
    !loading &&
    !disabled &&
    (animation === "default" || animation === "press" || animation === "scale");
  const press = usePressFeedback<HTMLButtonElement>({
    enabled: pressEnabled,
    onKeyDown,
    onKeyUp,
    onBlur,
  });

  /** Blocks loading/disabled activation and invokes the consumer click callback once; input hold feedback is independent of activation.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on loading || disabled.
   */
  const handleClick: MouseEventHandler<HTMLButtonElement> = (event) => {
    if (loading || disabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };
  const accessibleLabel =
    loading && nativeProps["aria-label"] === undefined
      ? getReactNodeText(children) || loadingLabel
      : nativeProps["aria-label"];
  const iconOnlyContent = startIcon ?? children ?? endIcon;

  return (
    <button
      data-dv-animation={animation === "default" ? "press" : animation}
      {...nativeProps}
      {...press}
      data-press-feedback={pressEnabled}
      ref={ref}
      type={type}
      className={cx(
        styles.button,
        styles[variant],
        size !== "default" && styles[size],
        variant === "text" && textTone !== "primary" && styles[`text-${textTone}`],
        shape === "round" && styles.round,
        iconOnly && styles.iconOnly,
        block && styles.block,
        styles[`align-${align}`],
        styles[`content-${contentLayout}`],
        className,
      )}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      aria-label={accessibleLabel}
      data-state={disabled ? "disabled" : loading ? "loading" : "idle"}
      onClick={handleClick}
    >
      <span
        data-press-surface="true"
        data-dv-animation={animation === "default" ? "press" : animation}
        className={styles.surface}
      >
        {iconOnly ? (
          loading ? (
            <span
              data-dv-animation={animation === "default" ? "press" : animation}
              className={styles.spinner}
              aria-hidden="true"
            />
          ) : (
            <span
              data-dv-animation={animation === "default" ? "press" : animation}
              className={styles.iconSlot}
              aria-hidden="true"
            >
              {iconOnlyContent}
            </span>
          )
        ) : (
          <>
            {loading ? (
              <span
                data-dv-animation={animation === "default" ? "press" : animation}
                className={styles.spinner}
                aria-hidden="true"
              />
            ) : startIcon ? (
              <span
                data-dv-animation={animation === "default" ? "press" : animation}
                className={styles.iconSlot}
                aria-hidden="true"
              >
                {startIcon}
              </span>
            ) : null}
            <span
              data-dv-animation={animation === "default" ? "press" : animation}
              className={cx(styles.label, loading && styles.loadingLabel)}
            >
              {loading ? loadingLabel : children}
            </span>
            {!loading && endIcon ? (
              <span
                data-dv-animation={animation === "default" ? "press" : animation}
                className={styles.iconSlot}
                aria-hidden="true"
              >
                {endIcon}
              </span>
            ) : null}
          </>
        )}
      </span>
    </button>
  );
}

export type { ButtonProps, ButtonVariant } from "components/Button/Button.d";
