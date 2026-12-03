import Icon from "components/Icon/Icon";

import Avatar from "components/Avatar/Avatar";

import Badge from "components/Badge/Badge";

import Button from "components/Button/Button";

import MenuButton from "components/MenuButton/MenuButton";

import AddNodeDialog from "features/Header/AddNodeDialog";

import type { HeaderProps } from "features/Header/Header.d";

import styles from "features/Header/Header.module.css";

import SaveVersionDialog from "features/Header/SaveVersionDialog";

import { lazy, Suspense } from "react";

import { useHeaderModel } from "features/Header/useHeaderModel";

const VersionHistoryDialog = lazy(
  /** Loads version-card/comparison presentation on demand while core version commands remain ready. Returns: version history module. */ () =>
    import("features/Header/VersionHistoryDialog"),
);
const UserSettingsDialog = lazy(
  /** Loads the optional user-settings surface only when it is opened. Returns: the settings component module. */ () =>
    import("features/Header/UserSettingsDialog"),
);

/** Renders Header from its typed model and shared component contracts.
 * @param props Consumer-owned values, callbacks and accessibility configuration.
 * @returns The existing semantic component layout with localized presentation.
 */
export default function Header(props: HeaderProps): React.ReactElement {
  const {
    onConnectWorkspace,
    onRescanWorkspace,
    onToggleTheme,
    userSettingsCommands,
    t,
    source,
    Title,
    userId,
    nodeCount,
    versionLabel,
    syncStatus,
    diskStatus,
    theme,
    preferences,
    workspaceBound,
    workspaceBusy,
    fileInputRef,
    preferredTargetPath,
    settingsOpen,
    setSettingsOpen,
    addNodeOpen,
    setAddNodeOpen,
    saveVersionOpen,
    setSaveVersionOpen,
    historyOpen,
    setHistoryOpen,
    snapshot,
    openAddNode,
    openVersions,
    run,
    submitAddNode,
    submitVersion,
    handleLoadVersion,
    importFile,
  } = useHeaderModel(props);

  return (
    <>
      <header className={styles.header}>
        <div className={styles.identity}>
          <div className={styles.titleRow}>
            <Title>{t("ui.directory.visualizer")}</Title>
          </div>
          <div className={styles.badges} role="group" aria-label={t("ui.workspace.status")}>
            <Badge id="node-count" tone="neutral" size="compact">
              {t("common.items", { count: nodeCount })}
            </Badge>
            <Badge id="version-badge" tone="primary" size="compact">
              {versionLabel}
            </Badge>
            <Badge
              id="sync-status-badge"
              tone={syncStatus.toLowerCase().includes("error") ? "danger" : "success"}
              size="compact"
            >
              {source(syncStatus)}
            </Badge>
            <Badge id="disk-status" tone={workspaceBound ? "success" : "muted"} size="compact">
              {source(diskStatus)}
            </Badge>
            {preferences.dirty ? (
              <Badge tone="warning" size="compact">
                {t("ui.preferences.unsaved")}
              </Badge>
            ) : null}
          </div>
        </div>

        <div className={`${styles.actions} actions`} data-react-managed-dropdowns="true">
          <Button
            id="user-status-badge"
            variant="text"
            className={styles.avatarAction}
            startIcon={<Avatar name={userId} size="small" decorative />}
            onClick={
              /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setSettingsOpen(true)
            }
            aria-label={t("ui.open.user.settings.for.value", { p0: userId })}
          >
            {userId}
          </Button>
          <MenuButton
            variant="default"
            startIcon={<Icon name="refresh" />}
            label={t("ui.workspace.sync")}
            items={[
              {
                id: "connect",
                icon: <Icon name="folder" />,
                label: t("ui.connect.workspace.disk"),
                disabled: workspaceBusy,
                /** Implements onSelect within features/Header/Header; delegates to run. No arguments. Returns: void; effect only. */ onSelect:
                  () => {
                    void run(
                      /** Runs the run callback; produces onConnectWorkspace(). No arguments. Returns: void | Promise<void>. */ () =>
                        onConnectWorkspace(),
                    );
                  },
              },
              {
                id: "rescan",
                icon: <Icon name="refresh" />,
                label: t("ui.rescan.sync"),
                disabled: !workspaceBound,
                /** Implements onSelect within features/Header/Header; delegates to run. No arguments. Returns: void; effect only. */ onSelect:
                  () => {
                    void run(
                      /** Runs the run callback; produces onRescanWorkspace(). No arguments. Returns: void | Promise<void>. */ () =>
                        onRescanWorkspace(),
                    );
                  },
              },
            ]}
          />
          <Button
            startIcon={<Icon name="zap" />}
            disabled={workspaceBusy}
            onClick={
              /** Runs the onClick event/render callback; produces void run((commands) => commands.loadSampleProject()). No arguments. Returns: undefined. */ () =>
                void run(
                  /** Runs the run callback; produces commands.loadSampleProject(). Inputs: commands. Returns: void | Promise<void>. */ (
                    commands,
                  ) => commands.loadSampleProject(),
                )
            }
          >
            {t("ui.load.sample.project")}
          </Button>
          <Button
            id="theme-btn"
            startIcon={<Icon name={theme === "light" ? "moon" : "sun"} />}
            onClick={
              /** Runs the onClick event/render callback; produces void run(() => onToggleTheme()). No arguments. Returns: undefined. */ () =>
                void run(
                  /** Runs the run callback; produces onToggleTheme(). No arguments. Returns: void | Promise<void>. */ () =>
                    onToggleTheme(),
                )
            }
            aria-label={
              theme === "light" ? t("ui.switch.to.dark.theme") : t("ui.switch.to.light.theme")
            }
          >
            {theme === "light" ? t("ui.dark") : t("ui.light")}
          </Button>
          <MenuButton
            variant="success"
            startIcon={<Icon name="history" />}
            label={t("ui.version.management")}
            items={[
              {
                id: "history",
                icon: <Icon name="history" />,
                label: t("ui.version.history"),
                disabled: workspaceBusy,
                /** Implements onSelect within features/Header/Header; produces openVersions("history"). No arguments. Returns: void; effect only. */ onSelect:
                  () => openVersions("history"),
              },
              {
                id: "save",
                icon: <Icon name="save" />,
                label: t("ui.save.new.version"),
                disabled: workspaceBusy,
                /** Implements onSelect within features/Header/Header; produces openVersions("save"). No arguments. Returns: void; effect only. */ onSelect:
                  () => openVersions("save"),
              },
            ]}
          />
          <Button
            variant="primary"
            startIcon={<Icon name="plus" size={16} />}
            disabled={workspaceBusy}
            onClick={
              /** Runs the onClick event/render callback; produces openAddNode(). No arguments. Returns: void; effect only. */ () =>
                openAddNode()
            }
          >
            {t("ui.add.node")}
          </Button>
          <MenuButton
            variant="default"
            startIcon={<Icon name="folder-open" />}
            label={t("ui.file.options")}
            placement="bottom-right"
            items={[
              {
                id: "import",
                icon: <Icon name="upload" />,
                label: t("ui.import.json"),
                /** Implements onSelect within features/Header/Header; produces fileInputRef.current?.click(). No arguments. Returns: void | undefined. */ onSelect:
                  () => fileInputRef.current?.click(),
              },
              {
                id: "export-json",
                icon: <Icon name="download" />,
                label: t("ui.export.json"),
                /** Implements onSelect within features/Header/Header; delegates to run. No arguments. Returns: void; effect only. */ onSelect:
                  () => {
                    void run(
                      /** Runs the run callback; produces commands.exportJson(). Inputs: commands. Returns: void | Promise<void>. */ (
                        commands,
                      ) => commands.exportJson(),
                    );
                  },
              },
              {
                id: "export-md",
                icon: <Icon name="file-text" />,
                label: t("ui.export.md"),
                /** Implements onSelect within features/Header/Header; delegates to run. No arguments. Returns: void; effect only. */ onSelect:
                  () => {
                    void run(
                      /** Runs the run callback; produces commands.exportMarkdown(). Inputs: commands. Returns: void | Promise<void>. */ (
                        commands,
                      ) => commands.exportMarkdown(),
                    );
                  },
              },
            ]}
          />
          <input
            ref={fileInputRef}
            type="file"
            className={styles.hiddenInput}
            accept=".json,application/json"
            aria-label={t("ui.import.workspace.json")}
            onChange={
              /** Runs the onChange event/render callback; delegates to importFile. Inputs: event. Returns: void; effect only. Guards: file. */ (
                event,
              ) => {
                const file = event.target.files?.[0];
                if (file) void importFile(file);
              }
            }
          />
        </div>
      </header>

      <Suspense fallback={null}>
        {settingsOpen ? (
          <UserSettingsDialog
            commands={userSettingsCommands}
            open={settingsOpen}
            onClose={
              /** Handles onClose for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setSettingsOpen(false)
            }
          />
        ) : null}
      </Suspense>
      <AddNodeDialog
        open={addNodeOpen}
        snapshot={snapshot}
        preferredTargetPath={preferredTargetPath}
        onClose={
          /** Handles onClose for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
            setAddNodeOpen(false)
        }
        onSubmit={submitAddNode}
      />
      <SaveVersionDialog
        open={saveVersionOpen}
        onClose={
          /** Handles onClose for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
            setSaveVersionOpen(false)
        }
        onSubmit={submitVersion}
      />
      <Suspense fallback={null}>
        {historyOpen ? (
          <VersionHistoryDialog
            open={historyOpen}
            snapshot={snapshot}
            onClose={
              /** Handles onClose for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
                setHistoryOpen(false)
            }
            onLoadVersion={handleLoadVersion}
          />
        ) : null}
      </Suspense>
    </>
  );
}

export type { HeaderProps } from "features/Header/Header.d";
