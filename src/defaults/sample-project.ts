import type { DirectoryNode } from "state/application-store";

/** Creates a fresh owned sample monorepo model without reusing mutable tree branches from a previous load.
 * @returns DirectoryNode produced by the described calculation or render.
 */
export function createSampleProjectTree(): DirectoryNode {
  return {
    name: "open-deck-monorepo",
    type: "folder",
    path: "open-deck-monorepo",
    description: "System-wide Environment Onboarding Manual & workspaces coordinator.",
    purpose: "Coordinates targets across Rust backend core and dual React user interfaces.",
    layer: "Shared",
    contentTags: [],
    children: [
      {
        name: "packages",
        type: "folder",
        path: "open-deck-monorepo/packages",
        description: "Unified monorepo workspace targets.",
        purpose:
          "Maintains isolated modules for UI dashboards, touch interfaces, and backend core.",
        layer: "Shared",
        contentTags: [],
        children: [
          {
            name: "desktop-ui",
            type: "folder",
            path: "open-deck-monorepo/packages/desktop-ui",
            description: "React + Tailwind Dashboard and Layout Profiler.",
            purpose:
              "Provides full-featured controls and action canvas macro layout configuration.",
            layer: "Frontend",
            contentTags: [],
            children: [
              {
                name: "src",
                type: "folder",
                path: "open-deck-monorepo/packages/desktop-ui/src",
                description: "Frontend source code directory.",
                purpose: "Contains UI components, hooks, and app entry points.",
                layer: "Frontend",
                contentTags: [],
                children: [
                  {
                    name: "App.tsx",
                    type: "file",
                    path: "open-deck-monorepo/packages/desktop-ui/src/App.tsx",
                    description: "Main entry layout component.",
                    purpose: "Bootstraps main profile panels and navigation.",
                    layer: "Frontend",
                    contentTags: [],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}
