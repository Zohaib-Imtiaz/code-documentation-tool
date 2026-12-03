import { createContext } from "react";
import type { ApplicationStore } from "state/application-store";

export const ApplicationStoreContext = createContext<ApplicationStore | null>(null);
