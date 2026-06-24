/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ASCIIColorMode = 'monochrome' | 'green' | 'amber' | 'rgb' | 'cyberpunk';

export type ASCIICharacterSet = 'standard' | 'blocks' | 'binary' | 'matrix' | 'vibrant' | 'custom';

export type VideoSource = 'upload' | 'youtube' | 'camera' | 'synthesizer';

export type VideoResolutionPreset = 'ultra-low' | 'low' | 'medium' | 'high' | 'custom';

export interface ActiveMedia {
  id: string;
  title: string;
  author: string;
  duration: number; // in seconds
  src: string;      // block URL or API stream url or cam stream
  type: VideoSource;
  thumbnail?: string;
}

export interface CLICommandLog {
  id: string;
  command: string;
  output: string;
  timestamp: string;
  type: 'input' | 'output' | 'error' | 'success' | 'system';
}

export interface ASCIISettings {
  colorMode: ASCIIColorMode;
  charSet: ASCIICharacterSet;
  customChars: string;
  fps: number;
  resolution: number; // Target width in columns
  brightness: number;  // 0 - 200 (100 is default)
  contrast: number;    // 0 - 200 (100 is default)
  invert: boolean;
  colorDithering: boolean;
}
