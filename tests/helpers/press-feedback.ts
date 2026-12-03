import type { Locator, Page } from "@playwright/test";

/** Reads visual scale independently of the native control's unchanged geometry. */
export async function visualScale(control: Locator): Promise<number> {
  return control.locator(":scope > [data-press-surface]").evaluate((element) => {
    const value = getComputedStyle(element).scale;
    return value === "none" ? 1 : Number(value.split(" ")[0]);
  });
}

/** Starts a real pointer hold at the control's center without releasing or synthesizing activation. */
export async function holdPress(page: Page, control: Locator): Promise<void> {
  await control.scrollIntoViewIfNeeded();
  const box = await control.boundingBox();
  if (!box) throw new Error("Cannot press a control without layout bounds");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
}
