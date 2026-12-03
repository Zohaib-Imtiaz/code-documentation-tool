import { createElement } from "react";
import { createRoot } from "react-dom/client";
import InteractionFixtures from "./InteractionFixtures";

/** Mounts the browser-test component once, with a separate entry so React refresh owns only component exports. */
export function mountInteractionFixtures(container: HTMLElement): () => void {
  const root = createRoot(container);
  root.render(createElement(InteractionFixtures));
  return () => root.unmount();
}
