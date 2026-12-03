/** Joins a component's structural CSS classes with the motion classes owned by the central stylesheet.
 * @param scope Component namespace in the motion stylesheet; avoids collisions between similarly named slots.
 * @param structure CSS module classes containing layout and appearance only.
 * @param motion CSS module classes containing transitions, keyframes and interaction transforms.
 * @returns A new CSS class map; neither input is changed. Missing motion slots keep their structural class; motion-only slots are included too.
 */
export function bindMotionStyles(
  scope: string,
  structure: Record<string, string>,
  motion: Record<string, string>,
): Record<string, string> {
  const result: Record<string, string> = {};
  const keys = new Set(Object.keys(structure));
  for (const key of Object.keys(motion))
    if (key.startsWith(`${scope}_`)) keys.add(key.slice(scope.length + 1));
  for (const key of keys)
    result[key] = `${structure[key] ?? ""} ${motion[`${scope}_${key}`] ?? ""}`.trim();
  return result;
}
