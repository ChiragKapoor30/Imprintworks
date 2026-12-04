export const TEXT_SIZES = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40] as const;
export type TextSize = typeof TEXT_SIZES[number];
export const DEFAULT_TEXT_SIZE: TextSize = 12;
export const MAX_TEXT_LINES = 6;
// Optional legacy fields keep older family-based and text-only carts readable.
export type TextLine = { text: string; size?: string | number; font?: string; lineNumber?: number };
export type ActiveTextLine = { text: string; size: TextSize; lineNumber: number };
export type TextFitReport = ActiveTextLine & { reduced: boolean };

export function textSize(value?: string | number): TextSize {
  if (value === "Small") return 8;
  if (value === "Medium") return 12;
  if (value === "Large") return 16;
  return TEXT_SIZES.find((size) => size === Number(value)) ?? DEFAULT_TEXT_SIZE;
}

export function activeTextLines(lines: readonly TextLine[]): ActiveTextLine[] {
  return lines.slice(0, MAX_TEXT_LINES).map((line, index) => ({
    text: line.text.trim(), size: textSize(line.size), lineNumber: line.lineNumber ?? index + 1,
  })).filter((line) => line.text);
}

export function customizationLines(customization: { lines?: TextLine[] | undefined; text: string; secondLine: string }): ActiveTextLine[] {
  return activeTextLines(customization.lines ?? [customization.text, ...customization.secondLine.split(/\n| \/ /)].map((text) => ({ text })));
}

export function preferredTextSize(size: TextSize, height: number, spacing: number) {
  return Math.min(height * 0.24, spacing * 0.5) * (size / 12);
}

export function fitTextScale(measuredWidth: number, measuredHeight: number, width: number, height: number) {
  return Math.min(1, width / Math.max(measuredWidth, 0.001), height / Math.max(measuredHeight, 0.001));
}