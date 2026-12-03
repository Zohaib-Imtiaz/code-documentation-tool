import { canFocus, containTab, getTabbableElements, restoreFocus } from "components/shared/focus";
import { OverlayParentContext, registerDismissLayer } from "components/shared/overlay-stack";
import type { Options, SurfaceCloseReason } from "components/shared/use-dialog-surface.d";
import { useContext, useEffect, useEffectEvent, useRef, useState } from "react";

/** Owns native dialog opening/closing, focus containment, nested overlay registration and invoker restoration for the controlled shared surface.
 * @param options Typed behavior, resource, cancellation or callback configuration for this operation.
 * @returns { dialogRef: RefObject<HTMLDialogElement | null>; layerId: symbol; } produced by the described calculation or render.
 */
export function useDialogSurface(options: Options) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const invokerRef = useRef<HTMLElement | null>(null);
  const parent = useContext(OverlayParentContext);
  const [layerId] = useState(
    /** Runs the useState callback; produces Symbol("dialog"). No arguments. Returns: symbol. */ () =>
      Symbol("dialog"),
  );
  const requestClose = useEffectEvent(
    /** Runs the lifecycle effect; delegates to options.onClose. Inputs: reason. Returns: void; effect only. Guards: reason === "escape" && !options.closeOnEscape || reason === "backdrop" && !options.closeO…. */ (
      reason: SurfaceCloseReason,
    ) => {
      if (
        (reason === "escape" && !options.closeOnEscape) ||
        (reason === "backdrop" && !options.closeOnBackdrop)
      )
        return;
      options.onClose(reason);
    },
  );
  const focusInitial = useEffectEvent(
    /** Runs the lifecycle effect; delegates to dialog.querySelector, canFocus, getTabbableElements, (target ?? dialog).focus. No arguments. Returns: void; effect only. Guards: !dialog?.isConnected || !dialog.open. */ () => {
      const dialog = dialogRef.current;
      if (!dialog?.isConnected || !dialog.open) return;
      const initial = options.initialFocus ?? "first";
      const preferred = typeof initial === "object" ? initial.current : null;
      const close = dialog.querySelector<HTMLElement>(
        "[data-dialog-close], [data-side-pane-close]",
      );
      const target =
        preferred && canFocus(preferred)
          ? preferred
          : initial === "close"
            ? close
            : getTabbableElements(dialog)[0];
      (target ?? dialog).focus();
    },
  );

  useEffect(
    /** Runs the lifecycle effect; produces () => { cancelAnimationFrame(frame); dialog.removeEventListener("cancel", onCancel); dialog.removeEventListener("close", onClose); dialog.removeEventListener("…. No arguments. Returns: (() => void) | undefined. Guards: !options.open || !dialog; !invokerRef.current && active instanceof HTMLElement && !dialog.contains(active); !dialog.open. Updates: invokerRef.current. */ () => {
      const dialog = dialogRef.current;
      if (!options.open || !dialog) return;
      const active = document.activeElement;
      if (!invokerRef.current && active instanceof HTMLElement && !dialog.contains(active))
        invokerRef.current = active;
      if (!dialog.open) {
        if (options.modal) dialog.showModal();
        else dialog.show();
      }
      const removeLayer = registerDismissLayer({
        id: layerId,
        parent,
        root: dialog,
        surface: dialog,
        modal: options.modal,
        /** Implements onEscape within components/shared/use-dialog-surface; produces requestClose("escape"). No arguments. Returns: void; effect only. */ onEscape:
          () => requestClose("escape"),
      });
      const frame = requestAnimationFrame(
        /** Runs the requestAnimationFrame callback; produces focusInitial(). No arguments. Returns: void; effect only. */ () =>
          focusInitial(),
      );

      /** Implements onCancel within components/shared/use-dialog-surface; delegates to event.preventDefault, requestClose.
       * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
       * @returns No return value; applies the described interaction or side effect.
       */
      const onCancel = (event: Event): void => {
        event.preventDefault();
        requestClose("escape");
      };

      /** Implements onClose within components/shared/use-dialog-surface; delegates to requestClose.
       * @returns No return value; applies the described interaction or side effect.
       * @remarks Branches on !dialog.open.
       */
      const onClose = (): void => {
        if (!dialog.open) requestClose("programmatic");
      };

      /** Implements onClick within components/shared/use-dialog-surface; delegates to dialog.getBoundingClientRect, requestClose.
       * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
       * @returns No return value; applies the described interaction or side effect.
       * @remarks Branches on event.target !== dialog; event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top….
       */
      const onClick = (event: MouseEvent): void => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        )
          requestClose("backdrop");
      };

      /** Implements onKeyDown within components/shared/use-dialog-surface; delegates to containTab.
       * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
       * @returns No return value; applies the described interaction or side effect.
       * @remarks Branches on options.modal.
       */
      const onKeyDown = (event: KeyboardEvent): void => {
        if (options.modal) containTab(event, dialog);
      };
      dialog.addEventListener("cancel", onCancel);
      dialog.addEventListener("close", onClose);
      dialog.addEventListener("click", onClick);
      dialog.addEventListener("keydown", onKeyDown);
      return /** Runs the returned cleanup/subscription callback; delegates to cancelAnimationFrame, dialog.removeEventListener, removeLayer, dialog.close, restoreFocus. No arguments. Returns: void; effect only. Guards: dialog.open. */ () => {
        cancelAnimationFrame(frame);
        dialog.removeEventListener("cancel", onCancel);
        dialog.removeEventListener("close", onClose);
        dialog.removeEventListener("click", onClick);
        dialog.removeEventListener("keydown", onKeyDown);
        removeLayer();
        if (dialog.open) dialog.close();
        restoreFocus(invokerRef.current);
        requestAnimationFrame(
          /** Runs the requestAnimationFrame callback; updates invokerRef.current. No arguments. Returns: void; effect only. Guards: !dialog.isConnected || !dialog.open. Updates: invokerRef.current. */ () => {
            if (!dialog.isConnected || !dialog.open) invokerRef.current = null;
          },
        );
      };
    },
    [layerId, options.modal, options.open, parent],
  );
  return { dialogRef, layerId };
}

export type {
  InitialSurfaceFocus,
  SurfaceCloseReason,
} from "components/shared/use-dialog-surface.d";
