import React, { useState } from 'react';
import { ASCIISettings, ActiveMedia, ASCIIColorMode, ASCIICharacterSet } from '../types';
import { Upload, Youtube, Play, RefreshCw, Sliders, Zap } from 'lucide-react';

interface DashboardControllerProps {
  settings: ASCIISettings;
  onSettingsChange: (settings: ASCIISettings) => void;
  onLoadMedia: (media: ActiveMedia) => void;
  onLogMessage: (msg: string, type?: 'input' | 'output' | 'error' | 'success' | 'system') => void;
  playbackState: 'idle' | 'playing' | 'paused' | 'loading';
}

const PRESET_VIDEOS = [
  {
    id: 'intro',
    title: 'Star Wars Title Roll',
    author: 'ASCII Cinema',
    duration: 180,
    src: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    type: 'upload' as const,
    thumbnail: 'https://images.unsplash.com/photo-1547483238-f400e65ccd56?auto=format&fit=crop&q=80&w=200'
  },
  {
    id: 'matrix',
    title: 'Big Buck Bunny (High Contrast)',
    author: 'Blender Foundation',
    duration: 596,
    src: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    type: 'upload' as const,
    thumbnail: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&q=80&w=200'
  },
  {
    id: 'cyber',
    title: 'Cyberpunk Neon Beats',
    author: 'Royalty-Free Loop',
    duration: 33,
    src: 'https://assets.mixkit.co/videos/preview/mixkit-neon-light-from-a-tunnel-in-a-futuristic-city-34315-large.mp4',
    type: 'upload' as const,
    thumbnail: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&q=80&w=200'
  }
];

export default function DashboardController({
  settings,
  onSettingsChange,
  onLoadMedia,
  onLogMessage,
  playbackState
}: DashboardControllerProps) {
  const [ytUrl, setYtUrl] = useState<string>('');
  const [isProcessingYt, setIsProcessingYt] = useState<boolean>(false);
  const [customCharsInput, setCustomCharsInput] = useState<string>(settings.customChars);
  const [dragActive, setDragActive] = useState<boolean>(false);

  const changeSetting = <K extends keyof ASCIISettings>(key: K, value: ASCIISettings[K]) => {
    onSettingsChange({
      ...settings,
      [key]: value
    });
  };

  const handleYoutubeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const urlStr = ytUrl.trim();
    if (!urlStr) return;

    setIsProcessingYt(true);
    onLogMessage(`[yt-dlp] Parsing stream URL query: "${urlStr}"`, 'system');

    try {
      const response = await fetch(`/api/yt-info?url=${encodeURIComponent(urlStr)}`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to pull stream metadata from backend processor.');
      }

      onLogMessage(`[yt-dlp] Successfully fetched stream headers for: "${data.title}"`, 'success');
      
      onLoadMedia({
        id: data.id,
        title: data.title,
        author: data.author,
        duration: data.duration,
        src: `/api/yt-stream?url=${encodeURIComponent(urlStr)}`,
        type: 'youtube',
        thumbnail: data.thumbnail
      });

      setYtUrl('');
    } catch (err: any) {
      console.error(err);
      onLogMessage(err.message || 'Error processing YouTube stream.', 'error');
    } finally {
      setIsProcessingYt(false);
    }
  };

  const handleFileUpload = (file: File) => {
    if (!file.type.startsWith('video/')) {
      onLogMessage(`Unsupported file format: "${file.name}". Must be a valid video.`, 'error');
      return;
    }

    onLogMessage(`Processing uploaded local file stream: "${file.name}"`, 'system');
    const objectUrl = URL.createObjectURL(file);

    onLoadMedia({
      id: `local-${Date.now()}`,
      title: file.name,
      author: 'Local File Stream',
      duration: 0,
      src: objectUrl,
      type: 'upload'
    });
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0]);
    }
  };

  const handleCustomCharsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setCustomCharsInput(text);
    changeSetting('customChars', text || '@#%*+=-:. ');
    changeSetting('charSet', 'custom');
  };

  return (
    <div className="space-y-5 select-none" id="dashboard-controller-root">
      
      {/* YouTube Stream Input */}
      <div className="bg-[#0b0f19] border border-[#1f293d] rounded-lg p-4 font-mono text-xs shadow-md">
        <div className="flex items-center space-x-2 text-amber-500 font-semibold mb-3">
          <Youtube className="h-4 w-4" />
          <span className="tracking-wide uppercase">YouTube Gateway (yt-dlp)</span>
        </div>
        
        <form onSubmit={handleYoutubeSubmit} className="flex gap-2 mb-2">
          <input
            type="text"
            value={ytUrl}
            onChange={(e) => setYtUrl(e.target.value)}
            placeholder="Paste YouTube Link or Video ID..."
            className="flex-1 bg-[#07090e] border border-[#1f293d] rounded px-3 py-2 text-slate-300 focus:outline-none focus:border-amber-500 text-xs font-mono"
            disabled={isProcessingYt || playbackState === 'loading'}
            id="yt-input-field"
          />
          <button
            type="submit"
            disabled={isProcessingYt || playbackState === 'loading'}
            className="px-3.5 py-2 rounded bg-amber-600 hover:bg-amber-700 text-white font-semibold transition flex items-center gap-1 cursor-pointer disabled:opacity-50 text-2xs"
            id="btn-load-yt"
          >
            {isProcessingYt ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <>
                <Zap className="h-3 w-3 fill-white" />
                <span>STREAM</span>
              </>
            )}
          </button>
        </form>
        <span className="text-3xs text-slate-500 leading-tight">
          Uses server-side <b>yt-dlp</b> streams for zero-buffer real-time audio and video playback.
        </span>
      </div>

      {/* Drag & Drop File Upload */}
      <div 
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-lg p-5 text-center font-mono text-xs transition cursor-pointer relative ${
          dragActive ? 'border-emerald-500 bg-emerald-950/10' : 'border-[#1f293d] bg-[#0b0f19] hover:bg-[#0d1321]'
        }`}
        id="drag-drop-zone"
      >
        <input 
          type="file"
          id="local-file-input"
          accept="video/*"
          onChange={handleFileInputChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <Upload className="h-5 w-5 text-slate-500 mx-auto mb-2 animate-bounce" />
        <div className="text-slate-300 font-semibold mb-1">Local MP4 / WebM Converter</div>
        <div className="text-3xs text-slate-500">Drag & drop files or click to browse folders</div>
      </div>

      {/* Trending Media Presets */}
      <div className="bg-[#0b0f19] border border-[#1f293d] rounded-lg p-4 font-mono text-xs">
        <div className="text-slate-400 font-semibold mb-3 uppercase tracking-wider text-2xs flex items-center justify-between">
          <span>Trending ASCII Channels</span>
          <span className="text-rose-500 text-3xs flex items-center space-x-1 animate-pulse">
            <span className="w-1.5 h-1.5 bg-rose-500 rounded-full inline-block" />
            <span>LIVE</span>
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {PRESET_VIDEOS.map((video) => (
            <button
              key={video.id}
              onClick={() => {
                onLogMessage(`Selected channel preset: "${video.title}"`, 'system');
                onLoadMedia(video);
              }}
              className="flex items-center space-x-3 p-1.5 rounded bg-[#07090e] border border-[#121824] hover:border-emerald-500/40 hover:bg-slate-900/40 text-left transition text-slate-300 capitalize text-2xs cursor-pointer group"
            >
              <img src={video.thumbnail} className="h-9 w-12 object-cover rounded border border-[#1f293d]" alt="" />
              <div className="truncate flex-1">
                <div className="font-bold truncate text-slate-200 group-hover:text-emerald-400 transition">{video.title}</div>
                <div className="text-3xs text-slate-500">{video.author}</div>
              </div>
              <Play className="h-3 w-3 text-emerald-500 shrink-0 mr-1 opacity-70 group-hover:opacity-100" />
            </button>
          ))}
        </div>
      </div>

      {/* Calibration Controls */}
      <div className="bg-[#0b0f19] border border-[#1f293d] rounded-lg p-4 font-mono text-xs space-y-4">
        <div className="flex items-center space-x-2 text-cyan-400 font-semibold border-b border-[#1f293d] pb-2">
          <Sliders className="h-4 w-4" />
          <span className="tracking-wide uppercase">CRT Matrix Calibration</span>
        </div>

        {/* Grid Column Scale */}
        <div>
          <div className="flex justify-between text-2xs mb-1.5 text-slate-400">
            <span>GRID COLUMN SCALE</span>
            <span className="text-slate-200 pr-1">{settings.resolution} cols / wide</span>
          </div>
          <input
            type="range"
            min={40}
            max={180}
            step={5}
            value={settings.resolution}
            onChange={(e) => changeSetting('resolution', parseInt(e.target.value))}
            className="w-full h-1 bg-[#07090e] border border-[#1f293d] rounded accent-cyan-500 cursor-pointer"
            id="dial-scale"
          />
          <div className="flex justify-between text-3xs text-slate-500 mt-1">
            <span>40 (FAST)</span>
            <span>120 (MEDIUM)</span>
            <span>180 (HIGH RES)</span>
          </div>
        </div>

        {/* FPS Governor */}
        <div>
          <div className="flex justify-between text-2xs mb-1.5 text-slate-400">
            <span>FRAME RATE GOVERNOR</span>
            <span className="text-slate-200 pr-1">{settings.fps} FPS</span>
          </div>
          <input
            type="range"
            min={5}
            max={60}
            step={5}
            value={settings.fps}
            onChange={(e) => changeSetting('fps', parseInt(e.target.value))}
            className="w-full h-1 bg-[#07090e] border border-[#1f293d] rounded accent-purple-500 cursor-pointer"
            id="dial-fps"
          />
          <div className="flex justify-between text-3xs text-slate-500 mt-1">
            <span>5 FPS (RETRO)</span>
            <span>30 FPS (STANDARD)</span>
            <span>60 FPS (MAX CELL RATE)</span>
          </div>
        </div>

        {/* CRT Color Phosphor Palette */}
        <div>
          <span className="text-2xs text-slate-400 block mb-1.5 uppercase">CRT Color Phosphor Mode</span>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-1">
            {(['monochrome', 'green', 'amber', 'rgb', 'cyberpunk'] as ASCIIColorMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => {
                  changeSetting('colorMode', mode);
                  onLogMessage(`CRT Color profile configured to: ${mode.toUpperCase()}`, 'system');
                }}
                className={`py-1.5 rounded font-mono text-3xs text-center border capitalize transition cursor-pointer ${
                  settings.colorMode === mode
                    ? 'bg-indigo-950/40 border-indigo-500 text-indigo-300'
                    : 'bg-[#07090e] border-[#1e293b] text-slate-400 hover:bg-[#0d1321]'
                }`}
              >
                {mode === 'green' ? 'IBM Green' : mode === 'amber' ? 'VT100 Amber' : mode}
              </button>
            ))}
          </div>
        </div>

        {/* ASCII Characters Set Preset */}
        <div>
          <span className="text-2xs text-slate-400 block mb-1.5 uppercase">ASCII Character Set Preset</span>
          <div className="grid grid-cols-2 gap-1.5">
            {(['standard', 'blocks', 'binary', 'matrix', 'vibrant'] as ASCIICharacterSet[]).map((preset) => (
              <button
                key={preset}
                onClick={() => {
                  changeSetting('charSet', preset);
                  onLogMessage(`Character matrix profile matched preset: ${preset.toUpperCase()}`, 'system');
                }}
                className={`py-1.5 rounded font-mono text-3xs text-center border capitalize transition cursor-pointer ${
                  settings.charSet === preset
                    ? 'bg-indigo-950/40 border-indigo-500 text-indigo-300'
                    : 'bg-[#07090e] border-[#1e293b] text-slate-400 hover:bg-[#0d1321]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          
          <input
            type="text"
            value={customCharsInput}
            onChange={handleCustomCharsChange}
            placeholder="Or type custom character matrix..."
            className="w-full mt-2 bg-[#07090e] border border-[#1f293d] rounded px-2.5 py-1.5 text-slate-300 text-3xs focus:outline-none focus:border-indigo-500"
            id="dial-custom-chars"
          />
        </div>

        {/* Brightness, Contrast & Inversion */}
        <div className="border-t border-[#121824] pt-3 grid grid-cols-2 gap-x-3 gap-y-3">
          <div>
            <div className="flex justify-between text-3xs text-slate-400 mb-1">
              <span>BRIGHTNESS</span>
              <span className="text-slate-200">{settings.brightness}%</span>
            </div>
            <input
              type="range"
              min={30}
              max={180}
              value={settings.brightness}
              onChange={(e) => changeSetting('brightness', parseInt(e.target.value))}
              className="w-full h-1 bg-[#07090e] border border-[#1f293d] rounded accent-emerald-500 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-3xs text-slate-400 mb-1">
              <span>CONTRAST</span>
              <span className="text-slate-200">{settings.contrast}%</span>
            </div>
            <input
              type="range"
              min={30}
              max={180}
              value={settings.contrast}
              onChange={(e) => changeSetting('contrast', parseInt(e.target.value))}
              className="w-full h-1 bg-[#07090e] border border-[#1f293d] rounded accent-emerald-500 cursor-pointer"
            />
          </div>

          <div className="col-span-2 flex items-center justify-between py-1 bg-[#07090e]/50 border border-[#121824] px-2.5 rounded">
            <span className="text-3xs text-slate-400 uppercase font-semibold">Invert Lightness</span>
            <input
              type="checkbox"
              checked={settings.invert}
              onChange={(e) => {
                changeSetting('invert', e.target.checked);
                onLogMessage(`Polarized matrix luminance direction: ${e.target.checked ? 'INVERTED' : 'NORMAL'}`, 'system');
              }}
              className="h-3.5 w-3.5 accent-emerald-500 cursor-pointer"
            />
          </div>
        </div>

      </div>

    </div>
  );
}
