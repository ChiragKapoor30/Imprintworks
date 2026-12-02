export const STAMP_FONTS = [
  { name: "Manrope", className: "stamp-font-manrope", url: "https://fonts.gstatic.com/s/manrope/v23/xn7_YHE41ni1AdIRqAuZuw1Bx9mbZk79FO_F.ttf" },
  { name: "Lora", className: "stamp-font-lora", url: "https://fonts.gstatic.com/s/lora/v37/0QI6MX1D_JOuGQbT0gvTJPa787weuyJG.ttf" },
  { name: "Anton", className: "stamp-font-anton", url: "https://fonts.gstatic.com/s/anton/v27/1Ptgg87LROyAm0K0.ttf" },
  { name: "Roboto Mono", className: "stamp-font-mono", url: "https://fonts.gstatic.com/s/robotomono/v31/L0xuDF4xlVMF-BfR8bXMIhJHg45mwgGEFl0_3vqPQw.ttf" },
  { name: "Dancing Script", className: "stamp-font-script", url: "https://fonts.gstatic.com/s/dancingscript/v29/If2cXTr6YS-zF4S-kcSWSVi_sxjsohD9F50Ruu7BMSoHTQ.ttf" },
  { name: "Oswald", className: "stamp-font-oswald", url: "https://fonts.gstatic.com/s/oswald/v57/TK3_WkUHHAIjg75cFRf3bXL8LICs1_FvgUE.ttf" },
  { name: "Libre Baskerville", className: "stamp-font-baskerville", url: "https://fonts.gstatic.com/s/librebaskerville/v24/kmKUZrc3Hgbbcjq75U4uslyuy4kn0olVQ-LglH6T17uj8Q4SCQ.ttf" },
] as const;

export const DEFAULT_STAMP_FONT = "Manrope";
export const MAX_TEXT_LINES = 6;
export type TextLine = { text: string; font: string };

export function stampFont(name: string) {
  return STAMP_FONTS.find((font) => font.name === name) ?? STAMP_FONTS[0];
}

export function activeTextLines(lines: readonly TextLine[]): TextLine[] {
  return lines.slice(0, MAX_TEXT_LINES).filter((line) => line.text.trim()).map((line) => ({ text: line.text.trim(), font: stampFont(line.font).name }));
}

export function customizationLines(customization: { lines?: TextLine[] | undefined; text: string; secondLine: string }): TextLine[] {
  return activeTextLines(customization.lines ?? [customization.text, ...customization.secondLine.split(/\n| \/ /)].map((text) => ({ text, font: DEFAULT_STAMP_FONT })));
}