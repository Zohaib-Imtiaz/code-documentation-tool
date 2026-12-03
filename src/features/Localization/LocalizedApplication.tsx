import ApplicationRoutes from "app/ApplicationRoutes";
import type { ApplicationRoutesProps } from "app/ApplicationRoutes.d";
import ApplicationLanguage from "features/Localization/ApplicationLanguage";

/** Loads localization with the selected application route, keeping catalogs outside the bootstrap graph.
 * @param props The application or isolated-playground route selected at startup.
 * @returns The existing application tree under a synchronized locale provider.
 */
export default function LocalizedApplication(props: ApplicationRoutesProps): React.ReactElement {
  return (
    <ApplicationLanguage synchronizeDocument>
      <ApplicationRoutes {...props} />
    </ApplicationLanguage>
  );
}
