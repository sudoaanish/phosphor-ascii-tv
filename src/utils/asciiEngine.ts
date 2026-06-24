
import { ASCIICharacterSet, ASCIIColorMode } from "../types";

export const CHIPSET_MAP: Record<ASCIICharacterSet, string> = {
  standard: "@#S%?*+;:-.      ",
  blocks: "█▓▒░ ",
  binary: "10 ",
  matrix: "日ハミヒーツシナナモコシマ10 ",
  vibrant: "MWN$@%#&876543210?!;:---...      ",
  custom: "@#%*+=-:. "
};

// Returns color information for canvas rendering
export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export function lookupChar(brightness: number, charSet: string, invert: boolean = false): string {
  const len = charSet.length;
  let index = Math.floor((brightness / 255) * (len - 1));
  if (invert) {
    index = len - 1 - index;
  }
  // Clamp index safety
  index = Math.max(0, Math.min(len - 1, index));
  return charSet[index];
}

// Convert style name to color channels
export function getColorsForPixel(
  rawRGB: RGBColor,
  colorMode: ASCIIColorMode,
  brightnessFactor: number // e.g. 1.0
): RGBColor {
  // Apply brightness tuning to raw values
  const r = Math.min(255, Math.max(0, rawRGB.r * brightnessFactor));
  const g = Math.min(255, Math.max(0, rawRGB.g * brightnessFactor));
  const b = Math.min(255, Math.max(0, rawRGB.b * brightnessFactor));

  const luma = 0.299 * r + 0.587 * g + 0.114 * b;

  switch (colorMode) {
    case 'monochrome':
      // Paper white
      return { r: luma, g: luma, b: luma };
      
    case 'green':
      // Classic IBM Phosphor (0x00FF66 / rgb(0, 240, 100)) scaled by luminance
      return { 
        r: Math.floor(luma * 0.1), 
        g: Math.floor(luma * 0.95), 
        b: Math.floor(luma * 0.2) 
      };

    case 'amber':
      // DEC VT100 Amber glow (0xFFB000) scaled by luminance
      return { 
        r: Math.floor(luma * 1.0), 
        g: Math.floor(luma * 0.7), 
        b: 0 
      };

    case 'cyberpunk':
      // Neon cyan and crimson magenta hybrid based on horizontal positioning or pixel luminance
      // Split high luma to magenta pink, lower luma to cyan azul
      if (luma > 128) {
        return { r: 255, g: 0, b: 180 }; // Pink magenta
      } else {
        return { r: 0, g: 240, b: 255 }; // Cyan
      }

    case 'rgb':
    default:
      return { r, g, b };
  }
}
