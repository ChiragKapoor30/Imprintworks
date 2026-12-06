export const TEXT_SIZES = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40] as const;
export type TextSize = typeof TEXT_SIZES[number];
export const DEFAULT_TEXT_SIZE: TextSize = 12;
export const MAX_TEXT_LINES = 6;
// Optional legacy fields keep older family-based and text-only carts readable.
export type Alignment = "left" | "center" | "right";
export type TextLine = { text: string; size?: string | number; font?: string; lineNumber?: number; alignment?: string; bold?: boolean; tracking?: number; nudge?: number; spaceAbove?: number };
export type ActiveTextLine = { text: string; size: TextSize; lineNumber: number; alignment: Alignment; bold: boolean; tracking: number; nudge: number; spaceAbove: number };
export type TextFitReport = ActiveTextLine & { reduced: boolean; maxSize: TextSize; signature: string };
export const DEFAULT_LINE_SPACING = 1;
export const DEFAULT_SPACE_ABOVE = 0;

export function bounded(value: number | undefined, min: number, max: number, fallback = 0) {
  return Math.max(min, Math.min(max, value !== undefined && Number.isFinite(value) ? value : fallback));
}
export function alignment(value?: string): Alignment {
  return value === "left" || value === "right" ? value : "center";
}
export function normalizeLine(line: TextLine, index = 0): ActiveTextLine {
  return {
    text: line.text.trim(),
    size: textSize(line.size),
    lineNumber: line.lineNumber ?? index + 1,
    alignment: alignment(line.alignment),
    bold: line.bold === true,
    tracking: bounded(line.tracking, 0, 20),
    nudge: bounded(line.nudge, -10, 10),
    spaceAbove: bounded(line.spaceAbove, 0, 100, DEFAULT_SPACE_ABOVE),
  };
}
export function lineSpacing(value?: number) { return bounded(value, 0.6, 1.4, DEFAULT_LINE_SPACING); }
export function lineDescription(line: ActiveTextLine) {
  return `Line ${line.lineNumber}: ${line.text} (Size ${line.size}, ${line.bold ? "Bold" : "Regular"}, ${line.alignment[0]?.toUpperCase()}${line.alignment.slice(1)}, Tracking ${line.tracking}%, Nudge ${line.nudge}%, Space above ${line.spaceAbove}%)`;
}
export function largestFittingSize(size: TextSize, capacity: number): TextSize {
  const maximum = size * capacity;
  return [...TEXT_SIZES].reverse().find((candidate) => candidate <= maximum + 0.000001) ?? 2;
}

function circularWidth(width: number, height: number, y: number, rowHeight: number, round: boolean) {
  if (!round) return width;
  const edge = Math.abs(y) + rowHeight / 2;
  return width * Math.sqrt(Math.max(0, 1 - (edge / (height / 2)) ** 2));
}

export function lineLayout(count: number, index: number, width: number, height: number, round: boolean, gap = 1, nudge = 0, spaceAbove = 0, spaces: readonly number[] = [], nudges: readonly number[] = []) {
  const base = height / Math.max(count, 1);
  const spacing = count > 1 ? Math.min(base * lineSpacing(gap), (height - base * 0.8) / (count - 1)) : base;
  const unit = Math.min(base, spacing);
  if (!spaces.length && spaceAbove === 0) {
    const rowHeight = unit * 0.6;
    const y = ((count - 1) / 2 - index) * spacing + bounded(nudge, -10, 10) / 100 * unit;
    return { width: circularWidth(width, height, y, rowHeight, round), rowHeight, y, fontHeight: base };
  }

  const baseRowHeight = unit * 0.6;
  const spaceValues = Array.from({ length: count }, (_, i) => bounded(spaces[i], 0, 100, i === index ? spaceAbove : 0));
  const extraSpace = spaceValues.map((value) => value / 100 * unit);
  const total = baseRowHeight + Math.max(0, count - 1) * spacing + extraSpace.reduce((sum, value) => sum + value, 0);
  const rawCenters = spaceValues.map((_, i) => {
    let y = total / 2 - (extraSpace[0] ?? 0) - baseRowHeight / 2;
    for (let row = 1; row <= i; row += 1) y -= spacing + (extraSpace[row] ?? 0);
    return y + bounded(nudges[i], -10, 10, i === index ? nudge : 0) / 100 * unit;
  });
  const rawTop = Math.max(...rawCenters.map((y) => y + baseRowHeight / 2));
  const rawBottom = Math.min(...rawCenters.map((y) => y - baseRowHeight / 2));
  const scale = Math.min(1, height / Math.max(rawTop - rawBottom, 0.001));
  const rowHeight = baseRowHeight * scale;
  const scaled = rawCenters.map((y) => y * scale);
  const top = Math.max(...scaled.map((y) => y + rowHeight / 2));
  const bottom = Math.min(...scaled.map((y) => y - rowHeight / 2));
  const shift = top > height / 2 ? height / 2 - top : bottom < -height / 2 ? -height / 2 - bottom : 0;
  const y = (scaled[index] ?? 0) + shift;
  return { width: circularWidth(width, height, y, rowHeight, round), rowHeight, y, fontHeight: base * scale };
}
export function fitSignature(line: ActiveTextLine, gap: number) { return JSON.stringify([line, lineSpacing(gap)]); }

export function textSize(value?: string | number): TextSize {
  if (value === "Small") return 8;
  if (value === "Medium") return 12;
  if (value === "Large") return 16;
  return TEXT_SIZES.find((size) => size === Number(value)) ?? DEFAULT_TEXT_SIZE;
}

export function activeTextLines(lines: readonly TextLine[]): ActiveTextLine[] {
  return lines.slice(0, MAX_TEXT_LINES).map(normalizeLine).filter((line) => line.text);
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
