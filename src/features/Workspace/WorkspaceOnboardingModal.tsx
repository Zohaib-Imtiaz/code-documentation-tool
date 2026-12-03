import Button from "components/Button/Button";
import Card from "components/Card/Card";
import Checkbox from "components/Checkbox/Checkbox";
import Dialog from "components/Dialog/Dialog";
import Field from "components/Field/Field";
import Icon from "components/Icon/Icon";
import Input from "components/Input/Input";
import styles from "features/Workspace/WorkspaceDialogs.module.css";
import type { Props } from "features/Workspace/WorkspaceOnboardingModal.d";
import { useEffect, useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

/** Renders WorkspaceOnboardingModal using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed Props fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function WorkspaceOnboardingModal({
  open,
  detail,
  onClose,
  onSettingsChange,
  onChoose,
}: Props): React.ReactElement {
  const { t } = useTranslation();

  const [scanExcludes, setScanExcludes] = useState("");
  const [parseGitignore, setParseGitignore] = useState(true);
  const [busy, setBusy] = useState(false);
  useEffect(
    /** Runs the lifecycle effect; completes the local control-flow step. No arguments. Returns: void; effect only. Guards: !detail. */ () => {
      if (!detail) return;
      setScanExcludes(detail.scanExcludes);
      setParseGitignore(detail.parseGitignore);
    },
    [detail],
  );

  /** Implements choose within features/Workspace/WorkspaceOnboardingModal; delegates to onSettingsChange, onChoose.
   * @param option Typed option input.
   * @returns Promise of void; rejection follows the stated failure/guard contract.
   * @remarks Awaited work: onChoose(option).
   */
  const choose = async (option: "scan" | "blank" | "sample"): Promise<void> => {
    setBusy(true);
    try {
      onSettingsChange({ scanExcludes, parseGitignore });
      await onChoose(option);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open && Boolean(detail)}
      onOpenChange={
        /** Runs the onOpenChange event/render callback; delegates to onClose. Inputs: next. Returns: void; effect only. Guards: !next && !busy. */ (
          next,
        ) => {
          if (!next && !busy) onClose();
        }
      }
      title={t("ui.initialize.workspace.setup")}
      description={t("ui.choose.how.the.connected.directory.should.become.a.workspace")}
      initialFocus="close"
    >
      <div className={styles.body}>
        <p className={styles.intro}>
          {t("ui.connected.to")} <strong>{detail?.directoryName}</strong>.
        </p>
        <div className={styles.options}>
          <Card
            as="button"
            tone="subtle"
            padding="compact"
            interactive
            className={styles.option}
            type="button"
            disabled={busy}
            onClick={
              /** Runs the onClick event/render callback; produces void choose("scan"). No arguments. Returns: undefined. */ () =>
                void choose("scan")
            }
          >
            <span className={styles.optionTitle}>
              <Icon name="search" />
              {t("ui.scan.auto.build.directory.tree")}
            </span>
            <span className={styles.optionDescription}>
              {t("ui.scan.disk.files.parse.gitignore.and.apply.the.configured.exclusions")}
            </span>
          </Card>
          <Card tone="subtle" padding="compact" className={styles.settings}>
            <Field
              label={t("ui.exclude.patterns")}
              description={t("ui.comma.separated.folder.or.file.names")}
            >
              {
                /** Runs the local callback; produces <Input {...controlProps} value={scanExcludes} onChange={(event) => setScanExcludes(event.currentTarget.value)} onBlur={() => onSettingsChange({ scanExcludes, p…. Inputs: props. Returns: Element. */ ({
                  controlProps,
                }) => (
                  <Input
                    {...controlProps}
                    value={scanExcludes}
                    onChange={
                      /** Handles onChange for the owning control by capturing the input value before updating state. Inputs: event. Returns: void; effect only. */ (
                        event,
                      ) => setScanExcludes(event.currentTarget.value)
                    }
                    onBlur={
                      /** Runs the onBlur event/render callback; produces onSettingsChange({ scanExcludes, parseGitignore }). No arguments. Returns: void; effect only. */ () =>
                        onSettingsChange({ scanExcludes, parseGitignore })
                    }
                  />
                )
              }
            </Field>
            <Checkbox
              label={t("ui.automatically.parse.gitignore")}
              checked={parseGitignore}
              onChange={
                /** Runs the onChange event/render callback; delegates to onSettingsChange. Inputs: event. Returns: void; effect only. */ (
                  event,
                ) => {
                  const value = event.currentTarget.checked;
                  setParseGitignore(value);
                  onSettingsChange({ scanExcludes, parseGitignore: value });
                }
              }
            />
          </Card>
          <Card
            as="button"
            tone="subtle"
            padding="compact"
            interactive
            className={styles.option}
            type="button"
            disabled={busy}
            onClick={
              /** Runs the onClick event/render callback; produces void choose("blank"). No arguments. Returns: undefined. */ () =>
                void choose("blank")
            }
          >
            <span className={styles.optionTitle}>
              <Icon name="folder" />
              {t("ui.blank.workspace.structure")}
            </span>
            <span className={styles.optionDescription}>
              {t("ui.create.only.the.root.folder.for.manual.modeling")}
            </span>
          </Card>
          <Card
            as="button"
            tone="subtle"
            padding="compact"
            interactive
            className={styles.option}
            type="button"
            disabled={busy}
            onClick={
              /** Runs the onClick event/render callback; produces void choose("sample"). No arguments. Returns: undefined. */ () =>
                void choose("sample")
            }
          >
            <span className={styles.optionTitle}>
              <Icon name="zap" />
              {t("ui.load.sample.monorepo.template")}
            </span>
            <span className={styles.optionDescription}>
              {t("ui.explore.the.complete.experience.with.a.representative.project")}
            </span>
          </Card>
        </div>
        <div className={styles.actions}>
          <Button onClick={onClose} disabled={busy}>
            {t("ui.cancel")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
