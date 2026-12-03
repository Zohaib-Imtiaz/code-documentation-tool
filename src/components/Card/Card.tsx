import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { CardProps } from "components/Card/Card.d";
import structureStyles from "components/Card/Card.module.css";
import { cx } from "components/shared/types";
import type { CSSProperties, ElementType, MouseEvent } from "react";

const styles = bindMotionStyles("Card", structureStyles, motionStyles);

/** Renders Card using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed CardProps<T> fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Card<T extends ElementType = "section">({
  animation = "default",
  as,
  tone = "panel",
  padding = "default",
  interactive = false,
  focusHighlight = false,
  state = "default",
  accentColor,
  style,
  className,
  onClick,
  children,
  ...props
}: CardProps<T>): React.ReactElement {
  "use memo";
  const Component = as ?? "section";
  const Surface = Component === "button" ? "span" : "div";

  /** Routes activation to this card while leaving descendant controls independent; physical feedback is owned by central motion CSS.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Skips disabled roots and descendant controls with independent actions. Only the content surface animates, leaving native pointer release and repeated edge clicks intact.
   */
  const handleClick = (event: MouseEvent<HTMLElement>): void => {
    if (event.currentTarget.matches(':disabled, [aria-disabled="true"]')) return;
    const action =
      event.target instanceof Element
        ? event.target.closest('button, a[href], input, select, textarea, [role="button"]')
        : null;
    if (action && action !== event.currentTarget && event.currentTarget.contains(action)) return;
    onClick?.(event);
  };
  return (
    <Component
      {...props}
      data-dv-animation={animation}
      data-press-feedback={
        interactive && (animation === "default" || animation === "press" || animation === "scale")
      }
      onClick={handleClick}
      style={
        accentColor ? ({ ...style, "--card-accent-color": accentColor } as CSSProperties) : style
      }
      className={cx(
        styles.card,
        styles[tone],
        styles[`padding-${padding}`],
        accentColor && styles.accent,
        interactive && styles.interactive,
        focusHighlight && styles.focusHighlight,
        state !== "default" && styles[state],
        className,
      )}
    >
      {interactive ? (
        <Surface data-press-surface="true" className={styles.pressContent}>
          {children}
        </Surface>
      ) : (
        children
      )}
    </Component>
  );
}

export type { CardProps } from "components/Card/Card.d";
