import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import { useReveal } from "animations/use-reveal";
import type { PopoverProps } from "components/Popover/Popover.d";
import structureStyles from "components/Popover/Popover.module.css";
import { restoreFocus } from "components/shared/focus";
import { OverlayParentContext, registerDismissLayer } from "components/shared/overlay-stack";
import { cx, type Placement } from "components/shared/types";
import {
  useContext,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";

const styles = bindMotionStyles("Popover", structureStyles, motionStyles);

const placementClass: Record<Placement, string> = {
  "bottom-left": styles.bottomLeft,
  "bottom-center": styles.bottomCenter,
  "bottom-right": styles.bottomRight,
  "top-left": styles.topLeft,
  "top-center": styles.topCenter,
  "top-right": styles.topRight,
  "left-center": styles.leftCenter,
  "right-center": styles.rightCenter,
};

/** Renders Popover using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed PopoverProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Popover({
  animation = "default",
  open,
  onOpenChange,
  trigger,
  children,
  placement = "bottom-left",
  anchorWidth = "default",
  label,
  className,
  portal = false,
  size = "default",
  padding = "default",
  overflow = "auto",
  returnFocusRef,
}: PopoverProps): React.ReactElement {
  const rootRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const present = useReveal(open, contentRef, { animation, kind: "popup" });
  const contentId = useId().replace(/:/g, "");
  const [portalStyle, setPortalStyle] = useState<CSSProperties | undefined>();
  const parent = useContext(OverlayParentContext);
  const [layerId] = useState(
    /** Runs the useState callback; produces Symbol("popover"). No arguments. Returns: symbol. */ () =>
      Symbol("popover"),
  );
  const onDismiss = useEffectEvent(
    /** Runs the lifecycle effect; delegates to onOpenChange, restoreFocus, rootRef.current?.querySelector. Inputs: reason. Returns: void; effect only. Guards: reason === "escape". */ (
      reason: "escape" | "outside",
    ) => {
      onOpenChange?.(false, reason);
      if (reason === "escape")
        restoreFocus(
          returnFocusRef?.current ??
            rootRef.current?.querySelector<HTMLElement>(
              "button, [href], [tabindex]:not([tabindex='-1'])",
            ) ??
            null,
        );
    },
  );
  useEffect(
    /** Runs the lifecycle effect; produces undefined or registerDismissLayer({ id: layerId, parent, root, surface, onOutside: () => onDismiss("outside"), onEscape: () => onDismiss("escape"), }). No arguments. Returns: (() => void) | undefined. Guards: !open || !root || !surface. */ () => {
      const root = rootRef.current,
        surface = contentRef.current;
      if (!open || !root || !surface) return undefined;
      return registerDismissLayer({
        id: layerId,
        parent,
        root,
        surface,
        /** Implements onOutside within components/Popover/Popover; produces onDismiss("outside"). No arguments. Returns: void; effect only. */ onOutside:
          () => onDismiss("outside"),
        /** Implements onEscape within components/Popover/Popover; produces onDismiss("escape"). No arguments. Returns: void; effect only. */ onEscape:
          () => onDismiss("escape"),
      });
    },
    [layerId, parent, open],
  );

  useEffect(
    /** Runs the lifecycle effect; produces undefined or () => { cancelAnimationFrame(frame); window.removeEventListener("resize", updatePosition); window.removeEventListener("scroll", updatePosition, true); }. No arguments. Returns: (() => void) | undefined. Guards: !open || !portal. */ () => {
      if (!open || !portal) {
        setPortalStyle(undefined);
        return undefined;
      }

      /** Implements updatePosition within components/Popover/Popover; delegates to rootRef.current?.getBoundingClientRect, Math.max, Math.min.
       * @returns No return value; applies the described interaction or side effect.
       * @remarks Branches on !anchor; placement === "bottom-center"; placement === "bottom-right". Assignments: left, top.
       */
      const updatePosition = (): void => {
        const anchor = rootRef.current?.getBoundingClientRect();
        if (!anchor) return;
        const panel = contentRef.current;
        const width = panel?.offsetWidth || 220;
        const height = panel?.offsetHeight || 80;
        const gap = 6;
        let left = anchor.left;
        let top = anchor.bottom + gap;
        if (placement === "bottom-center") left = anchor.left + (anchor.width - width) / 2;
        if (placement === "bottom-right") left = anchor.right - width;
        if (placement === "top-left") top = anchor.top - height - gap;
        if (placement === "top-center") {
          top = anchor.top - height - gap;
          left = anchor.left + (anchor.width - width) / 2;
        }
        if (placement === "top-right") {
          top = anchor.top - height - gap;
          left = anchor.right - width;
        }
        if (placement === "left-center") {
          top = anchor.top + (anchor.height - height) / 2;
          left = anchor.left - width - gap;
        }
        if (placement === "right-center") {
          top = anchor.top + (anchor.height - height) / 2;
          left = anchor.right + gap;
        }
        const maxLeft = Math.max(12, window.innerWidth - width - 12);
        const maxTop = Math.max(12, window.innerHeight - height - 12);
        setPortalStyle({
          position: "fixed",
          left: Math.min(Math.max(12, left), maxLeft),
          top: Math.min(Math.max(12, top), maxTop),
          transform: "none",
        });
      };
      const frame = requestAnimationFrame(updatePosition);
      window.addEventListener("resize", updatePosition);
      window.addEventListener("scroll", updatePosition, true);
      return /** Runs the returned cleanup/subscription callback; delegates to cancelAnimationFrame, window.removeEventListener. No arguments. Returns: void; effect only. */ () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("resize", updatePosition);
        window.removeEventListener("scroll", updatePosition, true);
      };
    },
    [open, placement, portal],
  );

  const content = present ? (
    <div
      data-dv-animation={animation}
      ref={contentRef}
      id={contentId}
      inert={!open}
      aria-hidden={!open || undefined}
      data-reveal-open={open}
      role={label ? "group" : undefined}
      className={cx(
        styles.content,
        placementClass[placement],
        size === "wide" && styles.wide,
        padding === "comfortable" && styles.comfortable,
        overflow === "visible" && styles.visibleOverflow,
        className,
      )}
      style={
        portal ? { ...portalStyle, visibility: portalStyle ? "visible" : "hidden" } : undefined
      }
      data-popover-surface="true"
      data-requested-placement={placement}
      aria-label={label}
    >
      {children}
    </div>
  ) : null;
  return (
    <OverlayParentContext value={layerId}>
      <div
        data-dv-animation={animation}
        ref={rootRef}
        className={cx(styles.root, styles[`anchor-${anchorWidth}`])}
        data-popover-root="true"
        data-open={open ? "true" : "false"}
      >
        {trigger}
        {portal && content ? createPortal(content, document.body) : content}
      </div>
    </OverlayParentContext>
  );
}

export type { DismissReason, PopoverProps } from "components/Popover/Popover.d";
