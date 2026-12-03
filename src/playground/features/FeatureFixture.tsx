import ActivityLog from "components/ActivityLog/ActivityLog";
import Badge from "components/Badge/Badge";
import Button from "components/Button/Button";
import Card from "components/Card/Card";
import { AlertDialog } from "components/Dialog/Dialog";
import Icon from "components/Icon/Icon";
import { normalizeLanguage } from "core/Localization/language-options";
import ApplicationLanguage from "features/Localization/ApplicationLanguage";
import { createFeatureCommands } from "playground/features/feature-commands";
import { createFeatureConfirmation } from "playground/features/feature-confirmation";
import type { FeatureFixtureProps } from "playground/features/feature-lab.d";
import { createFeatureState } from "playground/features/feature-state";
import styles from "playground/features/FeaturePlaygroundPage.module.css";
import FeaturePreview from "playground/features/FeaturePreview";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useTranslation } from "shared/localization/use-translation";
import { ApplicationStore } from "state/application-store";
import ApplicationStoreProvider from "state/ApplicationStoreProvider";

/** Owns an independent store and controlled confirmation for one selected feature and scenario.
 * @param props Feature name, initial fixture condition and interface palette.
 * @returns A scoped feature plus a test-event stream. Replacing this keyed fixture discards edits without saving or resetting the application store.
 */
export default function FeatureFixture({
  name,
  scenario,
  theme,
  onToggleTheme,
}: FeatureFixtureProps): React.ReactElement {
  const { t } = useTranslation();

  const [store] = useState(
    /** Creates exactly one state source for this mounted fixture. Returns: fixture store. */ () =>
      new ApplicationStore(createFeatureState(scenario, theme)),
  );
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  useLayoutEffect(
    /** Synchronizes fixture theme labels before paint while retaining edits and leaving application preferences untouched. Returns: void. */ () => {
      const current = store.getSnapshot();
      if (current.ui.theme !== theme)
        store.setState({
          ...current,
          ui: { ...current.ui, theme },
          user: { ...current.user, settings: { ...current.user.settings, theme } },
        });
    },
    [store, theme],
  );
  const [events, setEvents] = useState<{ timestamp: string; userId: string; text: string }[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmation] = useState(createFeatureConfirmation);
  const log = useCallback(
    /** Appends a fixture-owned timestamped event. Inputs: text. Returns: void. */ (
      text: string,
    ): void =>
      setEvents(
        /** Retains the latest twelve events. Inputs: current events. Returns: log. */ (current) =>
          [{ timestamp: new Date().toISOString(), userId: "playground", text }, ...current].slice(
            0,
            12,
          ),
      ),
    [],
  );
  const confirm = useCallback(
    /** Waits for a shared confirmation without calling the application's feedback runtime. Inputs: prompt. Returns: user's decision. */ (
      prompt: string,
    ): Promise<boolean> => {
      const decision = confirmation.request();
      setMessage(prompt);
      return decision;
    },
    [confirmation],
  );
  /** Resolves a pending confirmation once and closes its surface. Inputs: decision. Returns: void. */
  const answer = (confirmed: boolean): void => {
    confirmation.settle(confirmed);
    setMessage(null);
  };
  useEffect(
    /** Cancels an unresolved prompt when switching or resetting the fixture. Returns: cleanup. */ () =>
      /** Releases pending confirmation work without touching another feature. Returns: void. */ () =>
        confirmation.settle(false),
    [confirmation],
  );
  const commands = useMemo(
    /** Creates stable adapters owned by this fixture. Returns: feature commands. */ () =>
      createFeatureCommands(store, log, confirm),
    [store, log, confirm],
  );
  return (
    <ApplicationStoreProvider store={store}>
      <ApplicationLanguage>
        <div className={styles.summary} aria-label={t("ui.fixture.state")}>
          <Badge tone="muted">{scenario}</Badge>
          <Badge tone="primary">
            {state.workspace.nodeCount} {t("ui.nodes.45978e")}
          </Badge>
          <Badge tone="neutral">{state.workspace.versionLabel}</Badge>
          <span>{state.tree.selectedPath ?? t("ui.no.selection")}</span>
        </div>
        <Card
          as="section"
          aria-label={t("ui.value.feature.preview", { p0: name })}
          tone="panel"
          padding="none"
          className={styles.preview}
          data-feature-preview={name}
          dir={normalizeLanguage(state.user.settings.language) === "ur" ? "rtl" : "ltr"}
        >
          <FeaturePreview
            name={name}
            store={store}
            commands={commands}
            log={log}
            onToggleTheme={onToggleTheme}
          />
        </Card>
        <ActivityLog label={t("ui.feature.playground.events")} entries={events} limit={12} />
        <AlertDialog
          open={message !== null}
          onOpenChange={
            /** Treats dismissals as cancellation. Returns: void. */ () => answer(false)
          }
          title={t("ui.delete.fixture.node")}
          description={message ?? ""}
        >
          <div className={styles.confirm}>
            <Button
              onClick={
                /** Cancels deletion and keeps the current fixture node. Returns: void. */ () =>
                  answer(false)
              }
            >
              {t("ui.cancel")}
            </Button>
            <Button
              variant="danger"
              startIcon={<Icon name="trash" size={16} />}
              onClick={
                /** Confirms deletion through the fixture command. Returns: void. */ () =>
                  answer(true)
              }
            >
              {t("ui.delete.fixture.node.82bfb9")}
            </Button>
          </div>
        </AlertDialog>
      </ApplicationLanguage>
    </ApplicationStoreProvider>
  );
}
