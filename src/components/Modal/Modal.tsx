import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import Dialog, { AlertDialog as DialogAlertDialog } from "components/Dialog/Dialog";
import type { ModalProps } from "components/Modal/Modal.d";
import structureStyles from "components/Modal/Modal.module.css";
import { cx } from "components/shared/types";

const styles = bindMotionStyles("Modal", structureStyles, motionStyles);

/** Renders Modal using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed ModalProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement | null produced by the described calculation or render.
 */
export default function Modal({ className, ...props }: ModalProps): React.ReactElement | null {
  return <Dialog {...props} className={cx(styles.modal, className)} />;
}

/** Renders AlertDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed Omit<ModalProps, "modal" | "closeOnBackdrop" | "role"> fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement | null produced by the described calculation or render.
 */
export function AlertDialog({
  className,
  ...props
}: Omit<ModalProps, "modal" | "closeOnBackdrop" | "role">): React.ReactElement | null {
  return <DialogAlertDialog {...props} className={cx(styles.modal, className)} />;
}

export type { ModalCloseReason, ModalProps } from "components/Modal/Modal.d";
