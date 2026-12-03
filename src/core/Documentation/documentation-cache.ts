import type { DocumentationConfiguration } from "core/Documentation/Documentation.d";
import type { DocumentationCache } from "core/Documentation/documentation-cache.d";
const emptyColors: Record<string, string> = Object.freeze({});
const caches = new WeakMap<
  Record<string, string>,
  WeakMap<Record<string, string>, DocumentationCache>
>();

/** Returns the WeakMap-owned branch documentation cache for the exact immutable root and configuration keys.
 * @param configuration Workspace labels, matching rules and scan policy for the captured operation.
 * @returns DocumentationCache produced by the described calculation or render.
 * @remarks Branches on !byTags; !cache. Assignments: byTags, cache.
 */
export function getDocumentationCache(
  configuration: DocumentationConfiguration,
): DocumentationCache {
  const layers = configuration.layers ?? emptyColors,
    tags = configuration.contentTags ?? emptyColors;
  let byTags = caches.get(layers);
  if (!byTags) {
    byTags = new WeakMap();
    caches.set(layers, byTags);
  }
  let cache = byTags.get(tags);
  if (!cache) {
    cache = { health: new WeakMap(), items: new WeakMap() };
    byTags.set(tags, cache);
  }
  return cache;
}
