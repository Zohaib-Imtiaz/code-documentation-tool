import Progress from "components/Progress/Progress";
import type { IconCopyProgressProps } from "features/IconCopyTask/IconCopyProgress.d";
import { useTranslation } from "shared/localization/use-translation";

/** Converts byte totals to readable labels without estimating unmeasured copy progress.
 * @param bytes Actual copied or measured byte count.
 * @returns A byte, kibibyte or mebibyte label.
 */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Presents the same measured progress in the dialog and minimized snackbar using the shared Progress component.
 * @param props Current copy phase and measured filesystem totals.
 * @returns Indeterminate preparation/activation or actual bytes/entries copied.
 */
export default function IconCopyProgress({ progress }: IconCopyProgressProps): React.ReactElement {
  const { t } = useTranslation();

  if (progress.phase === "preparing")
    return <Progress labelOverflow="ellipsis" indeterminate label={t("ui.preparing.icon.pack")} />;
  if (progress.phase === "scanning")
    return (
      <Progress labelOverflow="ellipsis" indeterminate label={t("ui.measuring.icon.assets")} />
    );
  if (progress.phase === "activating")
    return (
      <Progress
        labelOverflow="ellipsis"
        indeterminate
        label={t("ui.activating.copied.icon.pack")}
      />
    );
  const { copy } = progress;
  const usesBytes = copy.totalBytes > 0;
  const value = usesBytes ? copy.bytesCopied : copy.filesCopied + copy.directoriesCopied;
  const max = usesBytes ? copy.totalBytes : Math.max(1, copy.totalFiles + copy.totalDirectories);
  const detail = usesBytes
    ? ` · ${formatBytes(copy.bytesCopied)} of ${formatBytes(copy.totalBytes)}`
    : "";
  return (
    <Progress
      labelOverflow="ellipsis"
      value={value}
      max={max}
      label={t("ui.copying.value.of.value.filesvaluevalue", {
        p0: copy.filesCopied,
        p1: copy.totalFiles,
        p2: detail,
        p3: copy.currentPath ? ` · ${copy.currentPath}` : "",
      })}
    />
  );
}
