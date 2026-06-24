/**
 * Web Worker for real-time video frame ASCII transcoding.
 * Performs contrast/brightness calibration, color mapping, and luma lookups in the background.
 */

function lookupChar(brightness: number, charSet: string, invert: boolean = false): string {
  const len = charSet.length;
  let index = Math.floor((brightness / 255) * (len - 1));
  if (invert) {
    index = len - 1 - index;
  }
  return charSet[Math.max(0, Math.min(len - 1, index))];
}

function getColorsForPixel(
  r: number,
  g: number,
  b: number,
  colorMode: string,
  brightnessFactor: number
) {
  const finalR = Math.min(255, Math.max(0, r * brightnessFactor));
  const finalG = Math.min(255, Math.max(0, g * brightnessFactor));
  const finalB = Math.min(255, Math.max(0, b * brightnessFactor));

  const luma = 0.299 * finalR + 0.587 * finalG + 0.114 * finalB;

  switch (colorMode) {
    case 'monochrome':
      return { r: luma, g: luma, b: luma };
      
    case 'green':
      return { 
        r: Math.floor(luma * 0.1), 
        g: Math.floor(luma * 0.95), 
        b: Math.floor(luma * 0.2) 
      };

    case 'amber':
      return { 
        r: Math.floor(luma * 1.0), 
        g: Math.floor(luma * 0.7), 
        b: 0 
      };

    case 'cyberpunk':
      if (luma > 128) {
        return { r: 255, g: 0, b: 180 };
      } else {
        return { r: 0, g: 240, b: 255 };
      }

    case 'rgb':
    default:
      return { r: finalR, g: finalG, b: finalB };
  }
}

self.onmessage = (e: MessageEvent) => {
  const {
    dataBuffer,
    targetWidth,
    targetHeight,
    settings,
    charsPreset
  } = e.data;

  const data = new Uint8ClampedArray(dataBuffer);
  const brightnessOffset = (settings.brightness - 100) * 1.5;
  const contrastRatio = settings.contrast / 100;
  const colorMode = settings.colorMode;
  const invert = settings.invert;
  const brightnessFactor = settings.brightness / 100;

  const chars = new Array(targetHeight * targetWidth);
  const colors = new Uint8Array(targetHeight * targetWidth * 3);

  let colorIdx = 0;
  let charIdx = 0;

  for (let y = 0; y < targetHeight; y++) {
    for (let x = 0; x < targetWidth; x++) {
      const idx = (y * targetWidth + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      let luma = 0.299 * r + 0.587 * g + 0.114 * b;
      luma = (luma - 128) * contrastRatio + 128 + brightnessOffset;
      luma = Math.max(0, Math.min(255, luma));

      const character = lookupChar(luma, charsPreset, invert);
      const targetColor = getColorsForPixel(r, g, b, colorMode, brightnessFactor);

      chars[charIdx++] = character;
      colors[colorIdx++] = targetColor.r;
      colors[colorIdx++] = targetColor.g;
      colors[colorIdx++] = targetColor.b;
    }
  }

  // Post back with transferable ArrayBuffer for zero-copy performance
  (self as any).postMessage({
    chars,
    colorsBuffer: colors.buffer
  }, [colors.buffer]);
};
