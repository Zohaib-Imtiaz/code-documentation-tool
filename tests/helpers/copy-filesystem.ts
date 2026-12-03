import type { CopyFilesystemOptions, CopyFilesystemPage } from "./copy-filesystem.d";
import { directory } from "./integrity-fixtures.js";

/** Installs test-only handles with an explicit copy gate, allowing deterministic manual-style minimize/cancel interactions in every engine. */
export async function installCopyFilesystem(
  page: CopyFilesystemPage,
  { savedProfile = false }: CopyFilesystemOptions = {},
): Promise<void> {
  await page.addInitScript(`${directory.toString()}
    const root = directory("test-workspace"); root.file("a.ts", "source");
    const versions = root.directory("project_versions");
    if (${savedProfile}) versions.file("user_user_default_settings.json", JSON.stringify({ theme: "dark", iconTheme: "lucide" }));
    const assets = directory("source-icons");
    assets.file("file.svg", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M2 2h12v12H2z"/></svg>');
    assets.file("folder.svg", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M1 4h14v10H1z"/></svg>');
    const gate = new Promise((resolve) => { window.__copyFixtureRelease = resolve; });
    function patch(node) {
      const originalFile = node.file.bind(node), originalDirectory = node.directory.bind(node);
      node.file = (name, content) => { const file = originalFile(name, content); if (name.endsWith(".svg")) file.onWrite = () => gate; return file; };
      node.directory = (name) => { const child = originalDirectory(name); patch(child); return child; };
      for (const child of node.directories.values()) patch(child);
    }
    patch(root); window.__copyFixtureRoot = root;
    let picks = 0;
    Object.defineProperty(window, "showDirectoryPicker", { configurable: true, value: async () => ++picks === 1 ? root : assets });
  `);
}
