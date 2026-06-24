import React from 'react';
import { ASCIISettings, ActiveMedia, ASCIIColorMode, ASCIICharacterSet } from '../types';

export interface CommandActions {
  setSettings: React.Dispatch<React.SetStateAction<ASCIISettings>>;
  setActiveMedia: React.Dispatch<React.SetStateAction<ActiveMedia | null>>;
  setPlaybackState: React.Dispatch<React.SetStateAction<'idle' | 'playing' | 'paused' | 'loading'>>;
  clearLogs: () => void;
  logMessage: (msg: string, type?: 'input' | 'output' | 'error' | 'success' | 'system') => void;
}

/**
 * Execute terminal commands and trigger state updates via callbacks.
 */
export function executeCommand(
  commandStr: string,
  settings: ASCIISettings,
  activeMedia: ActiveMedia | null,
  actions: CommandActions
): void {
  const parts = commandStr.trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const args = parts.slice(1);

  if (!cmd) return;

  switch (cmd) {
    case 'clear':
      actions.clearLogs();
      break;

    case 'help':
      actions.logMessage(
        `---- VT-100 SHELL OPERATIONAL COMMANDS ----\n` +
        `help                          - Show this interactive directory\n` +
        `play [youtube-url]            - Request and stream YouTube link in ASCII\n` +
        `stop                          - Reset active media decoder stream\n` +
        `cam / camera                 - Connect client-side camera matrix\n` +
        `fps [5-60]                    - Govern rendering frame intervals\n` +
        `res [40-180]                  - Configure cellular column width scale\n` +
        `palette [color-mode]          - Set phosphor values: monochrome | green | amber | rgb | cyberpunk\n` +
        `chars [preset]                - Set charset style: standard | blocks | binary | matrix | vibrant\n` +
        `brightness [30-180]           - Calibrate brightness\n` +
        `contrast [30-180]             - Calibrate contrast\n` +
        `invert                        - Invert luminant mapping direction\n` +
        `info                          - Print diagnostic playback specifications`
      );
      break;

    case 'play': {
      const urlArgs = args.join(' ');
      if (!urlArgs) {
        actions.logMessage('Streaming error: Direct URL or file path matches missing.', 'error');
        break;
      }

      if (urlArgs.startsWith('http://') || urlArgs.startsWith('https://')) {
        actions.logMessage(`Connecting node crawler backend for: ${urlArgs}`, 'system');
        actions.setPlaybackState('loading');
        
        fetch(`/api/yt-info?url=${encodeURIComponent(urlArgs)}`)
          .then(res => res.json())
          .then(data => {
            if (data.success) {
              actions.setActiveMedia({
                id: data.id,
                title: data.title,
                author: data.author,
                duration: data.duration,
                src: `/api/yt-stream?url=${encodeURIComponent(urlArgs)}`,
                type: 'youtube',
                thumbnail: data.thumbnail
              });
              actions.logMessage(`[yt-dlp] Resolved streaming headers for: "${data.title}"`, 'success');
            } else {
              throw new Error(data.error);
            }
          })
          .catch(err => {
            actions.logMessage(`Decoding stream error: ${err.message || 'Stream validation block'}`, 'error');
            actions.setPlaybackState('idle');
          });
      } else {
        actions.logMessage(`URL parse failed. Use standard YouTube links (e.g. play https://www.youtube.com/watch?v=...)`, 'error');
      }
      break;
    }

    case 'stop':
      actions.setActiveMedia(null);
      actions.setPlaybackState('idle');
      actions.logMessage('Active stream decoder terminated.', 'system');
      break;

    case 'cam':
    case 'camera':
      actions.setActiveMedia({
        id: 'cam',
        title: 'Live Camera Capture',
        author: 'Local Device Stream',
        duration: 0,
        src: '',
        type: 'camera'
      });
      break;

    case 'fps': {
      const rate = parseInt(args[0], 10);
      if (isNaN(rate) || rate < 5 || rate > 60) {
        actions.logMessage('Governor constraint: FPS parameter must be between 5 and 60.', 'error');
      } else {
        actions.setSettings(prev => ({ ...prev, fps: rate }));
        actions.logMessage(`Frame governor speed bounds capped at: ${rate} FPS`, 'success');
      }
      break;
    }

    case 'res':
    case 'resolution': {
      const sizeArg = args[0];
      if (!sizeArg) {
        actions.logMessage(`Specify columns width (40 to 180). Example: res 80`, 'system');
        break;
      }

      let sizeNum = parseInt(sizeArg, 10);
      if (sizeArg === 'ultra-low') sizeNum = 40;
      else if (sizeArg === 'low') sizeNum = 70;
      else if (sizeArg === 'medium') sizeNum = 110;
      else if (sizeArg === 'high') sizeNum = 160;

      if (isNaN(sizeNum) || sizeNum < 20 || sizeNum > 200) {
        actions.logMessage('Calibration error: Res columns must be between 20 and 200.', 'error');
      } else {
        actions.setSettings(prev => ({ ...prev, resolution: sizeNum }));
        actions.logMessage(`Grid resolution horizontal scale mapped to: ${sizeNum} display cells`, 'success');
      }
      break;
    }

    case 'palette': {
      const mode = args[0]?.toLowerCase() as ASCIIColorMode;
      const validModes: ASCIIColorMode[] = ['monochrome', 'green', 'amber', 'rgb', 'cyberpunk'];
      
      if (!validModes.includes(mode)) {
        actions.logMessage(`Invalid color mode. Supported palettes: monochrome | green | amber | rgb | cyberpunk`, 'error');
      } else {
        actions.setSettings(prev => ({ ...prev, colorMode: mode }));
        actions.logMessage(`Color matrix scheme calibrated: ${mode.toUpperCase()}`, 'success');
      }
      break;
    }

    case 'chars': {
      const set = args[0]?.toLowerCase() as ASCIICharacterSet;
      const validSets: ASCIICharacterSet[] = ['standard', 'blocks', 'binary', 'matrix', 'vibrant', 'custom'];
      
      if (!validSets.includes(set)) {
        actions.logMessage(`Invalid character set. Supported presets: standard | blocks | binary | matrix | vibrant`, 'error');
      } else {
        actions.setSettings(prev => ({ ...prev, charSet: set }));
        actions.logMessage(`Display matrix chipset selected: ${set.toUpperCase()}`, 'success');
      }
      break;
    }

    case 'brightness': {
      const num = parseInt(args[0], 10);
      if (isNaN(num) || num < 30 || num > 180) {
        actions.logMessage('Calibration value bounds exceeded: Brightness range [30 - 180]', 'error');
      } else {
        actions.setSettings(prev => ({ ...prev, brightness: num }));
        actions.logMessage(`Luminance profile adjustment set: ${num}%`, 'success');
      }
      break;
    }

    case 'contrast': {
      const num = parseInt(args[0], 10);
      if (isNaN(num) || num < 30 || num > 180) {
        actions.logMessage('Calibration value bounds exceeded: Contrast range [30 - 180]', 'error');
      } else {
        actions.setSettings(prev => ({ ...prev, contrast: num }));
        actions.logMessage(`Polarized pixel contrast threshold set: ${num}%`, 'success');
      }
      break;
    }

    case 'invert':
      actions.setSettings(prev => {
        const state = !prev.invert;
        actions.logMessage(`Polarized matrix luminance direction: ${state ? 'INVERTED' : 'NORMAL'}`, 'system');
        return { ...prev, invert: state };
      });
      break;

    case 'info':
      if (!activeMedia) {
        actions.logMessage('Status diagnostics: No media channel buffered.', 'system');
      } else {
        actions.logMessage(
          `Buffered Track ID: ${activeMedia.id}\n` +
          `Type / Driver: ${activeMedia.type.toUpperCase()} / ASCII Accelerated\n` +
          `Title / File: "${activeMedia.title}"\n` +
          `Author Channel: ${activeMedia.author}\n` +
          `Scale Column Width: ${settings.resolution} cols\n` +
          `Frequency Limit: ${settings.fps} FPS`
        );
      }
      break;

    default:
      actions.logMessage(`Command block unrecognized: "${cmd}". Type "help" to view VT-100 system guidelines.`, 'error');
  }
}
