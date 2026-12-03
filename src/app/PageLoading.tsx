import type { PageLoadingProps } from "app/PageLoading.d";
import styles from "app/PageLoading.module.css";
import StatusMessage from "components/StatusMessage/StatusMessage";
import loadingMessages from "languages/loading.json";

/** Centers the lazy page loading status within the application viewport.
 * @param props Human-readable route name; no application initialization or progress estimates are performed here.
 * @returns An accessible status region whose brief fallback cannot push the application layout down.
 */
export default function PageLoading({
  scope,
  language = "en",
  failed = false,
}: PageLoadingProps): React.ReactElement {
  const messages = loadingMessages[language];
  const section =
    scope === "features" || scope === "Feature playground"
      ? messages.features
      : scope === "components" || scope === "Component playground"
        ? messages.components
        : messages.application;

  return (
    <main className={styles.loading} aria-label={messages.label}>
      <StatusMessage
        tone={failed ? "error" : "info"}
        live={failed ? "assertive" : "polite"}
        animation="none"
      >
        {failed ? (
          <>
            {messages.failure} <a href="">{messages.reload}</a>
          </>
        ) : (
          messages.message.replace("{scope}", section)
        )}
      </StatusMessage>
    </main>
  );
}
