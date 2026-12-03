import AppErrorBoundary from "app/AppErrorBoundary";
import ApplicationFeedbackDialog from "app/ApplicationFeedbackDialog";
import ApplicationActivityLog from "features/ActivityLog/ApplicationActivityLog";
import BackgroundTasks from "features/BackgroundTasks/BackgroundTasks";
import Header from "features/Header/Header";
import IconCopyReadyDialog from "features/IconCopyTask/IconCopyReadyDialog";
import IconCopySnackbar from "features/IconCopyTask/IconCopySnackbar";
import Toolbar from "features/Toolbar/Toolbar";
import Workspace from "features/Workspace/Workspace";
import WorkspaceOnboardingModal from "features/Workspace/WorkspaceOnboardingModal";
import WorkspaceRescanModal from "features/Workspace/WorkspaceRescanModal";
import { lazy, Suspense, useEffect, useState } from "react";
import { showApplicationNotice } from "runtime/feedback-controller";
import { initializeSettings, toggleTheme } from "runtime/settings-runtime";
import { getWorkspaceRuntime } from "runtime/workspace-runtime";
import { useApplicationSelector } from "state/react-store";

const CustomIconManagerDialog = lazy(
  /** Loads optional icon-pack editing only when its dialog is opened. Returns: the existing manager component. */ () =>
    import("features/Toolbar/CustomIconManagerDialog"),
);
const TagManagerDialog = lazy(
  /** Loads rule editing/confirmation only when the manager is opened, retaining the existing application bundle budget. Returns: tag manager module. */ () =>
    import("features/Toolbar/TagManagerDialog"),
);

/** Renders App using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function App(): React.ReactElement {
  const onboarding = useApplicationSelector(
    /** Reads state.workspace.onboarding for the React subscription without mutating the published snapshot. Inputs: state. Returns: WorkspaceOnboardingState | null. */ (
      state,
    ) => state.workspace.onboarding,
  );
  const rescan = useApplicationSelector(
    /** Reads state.workspace.rescan for the React subscription without mutating the published snapshot. Inputs: state. Returns: WorkspaceRescanState | null. */ (
      state,
    ) => state.workspace.rescan,
  );
  const tagManagerOpen = useApplicationSelector(
    /** Reads only optional rule-editor visibility. Inputs: state. Returns: manager-open flag. */ (
      state,
    ) => state.ui.tagManagerOpen,
  );
  const customIconManagerOpen = useApplicationSelector(
    /** Reads the visibility of optional icon-pack editing without subscribing to copy progress. Inputs: state. Returns: manager-open flag. */ (
      state,
    ) => state.ui.customIconManagerOpen,
  );
  const [customIconManagerMounted, setCustomIconManagerMounted] = useState(customIconManagerOpen);
  if (customIconManagerOpen && !customIconManagerMounted) setCustomIconManagerMounted(true);
  const workspace = getWorkspaceRuntime();

  useEffect(
    /** Runs the lifecycle effect; delegates to initializeSettings().catch, initializeSettings. No arguments. Returns: void; effect only. */ () => {
      void initializeSettings().catch(
        /** Runs the promise catch continuation; produces showApplicationNotice({ title: "Settings could not be loaded", message: reason instanceof Error ? reason.message : String(reason), }). Inputs: reason. Returns: void; effect only. */ (
          reason,
        ) =>
          showApplicationNotice({
            title: "Settings could not be loaded",
            message: reason instanceof Error ? reason.message : String(reason),
          }),
      );
    },
    [],
  );

  return (
    <>
      <Header
        onConnectWorkspace={
          /** Runs the onConnectWorkspace event/render callback; produces workspace.connectWorkspace(). No arguments. Returns: Promise<void>. */ () =>
            workspace.connectWorkspace()
        }
        onRescanWorkspace={
          /** Runs the onRescanWorkspace event/render callback; produces workspace.rescanWorkspace(). No arguments. Returns: Promise<void>. */ () =>
            workspace.rescanWorkspace()
        }
        onToggleTheme={toggleTheme}
      />
      <Toolbar />
      <BackgroundTasks />
      <AppErrorBoundary scope="Workspace and details">
        <Workspace
          onConnectWorkspace={
            /** Runs the onConnectWorkspace event/render callback; delegates to workspace.connectWorkspace. No arguments. Returns: void; effect only. */ () => {
              void workspace.connectWorkspace();
            }
          }
          onLoadSampleProject={
            /** Runs the onLoadSampleProject event/render callback; delegates to workspace.loadSampleProject. No arguments. Returns: void; effect only. */ () => {
              void workspace.loadSampleProject();
            }
          }
        />
      </AppErrorBoundary>
      <WorkspaceOnboardingModal
        open={onboarding !== null}
        detail={onboarding}
        onClose={workspace.closeOnboarding}
        onSettingsChange={workspace.syncOnboardingScanSettings}
        onChoose={workspace.chooseOnboardingOption}
      />
      <WorkspaceRescanModal
        open={rescan !== null}
        detail={rescan}
        onClose={workspace.closeRescan}
        onRebuild={workspace.rebuildScanFromModal}
        onApply={workspace.applyRescanChanges}
      />
      <Suspense fallback={null}>
        {customIconManagerMounted ? <CustomIconManagerDialog /> : null}
      </Suspense>
      <IconCopySnackbar />
      <IconCopyReadyDialog />
      <Suspense fallback={null}>{tagManagerOpen ? <TagManagerDialog /> : null}</Suspense>
      <ApplicationFeedbackDialog />
      <AppErrorBoundary scope="Activity log">
        <ApplicationActivityLog />
      </AppErrorBoundary>
    </>
  );
}
