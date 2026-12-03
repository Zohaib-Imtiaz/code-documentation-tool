import Button from "components/Button/Button";
import Dialog from "components/Dialog/Dialog";
import Field from "components/Field/Field";
import Input from "components/Input/Input";
import Select from "components/Select/Select";
import StatusMessage from "components/StatusMessage/StatusMessage";
import type { AddNodeDialogProps } from "features/Header/AddNodeDialog.d";
import styles from "features/Header/AddNodeDialog.module.css";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

const NAME_REQUIRED_ERROR = "Enter a file or folder name.";

/** Renders AddNodeDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed AddNodeDialogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function AddNodeDialog({
  open,
  snapshot,
  preferredTargetPath,
  onClose,
  onSubmit,
}: AddNodeDialogProps): React.ReactElement {
  const { t, source } = useTranslation();

  const nameRef = useRef<HTMLInputElement>(null);
  const [targetPath, setTargetPath] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<"file" | "folder">("file");
  const [layer, setLayer] = useState("");
  const [contentTags, setContentTags] = useState<readonly string[]>([]);
  const [description, setDescription] = useState("");
  const [purpose, setPurpose] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const nameError = error === NAME_REQUIRED_ERROR ? error : undefined;

  useEffect(
    /** Runs the lifecycle effect; delegates to snapshot.folders.some. No arguments. Returns: void; effect only. Guards: !open. */ () => {
      if (!open) return;
      const preferred = snapshot.folders.some(
        /** Runs the snapshot.folders.some; produces folder.value === preferredTargetPath. Inputs: folder. Returns: boolean. */ (
          folder,
        ) => folder.value === preferredTargetPath,
      )
        ? preferredTargetPath
        : null;
      setTargetPath(preferred ?? snapshot.folders[0]?.value ?? "");
      setName("");
      setType("file");
      setLayer(snapshot.layers[0]?.value ?? "");
      setContentTags([]);
      setDescription("");
      setPurpose("");
      setError("");
      setBusy(false);
    },
    [open, preferredTargetPath, snapshot],
  );

  /** Implements submit within features/Header/AddNodeDialog; delegates to name.trim, nameRef.current?.focus, onSubmit, description.trim, purpose.trim.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on pending.current; !trimmedName; !targetPath. Awaited work: onSubmit({ targetPath, name: trimmedName, type, layer, contentTags, description: descript…. Assignments: pending.current.
   */
  const submit = async (): Promise<void> => {
    if (pending.current) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(NAME_REQUIRED_ERROR);
      nameRef.current?.focus();
      return;
    }
    if (!targetPath) {
      setError(t("ui.select.a.target.folder"));
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await onSubmit({
        targetPath,
        name: trimmedName,
        type,
        layer,
        contentTags,
        description: description.trim(),
        purpose: purpose.trim(),
      });
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={
        /** Runs the onOpenChange event/render callback; delegates to onClose. Inputs: next. Returns: void; effect only. Guards: !next && !busy. */ (
          next,
        ) => {
          if (!next && !busy) onClose();
        }
      }
      title={t("ui.add.new.directory.node")}
      initialFocus={nameRef}
      size="large"
    >
      <form
        className={styles.dialogBody}
        noValidate
        onSubmit={
          /** Validates and submits the add-node draft through the consumer command, including keyboard Enter. Inputs: form submit event. Returns: void. */ (
            event,
          ) => {
            event.preventDefault();
            void submit();
          }
        }
      >
        {error && !nameError ? (
          <StatusMessage tone="error" live="assertive">
            {source(error)}
          </StatusMessage>
        ) : null}
        <div className={styles.formGrid}>
          <Field
            labelBehavior="caption"
            label={t("ui.target.folder.directory")}
            className={styles.span2}
          >
            {
              /** Runs the local callback; produces <Select {...controlProps} options={snapshot.folders} value={targetPath} onValueChange={(value) => setTargetPath(value ?? "")} aria-label="Target Folder Directo…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Select
                  {...controlProps}
                  options={snapshot.folders}
                  value={targetPath}
                  onValueChange={
                    /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                      value,
                    ) => setTargetPath(value ?? "")
                  }
                  aria-label={t("ui.target.folder.directory")}
                  searchable
                />
              )
            }
          </Field>
          <Field
            label={t("ui.node.name.d42bae")}
            required
            error={nameError ? source(nameError) : undefined}
          >
            {
              /** Runs the local callback; produces <Input ref={nameRef} {...controlProps} value={name} onChange={(event) => { setName(event.target.value); if (nameError) setError(""); }} placeholder="e.g. confi…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Input
                  ref={nameRef}
                  {...controlProps}
                  value={name}
                  onChange={
                    /** Handles onChange for the owning control through the supplied state/callback contract. Inputs: event. Returns: void; effect only. Guards: nameError. */ (
                      event,
                    ) => {
                      setName(event.target.value);
                      if (nameError) setError("");
                    }
                  }
                  placeholder={t("ui.e.g.config.ts.or.utils")}
                />
              )
            }
          </Field>
          <Field labelBehavior="caption" label={t("ui.type")}>
            {
              /** Runs the local callback; produces <Select {...controlProps} options={[{ value: "file" as const, label: "File" }, { value: "folder" as const, label: "Folder" }]} value={type} onValueChange={(val…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Select
                  {...controlProps}
                  options={[
                    { value: "file" as const, label: t("ui.file") },
                    { value: "folder" as const, label: t("ui.folder") },
                  ]}
                  value={type}
                  onValueChange={
                    /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                      value,
                    ) => setType(value ?? "file")
                  }
                  aria-label={t("ui.node.type")}
                />
              )
            }
          </Field>
          <Field labelBehavior="caption" label={t("ui.architectural.layer")}>
            {
              /** Runs the local callback; produces <Select {...controlProps} options={snapshot.layers} value={layer} onValueChange={(value) => setLayer(value ?? "")} aria-label="Architectural Layer" searchable …. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Select
                  {...controlProps}
                  options={snapshot.layers}
                  value={layer}
                  onValueChange={
                    /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                      value,
                    ) => setLayer(value ?? "")
                  }
                  aria-label={t("ui.architectural.layer")}
                  searchable
                />
              )
            }
          </Field>
          <Field labelBehavior="caption" label={t("ui.content.tags")}>
            {
              /** Runs the local callback; produces <Select<string> mode="multiple" {...controlProps} options={snapshot.contentTags} value={contentTags} onValueChange={setContentTags} aria-label="Content Tags" s…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <Select<string>
                  mode="multiple"
                  {...controlProps}
                  options={snapshot.contentTags}
                  value={contentTags}
                  onValueChange={setContentTags}
                  aria-label={t("ui.content.tags")}
                  searchable
                />
              )
            }
          </Field>
          <Field label={t("ui.description.context")} className={styles.span2}>
            {
              /** Runs the local callback; produces <Input id={controlId} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Short description…" />. Inputs: props. Returns: Element. */ ({
                controlId,
              }) => (
                <Input
                  id={controlId}
                  value={description}
                  onChange={
                    /** Handles onChange for the owning control through the supplied state/callback contract. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => setDescription(event.target.value)
                  }
                  placeholder={t("ui.short.description")}
                />
              )
            }
          </Field>
          <Field label={t("ui.architectural.purpose")} className={styles.span2}>
            {
              /** Runs the local callback; produces <Input id={controlId} value={purpose} onChange={(event) => setPurpose(event.target.value)} placeholder="e.g. Encapsulates state synchronization logic…" />. Inputs: props. Returns: Element. */ ({
                controlId,
              }) => (
                <Input
                  id={controlId}
                  value={purpose}
                  onChange={
                    /** Handles onChange for the owning control through the supplied state/callback contract. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => setPurpose(event.target.value)
                  }
                  placeholder={t("ui.e.g.encapsulates.state.synchronization.logic")}
                />
              )
            }
          </Field>
        </div>
        <div className={styles.dialogActions}>
          <Button onClick={onClose} disabled={busy}>
            {t("ui.cancel")}
          </Button>
          <Button type="submit" variant="primary" loading={busy}>
            {t("ui.insert.node")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
