import Button from "components/Button/Button";
import ApplicationActivityLog from "features/ActivityLog/ApplicationActivityLog";
import Details from "features/Details/Details";
import DocumentationQueue from "features/Documentation/DocumentationQueue";
import AddNodeDialog from "features/Header/AddNodeDialog";
import Header from "features/Header/Header";
import SaveVersionDialog from "features/Header/SaveVersionDialog";
import UserSettingsDialog from "features/Header/UserSettingsDialog";
import VersionHistoryDialog from "features/Header/VersionHistoryDialog";
import TagManagerDialog from "features/Toolbar/TagManagerDialog";
import Toolbar from "features/Toolbar/Toolbar";
import WorkspaceOnboardingModal from "features/Workspace/WorkspaceOnboardingModal";
import WorkspaceRescanModal from "features/Workspace/WorkspaceRescanModal";
import WorkspaceFiltersDialog from "features/WorkspaceFilters/WorkspaceFiltersDialog";
import WorkspaceTree from "features/WorkspaceTree/WorkspaceTree";
import type { FeaturePreviewProps } from "playground/features/feature-lab.d";
import styles from "playground/features/FeaturePlaygroundPage.module.css";
import { useState } from "react";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationStore } from "state/react-store";

/** Mounts only the chosen production feature with fixture-owned state and commands.
 * @param props Selected feature, scoped store, adapters and local event logger.
 * @returns A single feature preview. Dialog features open from an explicit trigger; no application shell is mounted.
 */
export default function FeaturePreview({
  name,
  store,
  commands,
  log,
  onToggleTheme,
}: FeaturePreviewProps): React.ReactElement {
  const { t } = useTranslation();

  const state = useApplicationStore();
  const [open, setOpen] = useState(false);
  const [treeElement, setTreeElement] = useState<HTMLDivElement | null>(null);
  const snapshot = commands.header.getSnapshot();
  /** Closes only this preview's local dialog. Returns: void. */
  const close = (): void => setOpen(false);
  const opener = (
    <Button
      variant="secondary"
      onClick={
        /** Opens the selected dialog feature without changing other feature state. Returns: void. */ () =>
          setOpen(true)
      }
    >
      {t("ui.open")} {name}
    </Button>
  );
  switch (name) {
    case "Header":
      return (
        <Header
          headingLevel={2}
          commands={commands.header}
          userSettingsCommands={commands.settings}
          onNotice={
            /** Records a feature-owned notice without invoking global feedback. Inputs: notice. Returns: void. */ (
              notice,
            ) => log(`${notice.title}: ${notice.message}`)
          }
          onConnectWorkspace={
            /** Records a connection intent without opening a native directory picker. Returns: void. */ () =>
              log("Connect workspace requested")
          }
          onRescanWorkspace={
            /** Records a synchronization intent without reading disk. Returns: void. */ () =>
              log("Resync requested")
          }
          onToggleTheme={onToggleTheme}
        />
      );
    case "Toolbar":
      return <Toolbar commands={commands.toolbar} />;
    case "Worktree":
      return (
        <div
          ref={setTreeElement}
          role="tree"
          tabIndex={0}
          aria-label={t("ui.isolated.workspace.tree")}
          className={styles.tree}
        >
          {treeElement ? (
            <WorkspaceTree scrollContainer={treeElement} commands={commands.tree} />
          ) : null}
        </div>
      );
    case "Node Details":
      return (
        <Details
          commands={commands.details}
          onConnectWorkspace={
            /** Records a fixture connection request. Returns: void. */ () =>
              log("Connect workspace requested")
          }
          onLoadSampleProject={
            /** Loads only this details fixture. Returns: void. */ () => {
              void commands.header.loadSampleProject();
            }
          }
        />
      );
    case "Filters":
      return (
        <>
          {opener}
          <WorkspaceFiltersDialog
            open={open}
            query={state.filters.query}
            onOpenChange={setOpen}
            onApply={commands.toolbar.applySearch}
          />
        </>
      );
    case "Add Node":
      return (
        <>
          {opener}
          <AddNodeDialog
            open={open}
            snapshot={snapshot}
            onClose={close}
            onSubmit={commands.header.addNode}
          />
        </>
      );
    case "Version History":
      return (
        <>
          {opener}
          <VersionHistoryDialog
            open={open}
            snapshot={snapshot}
            onClose={close}
            onLoadVersion={commands.header.loadVersion}
          />
        </>
      );
    case "Save Version":
      return (
        <>
          {opener}
          <SaveVersionDialog
            open={open}
            onClose={close}
            onSubmit={
              /** Saves a fixture version without returning the snapshot through this dialog's void contract. Inputs: notes. Returns: completion promise. */ async (
                input,
              ) => {
                await commands.header.saveVersion(input);
              }
            }
          />
        </>
      );
    case "User Settings":
      return (
        <>
          {opener}
          <UserSettingsDialog open={open} onClose={close} commands={commands.settings} />
        </>
      );
    case "Manage Tags":
      return (
        <>
          <Button
            variant="secondary"
            onClick={
              /** Opens only the fixture tag manager. Returns: void. */ () =>
                store.setState(
                  /** Preserves all fixture data and sets manager visibility. Inputs: state. Returns: state. */ (
                    current,
                  ) => ({ ...current, ui: { ...current.ui, tagManagerOpen: true } }),
                )
            }
          >
            {t("ui.open.manage.tags")}
          </Button>
          <TagManagerDialog commands={commands.tags} />
        </>
      );
    case "Documentation Queue":
      return (
        <>
          <Button
            variant="secondary"
            onClick={
              /** Opens only the fixture queue. Returns: void. */ () =>
                store.setState(
                  /** Starts queue visibility while keeping its stable item order. Inputs: state. Returns: state. */ (
                    current,
                  ) => ({
                    ...current,
                    documentation: {
                      ...current.documentation,
                      queue: { ...current.documentation.queue, open: true },
                    },
                  }),
                )
            }
          >
            {t("ui.open.documentation.queue")}
          </Button>
          <DocumentationQueue
            commands={commands.queue}
            onOpenItem={
              /** Selects an item in the fixture tree and logs the request. Inputs: path. Returns: void. */ (
                path,
              ) => commands.tree.selectNode?.(path)
            }
          />
        </>
      );
    case "Activity Log":
      return <ApplicationActivityLog />;
    case "Workspace Connect":
      return (
        <>
          {opener}
          <WorkspaceOnboardingModal
            open={open}
            detail={{
              directoryName: "playground",
              scanExcludes: state.workspace.configuration.scanExcludes,
              parseGitignore: state.workspace.configuration.parseGitignore,
            }}
            onClose={close}
            onSettingsChange={
              /** Captures scan options in fixture state. Inputs: scan settings. Returns: void. */ (
                settings,
              ) =>
                store.setState(
                  /** Updates only fixture scan policy. Inputs: state. Returns: state. */ (
                    current,
                  ) => ({
                    ...current,
                    workspace: {
                      ...current.workspace,
                      configuration: { ...current.workspace.configuration, ...settings },
                    },
                  }),
                )
            }
            onChoose={
              /** Records the chosen onboarding behavior and closes the isolated dialog. Inputs: choice. Returns: void. */ (
                choice,
              ) => {
                log(`Workspace initialization: ${choice}`);
                close();
              }
            }
          />
        </>
      );
    case "Workspace Sync":
      return (
        <>
          {opener}
          <WorkspaceRescanModal
            open={open}
            detail={{
              scanExcludes: state.workspace.configuration.scanExcludes,
              parseGitignore: state.workspace.configuration.parseGitignore,
              diff: {
                added: ["playground/src/new.ts"],
                removed: ["playground/src/obsolete.ts"],
                moved: [],
                typeChanged: [],
              },
            }}
            onClose={close}
            onRebuild={
              /** Records a rescan with the configured ignore policy. Inputs: settings. Returns: void. */ (
                settings,
              ) =>
                log(
                  `Rescan: ${settings.scanExcludes}; parse .gitignore: ${settings.parseGitignore}`,
                )
            }
            onApply={
              /** Records fixture synchronization intent and closes the dialog. Returns: void. */ () => {
                log("Applied workspace sync");
                close();
              }
            }
          />
        </>
      );
  }
}
