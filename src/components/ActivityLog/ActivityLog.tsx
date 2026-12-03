import { bindMotionStyles } from "animations/bind-motion-styles";
import motionStyles from "animations/component-motion.module.css";
import type { ActivityLogEntry, ActivityLogProps } from "components/ActivityLog/ActivityLog.d";
import structureStyles from "components/ActivityLog/ActivityLog.module.css";
import { cx } from "components/shared/types";
import { useTranslation } from "shared/localization/use-translation";

const styles = bindMotionStyles("ActivityLog", structureStyles, motionStyles);

/** Implements getLineParts within components/ActivityLog/ActivityLog; produces { stamp: `${date} ${time}`, user: item.userId ?? "unknown", message: item.text, }.
 * @param item Typed item input.
 * @returns { stamp: string; user: string; message: string } produced by the described calculation or render.
 */
function getLineParts(item: ActivityLogEntry): { stamp: string; user: string; message: string } {
  const date = item.date ?? item.timestamp?.slice(0, 10) ?? "Unknown date";
  const time =
    item.time ??
    (item.timestamp
      ? new Date(item.timestamp).toLocaleTimeString([], { hour12: false })
      : "00:00:00");

  return {
    stamp: `${date} ${time}`,
    user: item.userId ?? "unknown",
    message: item.text,
  };
}

/** Renders ActivityLog using its typed props and shared theme/component contracts; exposes log semantics. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed ActivityLogProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function ActivityLog({
  animation = "default",
  entries,
  label,
  limit,
  variant = "preview",
  emptyMessage: emptyMessageOverride,
  className,
  ...nativeProps
}: ActivityLogProps): React.ReactElement {
  "use memo";
  const { t, date: formatDate } = useTranslation();
  const emptyMessage = emptyMessageOverride ?? t("ui.no.activity.recorded");

  const visibleEntries = typeof limit === "number" ? entries.slice(0, limit) : entries;

  return (
    <div
      data-dv-animation={animation}
      {...nativeProps}
      className={cx(styles.root, styles[variant], className)}
      aria-label={label}
      role="log"
    >
      {visibleEntries.length ? (
        visibleEntries.map(
          /** Runs the visibleEntries.map; produces ( <div className={styles.line} key={`${item.timestamp ?? item.date ?? item.time ?? "log"}-${index}`}> <span className={styles.stamp}>{item.timestamp && !item.date && !item.time ? formatDate(item.timestamp, { dateStyle: "short", timeStyle: "medium", hour12: false }) : line.stamp}</span> <span …. Inputs: item, index. Returns: Element. */ (
            item,
            index,
          ) => {
            const line = getLineParts(item);
            return (
              <div
                data-dv-animation={animation}
                className={styles.line}
                key={`${item.timestamp ?? item.date ?? item.time ?? "log"}-${index}`}
              >
                <span data-dv-animation={animation} className={styles.stamp}>
                  {item.timestamp && !item.date && !item.time
                    ? formatDate(item.timestamp, {
                        dateStyle: "short",
                        timeStyle: "medium",
                        hour12: false,
                      })
                    : line.stamp}
                </span>
                <span data-dv-animation={animation} className={styles.separator}>
                  |
                </span>
                <span data-dv-animation={animation} className={styles.user}>
                  {line.user}
                </span>
                <span data-dv-animation={animation} className={styles.separator}>
                  :
                </span>
                <span data-dv-animation={animation} className={styles.message}>
                  {line.message}
                </span>
              </div>
            );
          },
        )
      ) : (
        <div data-dv-animation={animation} className={styles.empty}>
          {emptyMessage}
        </div>
      )}
    </div>
  );
}

export type { ActivityLogEntry, ActivityLogProps } from "components/ActivityLog/ActivityLog.d";
