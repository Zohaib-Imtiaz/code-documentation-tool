import Button from "components/Button/Button";
import Dialog from "components/Dialog/Dialog";
import Icon from "components/Icon/Icon";
import StatusMessage from "components/StatusMessage/StatusMessage";
import type { WorkspaceConfiguration, WorkspaceRule } from "core/Workspace/Workspace";
import { withCompleteWorkspaceRules } from "core/Workspace/Workspace.configuration";
import { removeRuleDefinition } from "core/Workspace/Workspace.rule-draft";
import RuleDeletionDialog from "features/Toolbar/RuleDeletionDialog";
import type { RuleDeletionRequest } from "features/Toolbar/RuleDeletionDialog.d";
import type { TagKind, TagManagerDialogProps } from "features/Toolbar/TagManagerDialog.d";
import styles from "features/Toolbar/TagManagerDialog.module.css";
import { RuleColumn } from "features/Toolbar/TagRuleColumn";
import { useEffect, useRef, useState } from "react";
import { setRuleDeletionConfirmation } from "runtime/settings-runtime";
import {
  closeTagManager,
  saveTagsAndLayers,
  type TagManagerInput,
} from "runtime/tag-manager-runtime";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

/** Implements createDraft within features/Toolbar/TagManagerDialog; produces { layers: { ...complete.layers }, contentTags: { ...complete.contentTags }, layerRules: structuredClone(complete.layerRules), contentTagRules: structuredClone(….
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns TagManagerInput produced by the described calculation or render.
 */
function createDraft(configuration: WorkspaceConfiguration): TagManagerInput {
  const complete = withCompleteWorkspaceRules(configuration);
  return {
    layers: { ...complete.layers },
    contentTags: { ...complete.contentTags },
    layerRules: structuredClone(complete.layerRules),
    contentTagRules: structuredClone(complete.contentTagRules),
  };
}

/** Renders TagManagerDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Optional consumer-owned close and save commands; application defaults retain existing behavior.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function TagManagerDialog({
  commands,
}: TagManagerDialogProps = {}): React.ReactElement {
  const { t } = useTranslation();

  const close = commands?.close ?? closeTagManager;
  const save = commands?.save ?? saveTagsAndLayers;
  const open = useApplicationSelector(
    /** Reads state.ui.tagManagerOpen for the React subscription without mutating the published snapshot. Inputs: state. Returns: boolean. */ (
      state,
    ) => state.ui.tagManagerOpen,
  );
  const configuration = useApplicationSelector(
    /** Reads state.workspace.configuration for the React subscription without mutating the published snapshot. Inputs: state. Returns: WorkspaceConfiguration. */ (
      state,
    ) => state.workspace.configuration,
  );
  const [draft, setDraft] = useState<TagManagerInput>(
    /** Runs the useState callback; produces createDraft(configuration). No arguments. Returns: TagManagerInput. */ () =>
      createDraft(configuration),
  );
  const userId = useApplicationSelector(
    /** Captures the owner of deletion preferences. Inputs: state. Returns: active user id. */ (
      state,
    ) => state.user.userId,
  );
  const confirmDeletion = useApplicationSelector(
    /** Reads the applied confirmation preference, including older profiles' default. Inputs: state. Returns: enabled flag. */ (
      state,
    ) => state.user.settings.confirmRuleDeletion !== false,
  );
  const [removal, setRemoval] = useState<RuleDeletionRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState("");
  const wasOpen = useRef(false);

  useEffect(
    /** Runs the lifecycle effect; delegates to createDraft. No arguments. Returns: void; effect only. Guards: open && !wasOpen.current. Updates: wasOpen.current. */ () => {
      if (open && !wasOpen.current) {
        setDraft(createDraft(configuration));
        setError("");
        setBusy(false);
      }
      wasOpen.current = open;
    },
    [configuration, open],
  );

  if (removal && (!open || removal.userId !== userId || removal.configuration !== configuration))
    setRemoval(null);

  /** Requests deletion only after validating the draft, preserving the final layer and respecting this user's applied preference.
   * @param kind Definition column.
   * @param name Exact definition identity.
   * @returns No value; opens confirmation or removes from this dialog draft.
   */
  const requestRemoval = (kind: TagKind, name: string): void => {
    if (busy || removal) return;
    try {
      const next = removeRuleDefinition(draft, kind, name);
      setError("");
      if (confirmDeletion) setRemoval({ kind, name, userId, configuration });
      else setDraft(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  /** Applies an accepted request against the latest draft and only then applies an optional session preference.
   * @param suppress Whether future rule deletions for this user should omit the prompt.
   * @returns No value; never changes another user or a closed manager.
   */
  const confirmRemoval = (suppress: boolean): void => {
    if (
      !removal ||
      !open ||
      removal.userId !== userId ||
      removal.configuration !== configuration ||
      busy
    )
      return;
    try {
      setDraft(removeRuleDefinition(draft, removal.kind, removal.name));
      if (suppress) (commands?.setRuleDeletionConfirmation ?? setRuleDeletionConfirmation)(false);
      setRemoval(null);
      setError("");
    } catch (reason) {
      setRemoval(null);
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  /** Implements changeColumn within features/Toolbar/TagManagerDialog; completes the local control-flow step.
   * @param kind Typed kind input.
   * @param values Typed values input.
   * @param rules Typed rules input.
   * @returns No return value; applies the described interaction or side effect.
   */
  const changeColumn = (
    kind: TagKind,
    values: Record<string, string>,
    rules: Record<string, WorkspaceRule>,
  ): void => {
    setDraft(
      /** Computes the next Draft state from kind === "layer" ? { ...previous, layers: values, layerRules: rules } : { ...previous, contentTags: values, contentTagRules: rules }; preserves unchanged fields through the returned value. Inputs: previous. Returns: the projected value described above. */ (
        previous,
      ) =>
        kind === "layer"
          ? { ...previous, layers: values, layerRules: rules }
          : { ...previous, contentTags: values, contentTagRules: rules },
    );
  };

  /** Implements updateNodes within features/Toolbar/TagManagerDialog; delegates to Object.keys, saveTagsAndLayers, String.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Branches on pending.current; !Object.keys(draft.layers).length. Awaited work: saveTagsAndLayers(draft). Assignments: pending.current.
   */
  const updateNodes = async (): Promise<void> => {
    if (pending.current) return;
    if (!Object.keys(draft.layers).length) {
      setError(t("ui.at.least.one.architectural.layer.must.remain.available"));
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await save(draft);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={
          /** Runs the onOpenChange event/render callback; delegates to closeTagManager. Inputs: next. Returns: void; effect only. Guards: !next && !busy. */ (
            next,
          ) => {
            if (!next && !busy) close();
          }
        }
        title={t("ui.manage.architectural.layers.content.tags")}
        description={t(
          "ui.architectural.layers.describe.where.a.node.belongs.content.tags.describe.what.it",
        )}
        initialFocus="close"
        size="full"
        height="viewport"
        footer={
          <div className={styles.footer}>
            <Button onClick={close} disabled={busy}>
              {t("ui.close")}
            </Button>
            <Button
              variant="primary"
              startIcon={<Icon name="refresh" size={16} />}
              loading={busy}
              loadingLabel={t("ui.updating.nodes")}
              onClick={
                /** Runs the onClick event/render callback; produces void updateNodes(). No arguments. Returns: undefined. */ () =>
                  void updateNodes()
              }
            >
              {t("ui.update.nodes.from.rules")}
            </Button>
          </div>
        }
        bodyClassName={styles.dialogBody}
      >
        <div className={styles.body}>
          {error ? (
            <StatusMessage tone="error" live="assertive">
              {error}
            </StatusMessage>
          ) : null}
          <div className={styles.columns}>
            <RuleColumn
              key={open ? "open-layers" : "closed-layers"}
              kind="layer"
              title={t("ui.architectural.layers")}
              description={t("ui.each.worktree.node.resolves.to.one.layer")}
              values={draft.layers}
              rules={draft.layerRules}
              defaultColor="#3b82f6"
              onChange={
                /** Runs the onChange event/render callback; produces changeColumn("layer", values, rules). Inputs: values, rules. Returns: void; effect only. */ (
                  values,
                  rules,
                ) => changeColumn("layer", values, rules)
              }
              onError={setError}
              onRequestRemove={
                /** Requests deletion from this column without immediately mutating its draft. Inputs: name. Returns: void. */ (
                  name,
                ) => requestRemoval("layer", name)
              }
            />
            <RuleColumn
              key={open ? "open-content" : "closed-content"}
              kind="content"
              title={t("ui.content.tags")}
              description={t("ui.each.worktree.node.may.match.multiple.content.tags")}
              values={draft.contentTags}
              rules={draft.contentTagRules}
              defaultColor="#a855f7"
              onChange={
                /** Runs the onChange event/render callback; produces changeColumn("content", values, rules). Inputs: values, rules. Returns: void; effect only. */ (
                  values,
                  rules,
                ) => changeColumn("content", values, rules)
              }
              onError={setError}
              onRequestRemove={
                /** Requests deletion of a content tag through the shared confirmation. Inputs: name. Returns: void. */ (
                  name,
                ) => requestRemoval("content", name)
              }
            />
          </div>
          <StatusMessage tone="info" title={t("ui.rule.matching")}>
            {t("ui.names.support.exact.values.and.prefix.patterns.ending.in")} <code>*</code>
            {t("ui.such.as")} <code>{t("ui.config")}</code>
            {t(
              "ui.paths.use.case.insensitive.substring.matching.enter.extensions.without.the.dot.c",
            )}
          </StatusMessage>
        </div>
      </Dialog>
      {open && removal ? (
        <RuleDeletionDialog
          key={`${removal.userId}-${removal.kind}-${removal.name}`}
          request={removal}
          onCancel={
            /** Declines the request without changing the draft or confirmation preference. Returns: void. */ () =>
              setRemoval(null)
          }
          onConfirm={confirmRemoval}
        />
      ) : null}
    </>
  );
}
