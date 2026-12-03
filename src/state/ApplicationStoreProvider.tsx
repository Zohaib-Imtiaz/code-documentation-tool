import type { ApplicationStoreProviderProps } from "state/ApplicationStoreProvider.d";
import { ApplicationStoreContext } from "state/application-store-context";

/** Supplies an owned application-state source to one subtree; normal application consumers retain the default store.
 * @param props The consumer-owned store and feature subtree.
 * @returns A React context boundary with no global reset, persistence writes or runtime initialization.
 */
export default function ApplicationStoreProvider({
  store,
  children,
}: ApplicationStoreProviderProps): React.ReactElement {
  return <ApplicationStoreContext value={store}>{children}</ApplicationStoreContext>;
}
