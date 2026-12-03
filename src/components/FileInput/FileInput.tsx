import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import Button from "components/Button/Button";
import type { FileInputProps } from "components/FileInput/FileInput.d";
import structureStyles from "components/FileInput/FileInput.module.css";
import { cx } from "components/shared/types";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("FileInput", structureStyles, motionStyles);

/** Renders FileInput using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed FileInputProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function FileInput({
  animation = "default",
  label: labelOverride,
  onFilesChange,
  onChange,
  className,
  id: providedId,
  disabled = false,
  "aria-describedby": describedBy,
  ...props
}: FileInputProps): React.ReactElement {
  const { t, source } = useTranslation();
  const label = labelOverride ?? t("ui.choose.file");

  const generatedId = useId().replace(/:/g, "");
  const id = providedId ?? `file-input-${generatedId}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(
    /** Runs the lifecycle effect; produces () => input?.removeEventListener("cancel", onCancel). No arguments. Returns: () => void | undefined. */ () => {
      const input = inputRef.current;

      /** Implements onCancel within components/FileInput/FileInput; produces buttonRef.current?.focus().
       * @returns No return value; applies the described interaction or side effect.
       */
      const onCancel = (): void => buttonRef.current?.focus();
      input?.addEventListener("cancel", onCancel);
      return /** Runs the returned cleanup/subscription callback; produces input?.removeEventListener("cancel", onCancel). No arguments. Returns: void | undefined. */ () =>
        input?.removeEventListener("cancel", onCancel);
    },
    [],
  );
  const [selectedName, setSelectedName] = useState("No file selected");
  const nameId = `${id}-name`;

  /** Implements handleChange within components/FileInput/FileInput; delegates to Array.from(event.target.files).map((file) => file.name).join, Array.from(event.target.files).map, Array.from, onFilesChange, onChange.
   * @param event Native or React event delivered by the owning control; the handler may prevent default behavior or propagation as documented.
   * @returns No return value; applies the described interaction or side effect.
   */
  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setSelectedName(
      event.target.files?.length
        ? Array.from(event.target.files)
            .map(
              /** Runs the Array.from(event.target.files).map; produces file.name. Inputs: file. Returns: string. */ (
                file,
              ) => file.name,
            )
            .join(", ")
        : "No file selected",
    );
    onFilesChange?.(event.target.files);
    onChange?.(event);
    buttonRef.current?.focus();
  };
  return (
    <div data-dv-animation={animation} className={cx(styles.root, className)}>
      <input
        data-dv-animation={animation}
        {...props}
        ref={inputRef}
        id={`${id}-native`}
        tabIndex={-1}
        aria-hidden="true"
        type="file"
        className={styles.input}
        disabled={disabled}
        onChange={handleChange}
      />
      <Button
        ref={buttonRef}
        id={id}
        type="button"
        variant="secondary"
        disabled={disabled}
        aria-label={props["aria-label"]}
        aria-labelledby={
          props["aria-labelledby"] ? `${props["aria-labelledby"]} ${id}-button-label` : undefined
        }
        aria-describedby={[describedBy, nameId].filter(Boolean).join(" ")}
        aria-invalid={props["aria-invalid"]}
        onClick={
          /** Runs the onClick event/render callback; produces inputRef.current?.click(). No arguments. Returns: void | undefined. */ () =>
            inputRef.current?.click()
        }
      >
        <span id={`${id}-button-label`}>{label}</span>
      </Button>
      <span data-dv-animation={animation} id={nameId} className={styles.name} aria-live="polite">
        {selectedName === "No file selected" ? source(selectedName) : selectedName}
      </span>
    </div>
  );
}

export type { FileInputProps } from "components/FileInput/FileInput.d";
