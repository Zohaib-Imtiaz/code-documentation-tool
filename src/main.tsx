import ApplicationBootstrap from "app/ApplicationBootstrap";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applyDocumentLanguage } from "shared/localization/apply-document-language";
import { readInitialLanguage } from "shared/localization/initial-language";
import { applyDocumentTheme } from "shared/theme/applyTheme";
import { readInitialTheme } from "shared/theme/initialTheme";
import { applicationStore } from "state/application-store";
import "styles/localization.css";
import "styles/main.css";

applyDocumentTheme(readInitialTheme());
const initialLanguage = readInitialLanguage();
applyDocumentLanguage(initialLanguage);
applicationStore.setState({
  ...applicationStore.getSnapshot(),
  user: {
    ...applicationStore.getSnapshot().user,
    settings: { ...applicationStore.getSnapshot().user.settings, language: initialLanguage },
  },
});

const container = document.getElementById("root");
if (!container) throw new Error("Application root element is missing.");

const path = window.location.pathname;
const featurePlayground = path.startsWith("/playground/features");
const componentPlayground =
  path.startsWith("/playground/components") || path === "/playground" || path === "/playground/";
if (featurePlayground || componentPlayground) document.body.classList.add("playground-mode");
document.title = featurePlayground
  ? "Feature Playground · Directory Visualizer"
  : componentPlayground
    ? "Component Playground · Directory Visualizer"
    : "Directory Visualizer";

createRoot(container).render(
  <StrictMode>
    <ApplicationBootstrap
      route={featurePlayground ? "features" : componentPlayground ? "components" : "application"}
      language={initialLanguage}
    />
  </StrictMode>,
);
