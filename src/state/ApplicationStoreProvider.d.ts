import type { ReactNode } from "react";
import type { ApplicationStore } from "state/application-store";
export interface ApplicationStoreProviderProps {
  store: ApplicationStore;
  children: ReactNode;
}
