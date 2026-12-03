import AppErrorBoundary from "app/AppErrorBoundary";
import type { ApplicationRoutesProps } from "app/ApplicationRoutes.d";
import PageLoading from "app/PageLoading";
import { lazy, Suspense } from "react";
import { useTranslation } from "shared/localization/use-translation";

const App = lazy(
  /** Runs the lazy callback; produces import("app/App"). No arguments. Returns: Promise<typeof import("/workspace/scratch/3c309d4b3b38/audit-source/dv/src/app/App")>. */ () =>
    import("app/App"),
);
const ComponentPlaygroundPage = lazy(
  /** Runs the lazy callback; produces import("playground/components/ComponentPlaygroundPage"). No arguments. Returns: the projected value described above. */ () =>
    import("playground/components/ComponentPlaygroundPage"),
);
const FeaturePlaygroundPage = lazy(
  /** Runs the lazy callback; produces import("playground/features/FeaturePlaygroundPage"). No arguments. Returns: the projected value described above. */ () =>
    import("playground/features/FeaturePlaygroundPage"),
);

/** Renders ApplicationRoutes using its typed props and shared theme/component contracts. Consumer callbacks own business actions; component-local state owns only its presentation and interaction.
 * @param props Typed ApplicationRoutesProps fields; defaults are specified in the destructured signature.
 * @returns React.ReactElement produced by the described calculation or render.
 */
export default function ApplicationRoutes({ route }: ApplicationRoutesProps): React.ReactElement {
  const { language } = useTranslation();
  const scope =
    route === "features"
      ? "Feature playground"
      : route === "components"
        ? "Component playground"
        : "Application";
  return (
    <AppErrorBoundary scope={scope}>
      <Suspense fallback={<PageLoading scope={scope} language={language} />}>
        {route === "features" ? (
          <FeaturePlaygroundPage />
        ) : route === "components" ? (
          <ComponentPlaygroundPage />
        ) : (
          <App />
        )}
      </Suspense>
    </AppErrorBoundary>
  );
}
