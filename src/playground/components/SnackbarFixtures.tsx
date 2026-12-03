import Button from "components/Button/Button";
import Snackbar from "components/Snackbar/Snackbar";
import type { SnackbarTone } from "components/Snackbar/Snackbar.d";
import { useState } from "react";
import { useTranslation } from "shared/localization/use-translation";

const tones: readonly SnackbarTone[] = ["neutral", "info", "success", "warning", "error"];

/** Shows all Snackbar tones using the shared component, including actions and persistent dismissal; placements and timing are editable in the interactive lab.
 * @returns A catalog fixture with no application state or simulated disk operations.
 */
export default function SnackbarFixtures(): React.ReactElement {
  const { t } = useTranslation();

  const [closed, setClosed] = useState<readonly SnackbarTone[]>([]);
  return (
    <div className="stack" data-snackbar-fixtures="true">
      {tones.map(
        /** Renders a named tone example with independent controlled visibility. Inputs: tone. Returns: notification and optional reopen button. */ (
          tone,
        ) => (
          <div key={tone}>
            <Snackbar
              inline
              animation="fade"
              tone={tone}
              open={!closed.includes(tone)}
              closeLabel={t("ui.dismiss.value.snackbar", { p0: tone })}
              onOpenChange={
                /** Dismisses only this tone's fixture. Returns: void. */ () =>
                  setClosed(
                    /** Preserves other notification states. Inputs: previously closed tones. Returns: updated set. */ (
                      current,
                    ) => [...current, tone],
                  )
              }
              action={
                tone === "success"
                  ? {
                      label: t("ui.undo"),
                      /** Leaves the example visible while exercising its action. Returns: void. */ onClick:
                        () => setClosed([]),
                    }
                  : undefined
              }
            >
              {t("ui.value.example.notification", { p0: tone })}
            </Snackbar>
            {closed.includes(tone) ? (
              <Button
                variant="secondary"
                size="compact"
                onClick={
                  /** Restores just the dismissed tone. Returns: void. */ () =>
                    setClosed(
                      /** Removes this tone from the closed set. Inputs: previously closed tones. Returns: updated set. */ (
                        current,
                      ) =>
                        current.filter(
                          /** Keeps other tone dismissals unchanged. Inputs: candidate tone. Returns: retain flag. */ (
                            item,
                          ) => item !== tone,
                        ),
                    )
                }
              >
                {t("ui.show")} {tone} {t("ui.snackbar.228e26")}
              </Button>
            ) : null}
          </div>
        ),
      )}
    </div>
  );
}
