import Button from "components/Button/Button";
import Icon from "components/Icon/Icon";
import Input from "components/Input/Input";
import StatusMessage from "components/StatusMessage/StatusMessage";
import IconThemeDropdown from "features/Toolbar/IconThemeDropdown";
import type { ToolbarCommands, ToolbarProps } from "features/Toolbar/Toolbar.d";
import styles from "features/Toolbar/Toolbar.module.css";
import WorkspaceFiltersDialog from "features/WorkspaceFilters/WorkspaceFiltersDialog";
import { useMemo, useState } from "react";
import { openCustomIconManager } from "runtime/custom-icon-dialog-runtime";
import { documentationController } from "runtime/documentation-controller";
import { changeIconTheme } from "runtime/settings-runtime";
import { openTagManager } from "runtime/tag-manager-runtime";
import { getWorkspaceRuntime } from "runtime/workspace-runtime";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

/** Renders Toolbar using its typed props and shared theme/component contracts; exposes search semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed ToolbarProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function Toolbar({ commands }: ToolbarProps): React.ReactElement {
  const { t } = useTranslation();

  const iconHydration = useApplicationSelector(
    /** Reads state.ui.iconHydration for the React subscription without mutating the published snapshot. Inputs: state. Returns: IconHydrationState. */ (
      state,
    ) => state.ui.iconHydration,
  );
  const storedQuery = useApplicationSelector(
    /** Reads state.filters.query for the React subscription without mutating the published snapshot. Inputs: state. Returns: string. */ (
      state,
    ) => state.filters.query,
  );
  const [playgroundQuery, setPlaygroundQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const query = commands ? playgroundQuery : storedQuery;
  const runtime = commands ? null : getWorkspaceRuntime();
  const actions = useMemo<ToolbarCommands>(
    /** Runs the memoized useMemo; produces commands ?? ({ applySearch: runtime!.applySearch, openFilterBuilder: () => setFilterOpen(true), changeIconTheme, openCustomIconManager, openTagManager, setAllF…. No arguments. Returns: ToolbarCommands. */ () =>
      commands ?? {
        applySearch: runtime!.applySearch,
        /** Implements openFilterBuilder within features/Toolbar/Toolbar; produces setFilterOpen(true). No arguments. Returns: void; effect only. */ openFilterBuilder:
          () => setFilterOpen(true),
        changeIconTheme,
        openCustomIconManager,
        openTagManager,
        setAllFoldersExpanded: runtime!.setAllFoldersExpanded,
        /** Implements openDocumentationQueue within features/Toolbar/Toolbar; produces documentationController.openQueue("all"). No arguments. Returns: void; effect only. */ openDocumentationQueue:
          () => documentationController.openQueue("all"),
      },
    [commands, runtime],
  );

  /** Implements updateSearch within features/Toolbar/Toolbar; delegates to actions.applySearch.
   * @param nextQuery Typed nextQuery input.
   * @returns No return value; applies the described interaction or side effect.
   * @remarks Branches on commands.
   */
  const updateSearch = (nextQuery: string): void => {
    if (commands) setPlaygroundQuery(nextQuery);
    actions.applySearch(nextQuery);
  };

  return (
    <nav className={styles.toolbar} aria-label={t("ui.workspace.toolbar")}>
      <form
        className={styles.searchGroup}
        role="search"
        onSubmit={
          /** Runs the onSubmit event/render callback; delegates to event.preventDefault, actions.applySearch. Inputs: event. Returns: void; effect only. */ (
            event,
          ) => {
            event.preventDefault();
            actions.applySearch(query);
          }
        }
      >
        <label className={styles.srOnly} htmlFor="search-input">
          {t("ui.search.workspace")}
        </label>
        <Input
          id="search-input"
          size="compact"
          type="search"
          value={query}
          prefix={<Icon name="search" size={16} />}
          allowClear
          clearLabel={t("ui.clear.workspace.search")}
          onClear={
            /** Runs the onClear event/render callback; produces updateSearch(""). No arguments. Returns: void; effect only. */ () =>
              updateSearch("")
          }
          placeholder={t("ui.search.files.or.type.folder.tag.backend.ext.ts")}
          onChange={
            /** Runs the onChange event/render callback; produces updateSearch(event.currentTarget.value). Inputs: event. Returns: void; effect only. */ (
              event,
            ) => updateSearch(event.currentTarget.value)
          }
          onKeyDown={
            /** Runs the onKeyDown event/render callback; delegates to event.preventDefault, updateSearch. Inputs: event. Returns: void; effect only. Guards: event.key === "Escape" && query. */ (
              event,
            ) => {
              if (event.key === "Escape" && query) {
                event.preventDefault();
                updateSearch("");
              }
            }
          }
        />
        <Button
          startIcon={<Icon name="settings" />}
          size="compact"
          variant="default"
          aria-haspopup="dialog"
          aria-expanded={filterOpen}
          onClick={
            /** Handles onClick for the owning control through the supplied state/callback contract. No arguments. Returns: void; effect only. */ () =>
              setFilterOpen(true)
          }
        >
          {t("ui.filters")}
        </Button>
      </form>

      {iconHydration.status === "error" || iconHydration.missingAssets > 0 ? (
        <StatusMessage
          tone={
            iconHydration.status === "error"
              ? "error"
              : iconHydration.missingAssets
                ? "warning"
                : "info"
          }
          live="polite"
        >
          {iconHydration.message}
        </StatusMessage>
      ) : null}
      <div className={styles.group}>
        <IconThemeDropdown commands={actions} />
        <Button
          startIcon={<Icon name="settings" />}
          size="compact"
          variant="default"
          onClick={
            /** Runs the onClick event/render callback; produces actions.openTagManager(). No arguments. Returns: void; effect only. */ () =>
              actions.openTagManager()
          }
        >
          {t("ui.manage.tags")}
        </Button>
      </div>

      <div className={`${styles.group} ${styles.trailingGroup}`}>
        <Button
          size="compact"
          onClick={
            /** Runs the onClick event/render callback; produces actions.setAllFoldersExpanded(true). No arguments. Returns: void; effect only. */ () =>
              actions.setAllFoldersExpanded(true)
          }
        >
          {t("ui.expand.all")}
        </Button>
        <Button
          size="compact"
          onClick={
            /** Runs the onClick event/render callback; produces actions.setAllFoldersExpanded(false). No arguments. Returns: void; effect only. */ () =>
              actions.setAllFoldersExpanded(false)
          }
        >
          {t("ui.collapse.all")}
        </Button>
        <Button
          startIcon={<Icon name="list" />}
          size="compact"
          variant="default"
          title={t("ui.open.documentation.work.queue")}
          onClick={
            /** Runs the onClick event/render callback; produces commands ? actions.openDocumentationQueue() : documentationController.openQueue("all"). No arguments. Returns: void; effect only. */ () =>
              commands ? actions.openDocumentationQueue() : documentationController.openQueue("all")
          }
        >
          {t("ui.docs.queue")}
        </Button>
      </div>
      <WorkspaceFiltersDialog
        open={filterOpen}
        query={query}
        onOpenChange={setFilterOpen}
        onApply={updateSearch}
      />
    </nav>
  );
}

export type { ToolbarProps } from "features/Toolbar/Toolbar.d";
