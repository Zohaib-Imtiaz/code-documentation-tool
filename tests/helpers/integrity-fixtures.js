export function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

export async function flush() {
  for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve));
}

/** Implements staged writable commits: failed writes never alter committed bytes. */
export function directory(name) {
  const directories = new Map();
  const files = new Map();
  const root = {
    name,
    kind: "directory",
    directories,
    files,
    queryPermission: async () => "granted",
    requestPermission: async () => "granted",
    directory(childName) {
      const child = directory(childName);
      directories.set(childName, child);
      return child;
    },
    file(fileName, content = "", lastModified = 1) {
      const record = { content, lastModified, closes: 0, aborts: 0 };
      files.set(fileName, record);
      return record;
    },
    async getDirectoryHandle(childName, options) {
      if (!directories.has(childName) && options?.create) root.directory(childName);
      if (!directories.has(childName)) throw new DOMException("Not found", "NotFoundError");
      return directories.get(childName);
    },
    async getFileHandle(fileName, options) {
      if (!files.has(fileName) && options?.create) root.file(fileName);
      if (!files.has(fileName)) throw new DOMException("Not found", "NotFoundError");
      const record = files.get(fileName);
      return {
        kind: "file",
        name: fileName,
        async getFile() {
          await record.onGetFile?.();
          if (record.failRead) throw record.failRead;
          const file = new File([record.content], fileName, { lastModified: record.lastModified });
          if (record.onRead)
            Object.defineProperty(file, "text", {
              value: async () => {
                await record.onRead();
                return new Blob([record.content]).text();
              },
            });
          return file;
        },
        async createWritable() {
          const chunks = [];
          return {
            async write(value) {
              await record.onWrite?.(value);
              if (record.failWrite) throw record.failWrite;
              chunks.push(value);
            },
            async close() {
              await record.onClose?.();
              if (record.failClose) throw record.failClose;
              record.content = await new Blob(chunks).text();
              record.lastModified += 1;
              record.closes += 1;
            },
            async abort() {
              chunks.length = 0;
              record.aborts += 1;
            },
          };
        },
      };
    },
    async *values() {
      await root.onEnumerate?.();
      for (const child of directories.values()) yield child;
      for (const fileName of files.keys()) yield await root.getFileHandle(fileName);
    },
    async removeEntry(entryName) {
      if (root.failRemove) throw root.failRemove;
      directories.delete(entryName);
      files.delete(entryName);
    },
  };
  return root;
}

export function browserEnvironment() {
  const timers = new Map();
  const idle = [];
  const storage = new Map();
  let nextTimer = 0;
  const document = {
    documentElement: { dataset: {} },
    body: { dataset: {}, classList: { toggle() {} } },
  };
  const window = {
    setInterval(callback) {
      const id = ++nextTimer;
      timers.set(id, callback);
      return id;
    },
    clearInterval(id) {
      timers.delete(id);
    },
    requestIdleCallback(callback) {
      idle.push(callback);
    },
    setTimeout,
  };
  const localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  return {
    window,
    document,
    localStorage,
    timers,
    idle,
    async tick() {
      for (const callback of [...timers.values()]) callback();
      await flush();
    },
  };
}

export function tree(name = "root") {
  return {
    name,
    type: "folder",
    path: name,
    children: [
      {
        name: "a.ts",
        type: "file",
        path: `${name}/a.ts`,
        description: "Original",
        purpose: "Source",
        layer: "",
        contentTags: [],
      },
    ],
  };
}

export const configuration = {
  layers: {},
  contentTags: {},
  layerRules: {},
  contentTagRules: {},
  scanExcludes: "",
  parseGitignore: true,
};

export function snapshot(versionLabel = "v1.0", root = tree()) {
  return {
    versionLabel,
    timestamp: "2026-09-30T00:00:00.000Z",
    persisted: true,
    draft: false,
    treeData: root,
    filterConfig: { layers: {}, contentTags: {}, layerRules: {}, contentTagRules: {} },
    logs: [],
  };
}

/** Matches the original versions-domain.js writer, including its time-only timestamp. */
export function legacySnapshot(versionLabel = "v3.0", root = tree()) {
  const filterConfig = {
    layers: { Frontend: "#5e81ac" },
    contentTags: { Source: "#a3be8c" },
    layerRules: { Frontend: { names: ["src"], paths: [], extensions: ["ts"] } },
    contentTagRules: { Source: { names: [], paths: [], extensions: ["ts"] } },
  };
  const treeData = structuredClone(root);
  treeData.children[0].layer = "Frontend";
  treeData.children[0].contentTags = ["Source"];
  return {
    versionLabel,
    timestamp: "13:08:44.123",
    persisted: true,
    intent: "Original workspace save",
    done: "Documented source",
    treeData,
    ...structuredClone(filterConfig),
    filterConfig,
    logs: [
      {
        timestamp: "2026-08-29T08:08:44.123Z",
        date: "2026-08-29",
        time: "13:08:44.123",
        userId: "user_original",
        text: "Saved documentation",
      },
    ],
  };
}

export function versionDirectory(labels = ["v1.0", "v2.0", "v3.0"]) {
  const versions = directory("project_versions");
  versions.file(
    "manifest.json",
    JSON.stringify({
      latestVersion: labels.at(-1),
      allVersions: labels.map((versionLabel) => ({ versionLabel })),
    }),
  );
  for (const label of labels) versions.file(`${label}.json`, JSON.stringify(snapshot(label)));
  return versions;
}
