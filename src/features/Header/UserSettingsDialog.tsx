import Avatar from "components/Avatar/Avatar";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Checkbox from "components/Checkbox/Checkbox";
import Dialog from "components/Dialog/Dialog";
import Field from "components/Field/Field";
import Input from "components/Input/Input";
import Select from "components/Select/Select";
import StatusMessage from "components/StatusMessage/StatusMessage";
import { LANGUAGE_OPTIONS, normalizeLanguage } from "core/Localization/language-options";
import type { LanguageCode } from "core/Localization/Localization.d";
import styles from "features/Header/Header.module.css";
import UserPreferenceComparison from "features/Header/UserPreferenceComparison";
import type { UserSettingsDialogProps } from "features/Header/UserSettingsDialog.d";
import { getConnectedVersionsDirectory } from "filesystem/browser-filesystem";
import { useEffect, useRef, useState } from "react";
import { ensureActiveCustomIconPack } from "runtime/custom-icon-runtime";
import { setLanguage } from "runtime/language-runtime";
import {
  refreshSavedUserProfile,
  saveUserSettings,
  setRuleDeletionConfirmation,
  switchUser as switchActiveUser,
} from "runtime/settings-runtime";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

/** Renders UserSettingsDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed UserSettingsDialogProps fields; defaults are specified in the destructured signature.
 * @returns A comparison of applied/saved preferences with independent User ID editing; background preference updates never erase typed IDs.
 */
export default function UserSettingsDialog({
  open,
  onClose,
  commands,
}: UserSettingsDialogProps): React.ReactElement {
  const { t, source } = useTranslation();

  const settings = useApplicationSelector(
    /** Reads state.user.settings for the React subscription without mutating the published snapshot. Inputs: state. Returns: UserSettings. */ (
      state,
    ) => state.user.settings,
  );
  const preferences = useApplicationSelector(
    /** Reads state.ui.preferences for the React subscription without mutating the published snapshot. Inputs: state. Returns: { dirty: boolean; saving: boolean; error: string; }. */ (
      state,
    ) => state.ui.preferences,
  );
  const [requestedUserId, setRequestedUserId] = useState(settings.userId);
  const [editingUserId, setEditingUserId] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  useEffect(
    /** Refreshes actual saved values when opening the production dialog; injected fixtures retain their own persistence snapshots. Returns: void. */ () => {
      if (open && !commands) void refreshSavedUserProfile();
    },
    [open, commands],
  );
  useEffect(
    /** Runs the lifecycle effect; completes the local control-flow step. No arguments. Returns: void; effect only. Guards: open. */ () => {
      if (open) {
        setRequestedUserId(settings.userId);
        setEditingUserId(false);
        setError("");
      }
    },
    [open, settings.userId],
  );
  useEffect(
    /** Runs the lifecycle effect; delegates to requestAnimationFrame. No arguments. Returns: void; effect only. Guards: open && editingUserId. */ () => {
      if (open && editingUserId)
        requestAnimationFrame(
          /** Runs the requestAnimationFrame callback; delegates to inputRef.current?.focus, inputRef.current?.select. No arguments. Returns: void; effect only. */ () => {
            inputRef.current?.focus();
            inputRef.current?.select();
          },
        );
    },
    [editingUserId, open],
  );

  /** Explicitly saves the dialog’s active-user preferences once. Failed saves retain the draft and show an inline retry error; successful saves close the dialog.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Saves the currently applied settings through the injected command or production runtime; pending.current prevents duplicate submissions.
   */
  const save = async (): Promise<void> => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await (commands?.save ?? saveUserSettings)(settings);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  /** Loads and applies the owning user's language draft while keeping failures inside this dialog.
   * @param language Supported locale selected in the language control.
   * @returns Completion without saving preferences or touching another feature's feedback store.
   */
  const changeLanguage = async (language: LanguageCode): Promise<void> => {
    setError("");
    try {
      await (commands ? commands.setLanguage : setLanguage)?.(language);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  /** Switches to the requested profile without saving the outgoing draft, then restores custom icon assets. Failures stay visible in the settings dialog.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on pending.current; !requested. Awaited work: switchActiveUser(requested); ensureActiveCustomIconPack(). Assignments: pending.current.
   */
  const switchUser = async (): Promise<void> => {
    if (pending.current) return;
    const requested = requestedUserId.trim();
    if (!requested) {
      setError(t("ui.enter.a.user.id"));
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (commands) await commands.switchUser(requested);
      else {
        await switchActiveUser(requested);
        await ensureActiveCustomIconPack();
      }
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
      title={t("ui.user.settings")}
      description={t(
        "ui.theme.and.icon.changes.are.session.drafts.save.explicitly.to.browser.storage.and",
      )}
      initialFocus="close"
      size="medium"
      footer={
        <div className={styles.dialogActions}>
          <Button onClick={onClose} disabled={busy}>
            {t("ui.cancel")}
          </Button>
          {editingUserId ? (
            <Button
              variant="secondary"
              onClick={
                /** Runs the onClick event/render callback; produces void switchUser(). No arguments. Returns: undefined. */ () =>
                  void switchUser()
              }
              disabled={busy}
            >
              {t("ui.switch.user")}
            </Button>
          ) : null}
          <Button
            variant="primary"
            disabled={requestedUserId.trim() !== settings.userId}
            loading={busy}
            onClick={
              /** Runs the onClick event/render callback; produces void save(). No arguments. Returns: undefined. */ () =>
                void save()
            }
          >
            {t("ui.save.user.settings")}
          </Button>
        </div>
      }
    >
      <div className={styles.dialogBody}>
        <Card tone="subtle" padding="compact" className={styles.profileSummary}>
          <Avatar name={settings.userId || "User"} size="large" />
          <div>
            <strong>{settings.userId || t("ui.unnamed.user")}</strong>
            <div className={styles.versionMeta}>
              {(commands ? commands.hasWorkspacePersistence : getConnectedVersionsDirectory())
                ? t("ui.workspace.and.browser.persistence")
                : t("ui.browser.persistence")}
            </div>
          </div>
        </Card>
        <StatusMessage tone={preferences.dirty ? "warning" : "info"} live="polite">
          {preferences.dirty
            ? t("ui.preferences.have.unsaved.changes.save.user.settings.to.keep.them.after.reload")
            : preferences.savedProfile?.settings
              ? t("ui.applied.preferences.match.the.saved.profile")
              : preferences.savedProfile?.diskStatus === "error"
                ? t(
                    "ui.saved.settings.could.not.be.read.review.the.currently.applied.defaults.before.sa",
                  )
                : t("ui.no.settings.have.been.saved.for.this.user.yet")}
        </StatusMessage>
        {error || preferences.error ? (
          <StatusMessage tone="error" live="assertive">
            {source(error || preferences.error)}{" "}
            {t("ui.your.draft.is.retained.retry.save.user.settings")}
          </StatusMessage>
        ) : null}
        <Field
          labelBehavior="caption"
          label={t("settings.language")}
          description={t("settings.language.help")}
        >
          {
            /** Connects the caption and description to the language control without expanding the label's click target. Inputs: accessible control properties. Returns: the owning user's language Select. */ ({
              controlProps,
            }) => (
              <Select
                {...controlProps}
                label={t("settings.language")}
                value={settings.language ?? "en"}
                options={LANGUAGE_OPTIONS}
                disabled={busy || Boolean(commands && !commands.setLanguage)}
                onValueChange={
                  /** Applies only the owning user or fixture language draft. Inputs: locale. Returns: void; persistence remains explicit. */ (
                    value,
                  ) => {
                    void changeLanguage(normalizeLanguage(value));
                  }
                }
              />
            )
          }
        </Field>
        <UserPreferenceComparison settings={settings} profile={preferences.savedProfile} />
        <Checkbox
          label={t("ui.confirm.before.deleting.a.layer.or.content.tag.rule")}
          checked={settings.confirmRuleDeletion !== false}
          disabled={busy}
          onChange={
            /** Applies the user preference as a live draft; saving remains explicit. Inputs: checkbox event. Returns: void. */ (
              event,
            ) =>
              (commands?.setRuleDeletionConfirmation ?? setRuleDeletionConfirmation)(
                event.currentTarget.checked,
              )
          }
        />
        <Field
          label={t("ui.user.id")}
          description={t("ui.edit.and.switch.to.load.another.saved.profile")}
        >
          {
            /** Binds an independent requested User ID and its edit/lock control, retaining typed text across background preference updates. Inputs: accessible control bindings. Returns: input and edit button. */ ({
              controlProps,
            }) => (
              <div className={styles.actions}>
                <Input
                  ref={inputRef}
                  {...controlProps}
                  value={requestedUserId}
                  disabled={!editingUserId || busy}
                  onChange={
                    /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                      event,
                    ) => {
                      const userId = event.currentTarget.value;
                      setRequestedUserId(userId);
                    }
                  }
                />
                <Button
                  onClick={
                    /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                      setEditingUserId(
                        /** Computes the next EditingUserId state from !value; preserves unchanged fields through the returned value. Inputs: value. Returns: boolean. */ (
                          value,
                        ) => !value,
                      )
                  }
                  disabled={busy}
                >
                  {editingUserId ? t("ui.lock.user.id") : t("ui.edit.user.id")}
                </Button>
              </div>
            )
          }
        </Field>
      </div>
    </Dialog>
  );
}
