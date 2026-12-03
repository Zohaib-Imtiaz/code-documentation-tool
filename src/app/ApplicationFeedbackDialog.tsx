import Button from "components/Button/Button";
import Dialog from "components/Dialog/Dialog";
import Icon from "components/Icon/Icon";
import { resolveApplicationFeedback } from "runtime/feedback-controller";
import { useTranslation } from "shared/localization/use-translation";
import { useApplicationSelector } from "state/react-store";

/** Renders ApplicationFeedbackDialog using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @returns React.ReactElement | null produced by the described calculation or render.
 * @remarks Branches on !feedback.
 */
export default function ApplicationFeedbackDialog(): React.ReactElement | null {
  const { t, source } = useTranslation();

  const feedback = useApplicationSelector(
    /** Reads state.ui.feedback for the React subscription without mutating the published snapshot. Inputs: state. Returns: the projected value described above. */ (
      state,
    ) => state.ui.feedback,
  );
  if (!feedback) return null;
  return (
    <Dialog
      open
      title={source(feedback.title)}
      description={source(feedback.message)}
      onOpenChange={
        /** Runs the onOpenChange event/render callback; delegates to resolveApplicationFeedback. Inputs: open. Returns: void; effect only. Guards: !open. */ (
          open,
        ) => {
          if (!open) resolveApplicationFeedback(false);
        }
      }
      initialFocus="close"
    >
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        {feedback.kind === "confirm" ? (
          <Button
            onClick={
              /** Runs the onClick event/render callback; produces resolveApplicationFeedback(false). No arguments. Returns: void; effect only. */ () =>
                resolveApplicationFeedback(false)
            }
          >
            {t("ui.cancel")}
          </Button>
        ) : null}
        <Button
          startIcon={
            feedback.confirmIcon ? <Icon name={feedback.confirmIcon} size={16} /> : undefined
          }
          variant={feedback.kind === "confirm" ? "danger" : "primary"}
          onClick={
            /** Runs the onClick event/render callback; produces resolveApplicationFeedback(true). No arguments. Returns: void; effect only. */ () =>
              resolveApplicationFeedback(true)
          }
        >
          {feedback.kind === "confirm"
            ? feedback.confirmLabel
              ? source(feedback.confirmLabel)
              : t("ui.confirm")
            : t("ui.ok")}
        </Button>
      </div>
    </Dialog>
  );
}
