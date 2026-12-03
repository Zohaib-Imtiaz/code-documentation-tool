import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { ResizablePaneProps } from "components/ResizablePane/ResizablePane.d";
import structureStyles from "components/ResizablePane/ResizablePane.module.css";
import { cx } from "components/shared/types";
import {
  directionalInlineDelta,
  directionalNavigationKey,
} from "core/Localization/navigation-direction";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("ResizablePane", structureStyles, motionStyles);

const KEYBOARD_STEP = 12;

/** Bounds a pane width to its configured minimum and maximum before rendering or saving it.
 * @param value Candidate or selected value whose exact constraints are supplied by the typed contract.
 * @param minSize Typed minSize input.
 * @param maxSize Typed maxSize input.
 * @returns number produced by the described calculation or render.
 */
function clampSize(value: number, minSize: number, maxSize: number): number {
  return Math.min(maxSize, Math.max(minSize, Math.round(value)));
}

/** Renders ResizablePane using its typed props and shared theme/component contracts; exposes separator semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed ResizablePaneProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function ResizablePane({
  animation = "default",
  defaultSize = 320,
  minSize = 240,
  maxSize = 560,
  storageKey,
  handleLabel: handleLabelOverride,
  rootClassName,
  paneRef,
  className,
  children,
  id,
  ...paneProps
}: ResizablePaneProps): React.ReactElement {
  const { t, language } = useTranslation();
  const handleLabel = handleLabelOverride ?? t("ui.resize.pane");

  const safeDefaultSize = clampSize(defaultSize, minSize, maxSize);
  const generatedId = useId();
  const paneId = id ?? `resizable-pane-${generatedId}`;
  const [size, setSize] = useState(safeDefaultSize);
  const [resizing, setResizing] = useState(false);
  const sizeRef = useRef(size);
  const dragStartRef = useRef({ pointerX: 0, size: safeDefaultSize, direction: 1 });

  const updateSize = useCallback(
    /** Runs the memoized useCallback; produces clamped. Inputs: nextSize. Returns: number. Updates: sizeRef.current. */ (
      nextSize: number,
    ): number => {
      const clamped = clampSize(nextSize, minSize, maxSize);
      sizeRef.current = clamped;
      setSize(clamped);
      return clamped;
    },
    [maxSize, minSize],
  );

  /** Persists the user-resized pane width best-effort without making storage availability necessary for resizing.
   * @param nextSize Typed nextSize input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !storageKey.
   */
  const persistSize = (nextSize: number): void => {
    if (!storageKey) return;
    try {
      window.localStorage.setItem(storageKey, String(nextSize));
    } catch {
      // Storage can be unavailable in privacy modes; resizing remains functional.
    }
  };

  useEffect(
    /** Runs the lifecycle effect; delegates to Number, window.localStorage.getItem, Number.isFinite, updateSize. No arguments. Returns: void; effect only. Guards: !storageKey; Number.isFinite(stored) && stored > 0. */ () => {
      if (!storageKey) return;
      try {
        const stored = Number(window.localStorage.getItem(storageKey));
        if (Number.isFinite(stored) && stored > 0) updateSize(stored);
      } catch {
        // Use the supplied default when storage is unavailable.
      }
    },
    [storageKey, updateSize],
  );

  useEffect(
    /** Runs the lifecycle effect; delegates to updateSize. No arguments. Returns: void; effect only. */ () => {
      updateSize(sizeRef.current);
    },
    [updateSize],
  );

  /** Commits the final pointer-resized width, releases pointer capture and persists the completed resize.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on !resizing; event.currentTarget.hasPointerCapture(event.pointerId).
   */
  const finishResize = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!resizing) return;
    setResizing(false);
    persistSize(sizeRef.current);
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const rootStyle = {
    "--dv-resizable-pane-size": `${size}px`,
    "--dv-resizable-pane-min": `${minSize}px`,
    "--dv-resizable-pane-max": `${maxSize}px`,
  } as CSSProperties;

  return (
    <div
      data-dv-animation={animation}
      className={cx(styles.root, resizing && styles.resizing, rootClassName)}
      style={rootStyle}
      data-resizable-pane="true"
    >
      <section
        data-dv-animation={animation}
        {...paneProps}
        ref={paneRef}
        id={paneId}
        className={cx(styles.pane, className)}
      >
        {children}
      </section>
      <div
        data-dv-animation={animation}
        className={styles.handle}
        role="separator"
        aria-label={handleLabel}
        aria-controls={paneId}
        aria-orientation="vertical"
        aria-valuemin={minSize}
        aria-valuemax={maxSize}
        aria-valuenow={size}
        aria-valuetext={t("layout.pixels", { count: size })}
        tabIndex={0}
        onDoubleClick={
          /** Runs the onDoubleClick event/render callback; delegates to updateSize, persistSize. No arguments. Returns: void; effect only. */ () => {
            const next = updateSize(safeDefaultSize);
            persistSize(next);
          }
        }
        onKeyDown={
          /** Runs the onKeyDown event/render callback; delegates to event.preventDefault, persistSize, updateSize. Inputs: event. Returns: void; effect only. Guards: event.key === "ArrowLeft"; event.key === "ArrowRight"; event.key === "Home". Updates: nextSize. */ (
            event,
          ) => {
            let nextSize: number | null = null;
            const key = directionalNavigationKey(event.key, language);
            if (key === "ArrowLeft") nextSize = sizeRef.current - KEYBOARD_STEP;
            if (key === "ArrowRight") nextSize = sizeRef.current + KEYBOARD_STEP;
            if (event.key === "Home") nextSize = minSize;
            if (event.key === "End") nextSize = maxSize;
            if (nextSize === null) return;
            event.preventDefault();
            persistSize(updateSize(nextSize));
          }
        }
        onPointerDown={
          /** Runs the onPointerDown event/render callback; delegates to event.currentTarget.setPointerCapture. Inputs: event. Returns: void; effect only. Guards: event.button !== 0. Updates: dragStartRef.current. */ (
            event,
          ) => {
            if (event.button !== 0) return;
            dragStartRef.current = {
              pointerX: event.clientX,
              size: sizeRef.current,
              direction: directionalInlineDelta(1, language),
            };
            event.currentTarget.setPointerCapture(event.pointerId);
            setResizing(true);
          }
        }
        onPointerMove={
          /** Runs the onPointerMove event/render callback; delegates to updateSize. Inputs: event. Returns: void; effect only. Guards: !resizing. */ (
            event,
          ) => {
            if (!resizing) return;
            updateSize(
              dragStartRef.current.size +
                (event.clientX - dragStartRef.current.pointerX) * dragStartRef.current.direction,
            );
          }
        }
        onPointerUp={finishResize}
        onPointerCancel={finishResize}
      />
    </div>
  );
}

export type { ResizablePaneProps } from "components/ResizablePane/ResizablePane.d";
