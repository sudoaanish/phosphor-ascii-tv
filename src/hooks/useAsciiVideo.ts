import React, { useRef, useEffect, useState } from 'react';
import { ASCIISettings, ActiveMedia } from '../types';
import { CHIPSET_MAP, getColorsForPixel } from '../utils/asciiEngine';

interface UseAsciiVideoProps {
  activeMedia: ActiveMedia | null;
  settings: ASCIISettings;
  onPlaybackStateChange: (state: 'idle' | 'playing' | 'paused' | 'loading') => void;
  playbackState: 'idle' | 'playing' | 'paused' | 'loading';
  onLogMessage: (msg: string, type?: 'input' | 'output' | 'error' | 'success' | 'system') => void;
  displayCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

/**
 * Custom React hook managing HTML5 video decoding, webcam access,
 * requestAnimationFrame loops, and ASCII canvas transcoder rendering.
 * Optimized with Web Worker offloading and GPU-accelerated offscreen caching.
 */
export function useAsciiVideo({
  activeMedia,
  settings,
  onPlaybackStateChange,
  playbackState,
  onLogMessage,
  displayCanvasRef,
  videoRef
}: UseAsciiVideoProps) {
  const canvasHiddenRef = useRef<HTMLCanvasElement | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const cacheCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isWorkerBusyRef = useRef<boolean>(false);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.5);
  const [terminalScale, setTerminalScale] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [showSourceVideo, setShowSourceVideo] = useState<boolean>(false);
  const [renderStats, setRenderStats] = useState({ fps: 0, ms: 0, resolution: '0x0' });
  const [currentFrameAsciiText, setCurrentFrameAsciiText] = useState<string>('');

  const renderLoopRef = useRef<number | null>(null);
  const lastRenderTimeRef = useRef<number>(0);
  const frameCountRef = useRef<number>(0);
  const fpsIntervalRef = useRef<number>(0);

  const charAspect = 0.55; // Monospace character horizontal scale aspect ratio

  // 1. Initialize Web Worker and clean up on unmount
  useEffect(() => {
    // Instantiate Web Worker using Vite worker URL constructor
    const worker = new Worker(new URL('../workers/asciiWorker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;

    return () => {
      worker.terminate();
    };
  }, []);

  // 2. Setup offline canvas and time updates
  useEffect(() => {
    const canvasHidden = document.createElement('canvas');
    canvasHiddenRef.current = canvasHidden;

    const video = videoRef.current;
    const handleTimeUpdate = () => {
      if (videoRef.current) {
        setCurrentTime(videoRef.current.currentTime);
        setDuration(videoRef.current.duration || 0);
      }
    };

    if (video) {
      video.addEventListener('timeupdate', handleTimeUpdate);
    }

    return () => {
      if (renderLoopRef.current) {
        cancelAnimationFrame(renderLoopRef.current);
      }
      if (video) {
        video.removeEventListener('timeupdate', handleTimeUpdate);
        video.pause();
        video.src = '';
        video.load();
      }
    };
  }, [videoRef]);

  // 3. Clear offscreen cache when chipset, colorMode, or resolution settings change
  useEffect(() => {
    cacheCanvasRef.current = null;
  }, [settings.charSet, settings.colorMode, settings.resolution, settings.brightness, settings.contrast]);

  // 4. Respond to parent playback state changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (playbackState === 'playing') {
      video.play().catch(() => {});
      setIsPlaying(true);
    } else if (playbackState === 'paused') {
      video.pause();
      setIsPlaying(false);
    } else if (playbackState === 'idle') {
      video.pause();
      video.src = '';
      if (video.srcObject) {
        const stream = video.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
        video.srcObject = null;
      }
      setIsPlaying(false);
      clearDisplayCanvas();
    }
  }, [playbackState, videoRef]);

  // 5. Respond to loading new media URL or webcam
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (renderLoopRef.current) {
      cancelAnimationFrame(renderLoopRef.current);
      renderLoopRef.current = null;
    }

    if (!activeMedia) {
      onPlaybackStateChange('idle');
      return;
    }

    onPlaybackStateChange('loading');
    onLogMessage(`Initializing stream decoder: ${activeMedia.title}...`, 'system');

    if (activeMedia.type === 'camera') {
      onLogMessage(`Accessing webcam media stream...`, 'system');
      navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }
      })
      .then((stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.muted = true;
          videoRef.current.play()
            .then(() => {
              onPlaybackStateChange('playing');
              onLogMessage(`Webcam active. Rendering raw matrix grid...`, 'success');
              startLoop();
            });
        }
      })
      .catch((err) => {
        onLogMessage(`Webcam interface failed: ${err.message}`, 'error');
        onPlaybackStateChange('idle');
      });
    } else {
      if (video.srcObject) {
        const stream = video.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
        video.srcObject = null;
      }

      video.src = activeMedia.src;
      video.muted = isMuted;
      video.volume = volume;

      const handleCanPlay = () => {
        video.play()
          .then(() => {
            onPlaybackStateChange('playing');
            onLogMessage(`Video stream buffered successfully. Running ASCII render engine.`, 'success');
            startLoop();
          })
          .catch(() => {
            onLogMessage(`Audio/Video playback permission block. Please click Play manually.`, 'system');
            onPlaybackStateChange('paused');
            startLoop();
          });
      };

      video.addEventListener('canplay', handleCanPlay, { once: true });
      return () => {
        video.removeEventListener('canplay', handleCanPlay);
      };
    }
  }, [activeMedia, videoRef]);

  const clearDisplayCanvas = () => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0a0d14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const startLoop = () => {
    if (renderLoopRef.current) {
      cancelAnimationFrame(renderLoopRef.current);
    }
    lastRenderTimeRef.current = Date.now();
    frameCountRef.current = 0;
    fpsIntervalRef.current = Date.now();
    renderLoopRef.current = requestAnimationFrame(processFrame);
  };

  /**
   * Rebuilds the offscreen canvas containing pre-rendered glyphs
   * for uniform phosphor modes.
   */
  const rebuildCache = (
    charSizeWidth: number,
    charSizeHeight: number
  ) => {
    if (settings.colorMode === 'rgb' || settings.colorMode === 'cyberpunk') {
      cacheCanvasRef.current = null;
      return;
    }

    const canvas = document.createElement('canvas');
    const charsPreset = CHIPSET_MAP[settings.charSet] || settings.customChars;
    const numChars = charsPreset.length;
    const numSteps = 32;

    canvas.width = charSizeWidth * numChars;
    canvas.height = charSizeHeight * numSteps;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0a0d14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `bold ${charSizeHeight}px monospace`;
    ctx.textBaseline = 'top';

    for (let step = 0; step < numSteps; step++) {
      const luma = (step / (numSteps - 1)) * 255;
      const targetColor = getColorsForPixel({ r: luma, g: luma, b: luma }, settings.colorMode, 1.0);
      ctx.fillStyle = `rgb(${targetColor.r}, ${targetColor.g}, ${targetColor.b})`;

      for (let c = 0; c < numChars; c++) {
        const char = charsPreset[c];
        const drawX = c * charSizeWidth;
        const drawY = step * charSizeHeight;
        ctx.fillText(char, drawX, drawY);
      }
    }

    cacheCanvasRef.current = canvas;
  };

  /**
   * Draw the character array and color buffer to the display canvas.
   * Utilizes offscreen pre-rendered character cache for maximum performance.
   */
  const drawAsciiGrid = (
    ctxDisplay: CanvasRenderingContext2D,
    canvasDisplay: HTMLCanvasElement,
    chars: string[],
    colors: Uint8Array,
    targetWidth: number,
    targetHeight: number,
    renderStartTime: number
  ) => {
    const charSizeWidth = Math.max(2, Math.floor((canvasDisplay.width - 20) / targetWidth));
    const charSizeHeight = Math.max(3, Math.floor((canvasDisplay.height - 20) / targetHeight));

    const charsPreset = CHIPSET_MAP[settings.charSet] || settings.customChars;

    // Build the glyph cache if it has been cleared
    if (
      !cacheCanvasRef.current &&
      settings.colorMode !== 'rgb' &&
      settings.colorMode !== 'cyberpunk'
    ) {
      rebuildCache(charSizeWidth, charSizeHeight);
    }

    // Clear main viewport
    ctxDisplay.fillStyle = '#0a0d14';
    ctxDisplay.fillRect(0, 0, canvasDisplay.width, canvasDisplay.height);

    ctxDisplay.font = `bold ${charSizeHeight}px monospace`;
    ctxDisplay.textBaseline = 'top';

    const useCache = cacheCanvasRef.current !== null;
    const cacheCanvas = cacheCanvasRef.current;
    const asciiTextLines: string[] = [];

    for (let y = 0; y < targetHeight; y++) {
      const rowChars: string[] = [];
      for (let x = 0; x < targetWidth; x++) {
        const charIdx = y * targetWidth + x;
        const colorIdx = charIdx * 3;

        const character = chars[charIdx];
        rowChars.push(character);

        const r = colors[colorIdx];
        const g = colors[colorIdx + 1];
        const b = colors[colorIdx + 2];

        const drawX = 10 + x * charSizeWidth;
        const drawY = 10 + y * charSizeHeight;

        if (useCache && cacheCanvas) {
          // Paint using offscreen texture - GPU accelerated
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          const step = Math.min(31, Math.max(0, Math.floor((luma / 255) * 31)));
          const charIndex = charsPreset.indexOf(character);
          
          ctxDisplay.drawImage(
            cacheCanvas,
            (charIndex >= 0 ? charIndex : 0) * charSizeWidth,
            step * charSizeHeight,
            charSizeWidth,
            charSizeHeight,
            drawX,
            drawY,
            charSizeWidth,
            charSizeHeight
          );
        } else {
          // Direct fallback drawing
          ctxDisplay.fillStyle = `rgb(${r}, ${g}, ${b})`;
          ctxDisplay.fillText(character, drawX, drawY);
        }
      }
      asciiTextLines.push(rowChars.join(''));
    }

    // Expose plain text buffer for clipboard operations
    setCurrentFrameAsciiText(asciiTextLines.join('\n'));

    // Apply scanlines overlay
    ctxDisplay.fillStyle = 'rgba(10, 13, 20, 0.15)';
    for (let row = 0; row < canvasDisplay.height; row += 4) {
      ctxDisplay.fillRect(0, row, canvasDisplay.width, 1);
    }

    const elapsedMs = performance.now() - renderStartTime;
    setRenderStats(prev => ({
      ...prev,
      ms: parseFloat(elapsedMs.toFixed(1)),
      resolution: `${targetWidth}x${targetHeight}`
    }));
  };

  const processFrame = () => {
    const video = videoRef.current;
    const canvasHidden = canvasHiddenRef.current;
    const canvasDisplay = displayCanvasRef.current;

    if (!video || !canvasHidden || !canvasDisplay) {
      renderLoopRef.current = requestAnimationFrame(processFrame);
      return;
    }

    // Skip this frame if Web Worker is currently busy processing the previous one
    if (isWorkerBusyRef.current) {
      renderLoopRef.current = requestAnimationFrame(processFrame);
      return;
    }

    const now = Date.now();
    const elapsed = now - lastRenderTimeRef.current;
    const fpsInterval = 1000 / settings.fps;

    if (elapsed < fpsInterval) {
      renderLoopRef.current = requestAnimationFrame(processFrame);
      return;
    }

    lastRenderTimeRef.current = now - (elapsed % fpsInterval);

    frameCountRef.current++;
    if (now - fpsIntervalRef.current >= 1000) {
      setRenderStats(prev => ({
        ...prev,
        fps: frameCountRef.current
      }));
      frameCountRef.current = 0;
      fpsIntervalRef.current = now;
    }

    if (video.readyState >= video.HAVE_CURRENT_DATA) {
      const renderStartTime = performance.now();
      
      const videoWidth = video.videoWidth || 640;
      const videoHeight = video.videoHeight || 480;

      const targetWidth = settings.resolution;
      const targetHeight = Math.max(10, Math.round(targetWidth * (videoHeight / videoWidth) * charAspect));

      canvasHidden.width = targetWidth;
      canvasHidden.height = targetHeight;

      const ctxHidden = canvasHidden.getContext('2d', { willReadFrequently: true });
      const ctxDisplay = canvasDisplay.getContext('2d');

      if (ctxHidden && ctxDisplay) {
        ctxHidden.drawImage(video, 0, 0, targetWidth, targetHeight);
        const imgData = ctxHidden.getImageData(0, 0, targetWidth, targetHeight);
        
        // Zero-copy: Transfer the underlying ArrayBuffer
        const buffer = imgData.data.buffer;
        const charsPreset = CHIPSET_MAP[settings.charSet] || settings.customChars;

        if (workerRef.current) {
          isWorkerBusyRef.current = true;

          workerRef.current.onmessage = (e) => {
            isWorkerBusyRef.current = false;
            const { chars, colorsBuffer } = e.data;
            const colors = new Uint8Array(colorsBuffer);

            // Paint computed frames on layout load
            drawAsciiGrid(ctxDisplay, canvasDisplay, chars, colors, targetWidth, targetHeight, renderStartTime);
          };

          workerRef.current.postMessage({
            dataBuffer: buffer,
            targetWidth,
            targetHeight,
            settings,
            charsPreset
          }, [buffer]);
        }
      }
    }

    renderLoopRef.current = requestAnimationFrame(processFrame);
  };

  const togglePlay = () => {
    if (!activeMedia) {
      onLogMessage('No active video loaded. Use commands or select presets.', 'error');
      return;
    }
    if (isPlaying) {
      onPlaybackStateChange('paused');
      onLogMessage('ASCII rendering suspended.', 'system');
    } else {
      onPlaybackStateChange('playing');
      onLogMessage('ASCII rendering active.', 'success');
    }
  };

  const handleStop = () => {
    onPlaybackStateChange('idle');
    onLogMessage('Reset terminal playback feed.', 'system');
  };

  const handleMuteToggle = () => {
    const video = videoRef.current;
    if (video) {
      const state = !isMuted;
      video.muted = state;
      setIsMuted(state);
      onLogMessage(`System Audio: ${state ? 'MUTED' : 'UNMUTED'}`, 'system');
    }
  };

  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    const video = videoRef.current;
    if (video) {
      video.volume = newVol;
      if (newVol > 0 && isMuted) {
        video.muted = false;
        setIsMuted(false);
      }
    }
  };

  const handleSeek = (percentage: number) => {
    const video = videoRef.current;
    if (video && video.duration) {
      video.currentTime = (percentage / 100) * video.duration;
    }
  };

  const adjustZoom = (amount: number) => {
    setTerminalScale(prev => Math.max(0.5, Math.min(2, prev + amount)));
  };

  return {
    isPlaying,
    isMuted,
    volume,
    terminalScale,
    currentTime,
    duration,
    showSourceVideo,
    setShowSourceVideo,
    renderStats,
    currentFrameAsciiText,
    togglePlay,
    handleStop,
    handleMuteToggle,
    handleVolumeChange,
    handleSeek,
    adjustZoom
  };
}
