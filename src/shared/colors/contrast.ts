/** Implements luminance within shared/colors/contrast; produces channels[0]! * .2126 + channels[1]! * .7152 + channels[2]! * .0722.
 * @param hex Typed hex input.
 * @returns number produced by the described calculation or render.
 */
function luminance(hex: string): number {
  const expanded =
    hex.length === 4
      ? `#${hex
          .slice(1)
          .split("")
          .map(
            /** Runs the hex.slice(1).split("").map; produces value + value. Inputs: value. Returns: string. */ (
              value,
            ) => value + value,
          )
          .join("")}`
      : hex;
  const channels = [1, 3, 5]
    .map(
      /** Runs the [1, 3, 5].map; produces parseInt(expanded.slice(offset, offset + 2), 16) / 255. Inputs: offset. Returns: number. */ (
        offset,
      ) => parseInt(expanded.slice(offset, offset + 2), 16) / 255,
    )
    .map(
      /** Runs the [1, 3, 5].map((offset) => parseInt(expanded.slice(offset, offset + 2), 16) / 255).map; produces value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4. Inputs: value. Returns: number. */ (
        value,
      ) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4),
    );
  return channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722;
}

/** Implements contrastRatio within shared/colors/contrast; produces (Math.max(left, right) + .05) / (Math.min(left, right) + .05).
 * @param first Typed first input.
 * @param second Typed second input.
 * @returns number produced by the described calculation or render.
 */
export function contrastRatio(first: string, second: string): number {
  const left = luminance(first),
    right = luminance(second);
  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

/** Implements badgeTextColor within shared/colors/contrast; produces "var(--dv-button-on-solid)" or contrastRatio(background, "#000000") >= contrastRatio(background, "#ffffff") ? "#000000" : "#ffffff".
 * @param background Typed background input.
 * @returns string produced by the described calculation or render.
 * @remarks Branches on !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(background).
 */
export function badgeTextColor(background: string): string {
  if (!/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(background)) return "var(--dv-button-on-solid)";
  return contrastRatio(background, "#000000") >= contrastRatio(background, "#ffffff")
    ? "#000000"
    : "#ffffff";
}
