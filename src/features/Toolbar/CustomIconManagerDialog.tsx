import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Dialog from "components/Dialog/Dialog";
import Field from "components/Field/Field";
import FileInput from "components/FileInput/FileInput";
import Icon from "components/Icon/Icon";
import Input from "components/Input/Input";
import Select from "components/Select/Select";
import StatusMessage from "components/StatusMessage/StatusMessage";
import IconCopyProgress from "features/IconCopyTask/IconCopyProgress";
import styles from "features/Toolbar/CustomIconManagerDialog.module.css";
import { getConnectionRevision } from "filesystem/browser-filesystem";
import { useEffect, useRef, useState } from "react";
import { closeCustomIconManager } from "runtime/custom-icon-dialog-runtime";
import {
  ADD_CUSTOM_ICON_PACK,
  activateCustomIconPack,
  chooseCustomIconAssetDirectory,
  deleteCustomIconPack,
  listCustomIconPacks,
  type CustomIconPackSummary,
} from "runtime/custom-icon-runtime";
import { showApplicationConfirm } from "runtime/feedback-controller";
import { iconCopyTask } from "runtime/icon-copy-task";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationIconCopy, useApplicationSelector } from "state/react-store";

/** Renders CustomIconManagerDialog using its typed props and shared theme/component contracts; exposes group semantics. Icon copying is owned by the runtime task, independent of dialog visibility. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @returns React.ReactElement produced by the described calculation or render.
 * @remarks Assignments: openRef.current.
 */
export default function CustomIconManagerDialog(): React.ReactElement {
  const { t } = useTranslation();

  const open = useApplicationSelector(
    /** Reads state.ui.customIconManagerOpen for the React subscription without mutating the published snapshot. Inputs: state. Returns: boolean. */ (
      state,
    ) => state.ui.customIconManagerOpen,
  );
  const currentPack = useApplicationSelector(
    /** Reads state.user.settings.customIconPackId for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.user.settings.customIconPackId,
  );
  const [packs, setPacks] = useState<CustomIconPackSummary[]>([]);
  const [selection, setSelection] = useState(ADD_CUSTOM_ICON_PACK);
  const [nickname, setNickname] = useState("");
  const [mappingFile, setMappingFile] = useState<File | null>(null);
  const [assetDirectory, setAssetDirectory] = useState<FileSystemDirectoryHandle | null>(null);
  const copyTask = useApplicationIconCopy();
  const copying = copyTask?.status === "running";
  const progress = copyTask?.progress ?? null;
  const [localBusy, setBusy] = useState(false);
  const busy = localBusy || copying;
  const [error, setError] = useState("");
  const pending = useRef(false);
  const openRef = useRef(open);

  useEffect(
    /** Loads available packs for an idle open view, or restores the existing task without resetting its inputs. Returns: cleanup invalidating only the list request. */ () => {
      if (!open) return;
      if (copyTask) {
        if (copyTask.minimized) iconCopyTask.restore();
        return;
      }
      let current = true;
      const revision = getConnectionRevision();
      setBusy(true);
      setError("");
      setNickname("");
      setMappingFile(null);
      setAssetDirectory(null);
      void listCustomIconPacks()
        .then(
          /** Runs the promise then continuation; delegates to getConnectionRevision, items.some. Inputs: items. Returns: void; effect only. Guards: !current || revision !== getConnectionRevision(). */ (
            items,
          ) => {
            if (!current || revision !== getConnectionRevision()) return;
            setPacks(items);
            setSelection(
              currentPack &&
                items.some(
                  /** Runs the items.some; produces pack.id === currentPack. Inputs: pack. Returns: boolean. */ (
                    pack,
                  ) => pack.id === currentPack,
                )
                ? currentPack
                : ADD_CUSTOM_ICON_PACK,
            );
          },
        )
        .catch(
          /** Runs the promise catch continuation; delegates to getConnectionRevision, String. Inputs: reason. Returns: void; effect only. Guards: current && revision === getConnectionRevision(). */ (
            reason,
          ) => {
            if (current && revision === getConnectionRevision())
              setError(reason instanceof Error ? reason.message : String(reason));
          },
        )
        .finally(
          /** Runs the promise finally continuation; completes the local control-flow step. No arguments. Returns: void; effect only. Guards: current && !pending.current. */ () => {
            if (current && !pending.current) setBusy(false);
          },
        );
      return /** Runs the returned cleanup/subscription callback; updates current. No arguments. Returns: void; effect only. Updates: current. */ () => {
        current = false;
      };
    },
    [currentPack, open, copyTask],
  );

  useEffect(
    /** Tracks whether native picker/activation results still belong to this open view; copying is owned by its runtime task. Returns: cleanup callback. */ () => {
      openRef.current = open;
      return /** Invalidates only dialog-local asynchronous results; copying continues independently. Returns: void. */ () => {
        openRef.current = false;
      };
    },
    [open],
  );

  /** Serializes existing-pack activation or delegates new-pack copying to the background task controller.
   * @returns Completion promise; task failures remain in shared task state and activation failures remain inline.
   * @remarks Input is retained on failure. Minimizing changes visibility only; the runtime owns copying and cancellation. Successful existing-pack activation closes this captured open view.
   */
  const submit = async (): Promise<void> => {
    if (pending.current || busy) return;
    pending.current = true;
    const revision = getConnectionRevision();
    setBusy(true);
    setError("");
    try {
      if (selection !== ADD_CUSTOM_ICON_PACK) {
        await activateCustomIconPack(selection);
      } else {
        if (!mappingFile) throw new Error("Choose a JSON icon mapping file.");
        await iconCopyTask.start({ nickname, mappingFile, assetDirectory });
      }
      if (
        selection !== ADD_CUSTOM_ICON_PACK &&
        revision === getConnectionRevision() &&
        openRef.current
      )
        closeCustomIconManager();
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === "AbortError"))
        setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  const adding = selection === ADD_CUSTOM_ICON_PACK;
  const selectedPack = packs.find(
    /** Runs the packs.find; produces pack.id === selection. Inputs: pack. Returns: boolean. */ (
      pack,
    ) => pack.id === selection,
  );

  /** Opens the native source picker with a duplicate-action guard and publishes its selection only into the same open workspace dialog.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on pending.current || busy; revision !== getConnectionRevision() || !openRef.current; !(reason instanceof DOMException && reason.name === "AbortError"). Awaited work: chooseCustomIconAssetDirectory(). Assignments: pending.current.
   */
  const chooseAssetDirectory = async (): Promise<void> => {
    if (pending.current || busy) return;
    pending.current = true;
    setBusy(true);
    const revision = getConnectionRevision();
    try {
      const directory = await chooseCustomIconAssetDirectory();
      if (revision !== getConnectionRevision() || !openRef.current) return;
      setAssetDirectory(directory);
      setError("");
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === "AbortError"))
        setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  /** Obtains explicit deletion confirmation, deletes from the captured workspace and reloads available packs. Failed or stale deletion cannot switch a replacement workspace’s selection.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on !selectedPack || pending.current || busy; !confirmed; revision !== getConnectionRevision() || !openRef.current. Awaited work: showApplicationConfirm({ title: "Delete custom icon pack?", message: `Delete '${selectedP…; deleteCustomIconPack(selectedPack.id, revision); listCustomIconPacks(). Assignments: pending.current.
   */
  const deleteSelectedPack = async (): Promise<void> => {
    if (!selectedPack || pending.current || busy) return;
    pending.current = true;
    setBusy(true);
    const revision = getConnectionRevision();
    const confirmed = await showApplicationConfirm({
      title: t("ui.delete.custom.icon.pack"),
      message: `Delete '${selectedPack.label}' and its copied icon assets from this workspace?${selection === currentPack ? " The worktree will switch to the Lucide preset. Save User Settings to persist the preference." : ""}`,
      confirmLabel: "Delete icon pack",
      confirmIcon: "trash",
    });
    if (!confirmed) {
      pending.current = false;
      setBusy(false);
      return;
    }
    setBusy(true);
    setError("");
    try {
      await deleteCustomIconPack(selectedPack.id, revision);
      if (revision !== getConnectionRevision() || !openRef.current) return;
      setSelection(ADD_CUSTOM_ICON_PACK);
      const remaining = await listCustomIconPacks();
      if (revision !== getConnectionRevision() || !openRef.current) return;
      setPacks(remaining);
      setSelection(ADD_CUSTOM_ICON_PACK);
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
        /** Runs the onOpenChange event/render callback; delegates to closeCustomIconManager. Inputs: next. Returns: void; effect only. Guards: !next && !busy. */ (
          next,
        ) => {
          if (!next) {
            if (copying) iconCopyTask.minimize();
            else if (!busy) {
              iconCopyTask.dismiss();
              closeCustomIconManager();
            }
          }
        }
      }
      title={t("ui.manage.custom.icons")}
      closeIcon={copying ? <Icon name="minimize" size={16} /> : undefined}
      closeLabel={copying ? t("ui.minimize.icon.copying") : t("ui.close.dialog")}
      closeOnBackdrop={!copying}
      description={t(
        "ui.activate.a.workspace.icon.pack.or.copy.a.new.portable.mapping.and.its.assets.int",
      )}
      initialFocus="close"
      size="medium"
      height="tall"
      bodyClassName={styles.dialogBody}
    >
      <div className={styles.body}>
        {error || copyTask?.message ? (
          <StatusMessage
            tone={copyTask?.status === "cancelled" ? "warning" : "error"}
            live="assertive"
          >
            {error || copyTask?.message}
          </StatusMessage>
        ) : null}
        <Field labelBehavior="caption" label={t("ui.icon.pack")}>
          {
            /** Runs the local callback; produces <Select id={controlId} options={[{ value: ADD_CUSTOM_ICON_PACK, label: "+ Add new icon pack" }, ...packs.map((pack) => ({ value: pack.id, label: pack.label }))…. Inputs: props. Returns: Element. */ ({
              controlId,
              labelId,
            }) => (
              <Select
                id={controlId}
                options={[
                  { value: ADD_CUSTOM_ICON_PACK, label: t("ui.add.new.icon.pack") },
                  ...packs.map(
                    /** Runs the packs.map; produces ({ value: pack.id, label: pack.label }). Inputs: pack. Returns: { value: string; label: string; }. */ (
                      pack,
                    ) => ({ value: pack.id, label: pack.label }),
                  ),
                ]}
                value={selection}
                disabled={busy}
                aria-labelledby={labelId}
                onValueChange={
                  /** Handles onValueChange for the owning control through the supplied state/callback contract. Inputs: value. Returns: void; effect only. */ (
                    value,
                  ) => setSelection(value ?? ADD_CUSTOM_ICON_PACK)
                }
                label={t("ui.custom.icon.pack")}
              />
            )
          }
        </Field>
        <Card tone="subtle" padding="compact" className={styles.summary}>
          <div>
            <strong>
              {adding
                ? t("ui.new.portable.icon.pack")
                : (selectedPack?.label ?? t("ui.select.an.icon.pack"))}
            </strong>
            <span>
              {adding
                ? t("ui.complete.the.fields.below.to.add.it.to.this.workspace")
                : t("ui.saved.fields.remain.visible.for.a.consistent.layout")}
            </span>
          </div>
          <Badge
            tone={adding ? "primary" : selection === currentPack ? "success" : "muted"}
            size="compact"
          >
            {adding
              ? t("ui.new")
              : selection === currentPack
                ? t("ui.currently.active")
                : t("ui.ready.to.activate")}
          </Badge>
        </Card>
        <div
          className={styles.fields}
          role="group"
          aria-label={t("ui.new.icon.pack.fields")}
          aria-disabled={!adding || undefined}
        >
          <Field
            label={t("ui.icon.mapping.json")}
            description={
              mappingFile
                ? t("ui.selected.value", { p0: mappingFile.name })
                : t("ui.choose.the.json.mapping.that.defines.the.folder.file.and.extension.icons")
            }
          >
            {
              /** Runs the local callback; produces <FileInput {...controlProps} accept=".json,application/json" label="Choose mapping" disabled={!adding || busy} onFilesChange={(f…. Inputs: props. Returns: Element. */ ({
                controlProps,
              }) => (
                <FileInput
                  {...controlProps}
                  accept=".json,application/json"
                  label={t("ui.choose.mapping")}
                  disabled={!adding || busy}
                  onFilesChange={
                    /** Handles onFilesChange for the owning control through the supplied state/callback contract. Inputs: files. Returns: void; effect only. */ (
                      files,
                    ) => setMappingFile(files?.[0] ?? null)
                  }
                />
              )
            }
          </Field>
          <Field
            kind="group"
            label={t("ui.icon.asset.directory")}
            description={t(
              "ui.choose.the.directory.containing.the.image.files.referenced.by.the.mapping",
            )}
          >
            <div className={styles.directory}>
              <Button
                variant="secondary"
                disabled={!adding || busy}
                onClick={
                  /** Runs the onClick event/render callback; produces void chooseAssetDirectory(). No arguments. Returns: undefined. */ () =>
                    void chooseAssetDirectory()
                }
              >
                {t("ui.choose.directory")}
              </Button>
              <span>{assetDirectory?.name ?? t("ui.no.directory.selected")}</span>
            </div>
          </Field>
          <Field
            label={t("ui.pack.nickname")}
            description={t("ui.shown.in.the.icon.pack.selector")}
          >
            {
              /** Runs the local callback; produces <Input id={controlId} value={nickname} disabled={!adding || busy} aria-describedby={describedBy} onChange={(event) => setNickname(event.currentTarget.value)} p…. Inputs: props. Returns: Element. */ ({
                controlId,
                describedBy,
              }) => (
                <Input
                  id={controlId}
                  value={nickname}
                  disabled={!adding || busy}
                  aria-describedby={describedBy}
                  onChange={
                    /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => setNickname(event.currentTarget.value)
                  }
                  placeholder={t("ui.my.workspace.icons")}
                />
              )
            }
          </Field>
        </div>
        <div className={styles.progressSlot}>
          {copying && progress ? <IconCopyProgress progress={progress} /> : null}
        </div>
        <div className={styles.actions}>
          {!adding && selectedPack ? (
            <Button
              className={styles.deleteButton}
              variant="danger"
              startIcon={<Icon name="trash" size={16} />}
              disabled={busy}
              onClick={
                /** Runs the onClick event/render callback; produces void deleteSelectedPack(). No arguments. Returns: undefined. */ () =>
                  void deleteSelectedPack()
              }
            >
              {t("ui.delete.icon.pack")}
            </Button>
          ) : null}
          <Button
            disabled={copying ? copyTask.cancelRequested || progress?.phase === "activating" : busy}
            onClick={
              /** Runs the onClick event/render callback; requests copy cancellation or closes the idle dialog. No arguments. Returns: void; effect only. */ () => {
                if (copying) iconCopyTask.cancel();
                else {
                  iconCopyTask.dismiss();
                  closeCustomIconManager();
                }
              }
            }
          >
            {copying
              ? copyTask.cancelRequested
                ? t("ui.cancelling")
                : t("ui.cancel.copy")
              : t("ui.cancel")}
          </Button>
          <Button
            variant="primary"
            loading={busy}
            loadingLabel={adding ? t("ui.copying.pack") : t("ui.activating.pack")}
            disabled={adding && !mappingFile}
            onClick={
              /** Runs the onClick event/render callback; produces void submit(). No arguments. Returns: undefined. */ () =>
                void submit()
            }
          >
            {adding ? t("ui.copy.icon.pack") : t("ui.activate.pack")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
