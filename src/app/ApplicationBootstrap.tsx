import type { ApplicationBootstrapProps } from "app/ApplicationBootstrap.d";
import type { ApplicationRoutesProps } from "app/ApplicationRoutes.d";
import PageLoading from "app/PageLoading";
import { lazy, Suspense } from "react";
import { readInitialLanguage } from "shared/localization/initial-language";

/** Keeps a failed application download recoverable without importing its language catalog.
 * @param props The route that could not be downloaded.
 * @returns Centered failure feedback in the saved language, with a native reload link.
 */
function ApplicationLoadFailure({ route }: ApplicationRoutesProps): React.ReactElement {
  return <PageLoading scope={route} language={readInitialLanguage()} failed />;
}

const LocalizedApplication = lazy(
  /** Loads the application and provider outside the lightweight bootstrap. Returns: the module or recoverable download feedback. */ async () => {
    try {
      return await import("features/Localization/LocalizedApplication");
    } catch (reason) {
      console.error("[Directory Visualizer] Application download failed.", reason);
      return { default: ApplicationLoadFailure };
    }
  },
);

/** Provides centered initial loading while the route and saved language are prepared.
 * @param props Selected route and language already applied before React mounts.
 * @returns The localized application without introducing a layout wrapper.
 */
export default function ApplicationBootstrap({
  route,
  language,
}: ApplicationBootstrapProps): React.ReactElement {
  return (
    <Suspense fallback={<PageLoading scope={route} language={language} />}>
      <LocalizedApplication route={route} />
    </Suspense>
  );
}
