import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import { useReveal } from "animations/use-reveal";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import type { ExpandableCardProps } from "components/ExpandableCard/ExpandableCard.d";
import structureStyles from "components/ExpandableCard/ExpandableCard.module.css";
import Icon from "components/Icon/Icon";
import { cx } from "components/shared/types";
import { useId, useRef, useState } from "react";

const styles = bindMotionStyles("ExpandableCard", structureStyles, motionStyles);

/** Renders ExpandableCard using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed ExpandableCardProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function ExpandableCard({
  animation = "default",
  title,
  summary,
  actions,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  children,
  className,
  layout = "inline",
  density = "default",
  tone = "panel",
  state,
  bodyTone = "inherit",
  accentColor,
  textTone,
  disabled = false,
}: ExpandableCardProps): React.ReactElement {
  "use memo";
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const isExpanded = expanded ?? internalExpanded;
  const detailsRef = useRef<HTMLDivElement>(null);
  const disclosureRef = useRef<HTMLButtonElement>(null);
  const present = useReveal(isExpanded, detailsRef, { animation, kind: "disclosure" });
  const id = useId().replace(/:/g, "");
  const detailsId = `details-${id}`;

  /** Implements toggle within components/ExpandableCard/ExpandableCard; delegates to onExpandedChange.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on expanded === undefined.
   */
  const toggle = (): void => {
    const next = !isExpanded;
    if (!next && detailsRef.current?.contains(document.activeElement))
      disclosureRef.current?.focus({ preventScroll: true });
    if (expanded === undefined) setInternalExpanded(next);
    onExpandedChange?.(next);
  };
  return (
    <Card
      data-expandable-card="true"
      data-padding="none"
      animation={animation === "none" ? "none" : "default"}
      tone={tone}
      padding="none"
      accentColor={accentColor}
      state={state ?? "default"}
      className={cx(styles.card, className)}
    >
      <div data-dv-animation={animation} className={styles.header}>
        <Button
          animation="none"
          ref={disclosureRef}
          startIcon={
            layout === "inline" ? (
              <Icon
                name={isExpanded ? "chevron-down" : "chevron-right"}
                size={14}
                animation="none"
              />
            ) : undefined
          }
          variant="text"
          size={density === "compact" ? "compact" : "default"}
          textTone={textTone ?? (layout === "stacked" ? "neutral" : "primary")}
          block
          align="start"
          contentLayout={layout === "stacked" ? "stack" : "row"}
          disabled={disabled}
          className={styles.disclosure}
          aria-pressed={state === undefined ? undefined : state === "selected"}
          aria-expanded={isExpanded}
          aria-controls={detailsId}
          onClick={toggle}
        >
          <span
            data-dv-animation={animation}
            className={layout === "stacked" ? styles.stackedTitle : undefined}
          >
            {title}
          </span>
          {summary ? (
            <span data-dv-animation={animation} className={styles.summary}>
              {summary}
            </span>
          ) : null}
        </Button>
        {actions ? (
          <div data-dv-animation={animation} className={styles.actions}>
            {actions}
          </div>
        ) : null}
      </div>
      <div
        ref={detailsRef}
        id={detailsId}
        className={styles.reveal}
        hidden={!present}
        inert={!isExpanded}
        aria-hidden={!isExpanded || undefined}
        data-reveal-open={isExpanded}
      >
        <div className={cx(styles.details, bodyTone === "subtle" && styles.subtle)}>{children}</div>
      </div>
    </Card>
  );
}

export type { ExpandableCardProps } from "components/ExpandableCard/ExpandableCard.d";
