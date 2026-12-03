import assert from "node:assert/strict";
import fs from "node:fs";
import { gzipSync } from "node:zlib";

const manifest = JSON.parse(fs.readFileSync("dist/.vite/manifest.json", "utf8"));
const entry = Object.entries(manifest).find(([, value]) => value.isEntry)?.[0];
assert.ok(entry, "A production entry is required");
const routePaths = [
  "src/app/App.tsx",
  "src/playground/components/ComponentPlaygroundPage.tsx",
  "src/playground/features/FeaturePlaygroundPage.tsx",
];
function closure(start, seen = new Set()) {
  if (seen.has(start)) return seen;
  seen.add(start);
  assert.ok(manifest[start], `Unknown chunk ${start}`);
  for (const dependency of manifest[start].imports ?? []) closure(dependency, seen);
  return seen;
}
function dynamicEntry(source, name) {
  const key = manifest[source]
    ? source
    : Object.keys(manifest).find(
        (key) => manifest[key].isDynamicEntry && manifest[key].name === name,
      );
  assert.ok(key, `Missing dynamic entry: ${source}`);
  return key;
}
const localizedEntry = dynamicEntry(
  "src/features/Localization/LocalizedApplication.tsx",
  "LocalizedApplication",
);
const routes = routePaths.map((source) =>
  dynamicEntry(
    source,
    source
      .split("/")
      .at(-1)
      .replace(/\.tsx$/, ""),
  ),
);
const bootstrap = closure(entry);
assert.ok(
  manifest[entry].dynamicImports?.includes(localizedEntry),
  "Localization must load outside bootstrap",
);
assert.ok(
  !bootstrap.has(localizedEntry),
  "Application localization must not become eager bootstrap code",
);
const routeHost = closure(localizedEntry);
const application = new Set([...closure(routes[0]), ...routeHost]);
for (const route of routes) {
  assert.ok(
    [...routeHost].some((name) => manifest[name].dynamicImports?.includes(route)),
    `${route} must remain a separate lazy route entry`,
  );
  assert.ok(!bootstrap.has(route), `${route} must not become eager bootstrap code`);
}
for (const route of routes.slice(1))
  assert.ok(!application.has(route), "Application must not eagerly import playground routes");
const assets = [
  ...new Set(
    [...application].flatMap((name) => [manifest[name].file, ...(manifest[name].css ?? [])]),
  ),
];
assert.ok(
  !assets.some((name) => name.includes("playground")),
  "Playground styles must stay outside the application graph",
);
const bytes = (name) => fs.statSync(`dist/${name}`).size;
const bootstrapBytes = [...bootstrap].reduce((sum, name) => sum + bytes(manifest[name].file), 0);
const applicationBytes = [...application].reduce(
  (sum, name) => sum + bytes(manifest[name].file),
  0,
);
const chunks = Object.values(manifest).filter((value) => value.file.endsWith(".js"));
assert.ok(bootstrapBytes <= 260000, `Bootstrap exceeds 260 kB: ${bootstrapBytes}`);
assert.ok(applicationBytes <= 525000, `Application graph exceeds 525 kB: ${applicationBytes}`);
for (const chunk of chunks)
  assert.ok(bytes(chunk.file) <= 300000, `${chunk.file} exceeds the 300 kB per-chunk budget`);
const workerFiles = fs
  .readdirSync("dist/assets")
  .filter((name) => /^workspace\.worker-.*\.js$/.test(name));
assert.equal(workerFiles.length, 1, "Exactly one emitted workspace worker is required");
const workerBytes = workerFiles.reduce((sum, name) => sum + bytes(`assets/${name}`), 0);
assert.ok(workerBytes <= 100000, `Worker exceeds 100 kB: ${workerBytes}`);
console.log(
  JSON.stringify(
    {
      workerBytes,
      workerFiles,
      bootstrapBytes,
      applicationBytes,
      applicationGzipBytes: [...application].reduce(
        (sum, name) => sum + gzipSync(fs.readFileSync(`dist/${manifest[name].file}`)).length,
        0,
      ),
      largestChunkBytes: Math.max(...chunks.map((chunk) => bytes(chunk.file))),
      excludedPlaygroundEntries: routePaths.slice(1),
      languageCatalogBytes: Object.values(manifest)
        .filter(
          (value) => value.file.endsWith(".json") && /^src\/languages\//.test(value.src ?? ""),
        )
        .map((value) => ({ file: value.file, bytes: bytes(value.file) })),
      assets,
    },
    null,
    2,
  ),
);
