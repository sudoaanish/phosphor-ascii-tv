import React, { useRef } from 'react';
import { ASCIISettings, ActiveMedia } from '../types';
import { useAsciiVideo } from '../hooks/useAsciiVideo';
import { Play, Pause, Square, RefreshCw, ZoomIn, ZoomOut, Volume2, VolumeX, Eye, Copy, Download } from 'lucide-react';

interface TerminalScreenProps {
  activeMedia: ActiveMedia | null;
  settings: ASCIISettings;
  onSettingsChange: (settings: ASCIISettings) => void;
  onLogMessage: (msg: string, type?: 'input' | 'output' | 'error' | 'success' | 'system') => void;
  onPlaybackStateChange: (state: 'idle' | 'playing' | 'paused' | 'loading') => void;
  playbackState: 'idle' | 'playing' | 'paused' | 'loading';
}

const scanlinesStyle: React.CSSProperties = {
  background: `linear-gradient(
    rgba(18, 16, 16, 0) 50%, 
    rgba(0, 0, 0, 0.25) 50%
  ), linear-gradient(
    90deg, 
    rgba(255, 0, 0, 0.06), 
    rgba(0, 255, 0, 0.02), 
    rgba(0, 0, 255, 0.06)
  )`,
  backgroundSize: '100% 4px, 6px 100%'
};

const crtGradientStyle: React.CSSProperties = {
  background: 'radial-gradient(circle, rgba(16, 185, 129, 0.05) 0%, rgba(0, 0, 0, 0.4) 100%)'
};

export default function TerminalScreen({
  activeMedia,
  settings,
  onLogMessage,
  onPlaybackStateChange,
  playbackState
}: TerminalScreenProps) {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const {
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
  } = useAsciiVideo({
    activeMedia,
    settings,
    onPlaybackStateChange,
    playbackState,
    onLogMessage,
    displayCanvasRef,
    videoRef
  });

  const durationPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;

  const formatTime = (secs: number) => {
    if (isNaN(secs) || !isFinite(secs)) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleCopyAscii = () => {
    if (!currentFrameAsciiText) {
      onLogMessage('No active ASCII frame to copy.', 'error');
      return;
    }
    navigator.clipboard.writeText(currentFrameAsciiText)
      .then(() => {
        onLogMessage('ASCII frame copied to clipboard successfully.', 'success');
      })
      .catch((err) => {
        onLogMessage(`Clipboard copy failed: ${err.message || err}`, 'error');
      });
  };

  const handleTakeSnapshot = () => {
    const canvas = displayCanvasRef.current;
    if (!canvas) {
      onLogMessage('No canvas element available for snapshot.', 'error');
      return;
    }
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `ascii-snapshot-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onLogMessage('PNG snapshot saved successfully.', 'success');
    } catch (err: any) {
      onLogMessage(`Snapshot export failed: ${err.message || err}`, 'error');
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#07090e] border border-[#1f293d] rounded-lg overflow-hidden shadow-2xl relative" id="crt-terminal-root">
      
      {/* Terminal Title Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#0d121f] border-b border-[#1f293d] select-none text-xs font-mono">
        <div className="flex items-center space-x-2">
          <div className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" />
          <div className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
          <span className="text-[#64748b] ml-1">TERMINAL SCREEN - MONSTRUM-CRT-1985 [ACTIVE]</span>
        </div>
        
        {/* Realtime FPS and Stats */}
        <div className="flex items-center space-x-4 text-[#10b981]">
          <span className="flex items-center space-x-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10b981] animate-ping" />
            <span>{renderStats.fps} FPS</span>
          </span>
          <span className="text-slate-500">|</span>
          <span>{renderStats.ms}ms FRAME</span>
          <span className="text-slate-500">|</span>
          <span>CELLS: {renderStats.resolution}</span>
        </div>
      </div>

      {/* Main ASCII Screen Canvas Grid */}
      <div className="flex-1 overflow-auto bg-[#0a0d14] p-2 flex items-center justify-center relative cursor-crosshair min-h-[300px] max-h-[600px] border-b border-[#1f293d]">
        {/* Analog Scanline Overlay */}
        <div style={scanlinesStyle} className="absolute inset-0 pointer-events-none opacity-[0.03]" />
        
        {/* Radial Glass Curvature Shader Glow */}
        <div style={crtGradientStyle} className="absolute inset-0 pointer-events-none mix-blend-screen opacity-[0.05]" />
        
        {/* Dynamic Canvas element drawn on directly */}
        <canvas 
          ref={displayCanvasRef}
          width={840}
          height={480}
          style={{ transform: `scale(${terminalScale})`, transition: 'transform 0.1s ease' }}
          className="rounded shadow-inner border border-emerald-950/20 max-w-full"
          id="crt-screen-viewport"
        />

        {/* Unified Source Video Thumbnail Mirror */}
        <video 
          ref={videoRef}
          crossOrigin="anonymous"
          playsInline
          loop
          className={showSourceVideo && activeMedia ? "absolute bottom-4 right-4 w-32 h-auto rounded border border-indigo-500/40 bg-black shadow-2xl z-50 animate-fade-in" : "hidden"}
        />

        {/* Floating loading or placeholder screen overlay */}
        {!activeMedia && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0a0d14]/90 p-8 text-center font-mono select-none" id="inactive-screen-overlay">
            <div className="text-emerald-500/80 uppercase text-lg tracking-wider mb-2 font-semibold">ASCII CORE BOOT SUCCESSFUL</div>
            <div className="text-xs text-[#64748b] max-w-md mb-6 leading-relaxed">
              System standing by for media source command. Type standard terminal command or click presets on the control panel card to initialize.
            </div>
            <div className="flex space-x-3 text-2xs text-[#475569] border border-[#1e293b] p-3 rounded bg-[#0d1321]">
              <div><span className="text-amber-500">play [youtube-url]</span> - watch YouTube</div>
              <div>|</div>
              <div><span className="text-emerald-500">cam</span> - live camera</div>
              <div>|</div>
              <div><span className="text-cyan-500">help</span> - list all</div>
            </div>
          </div>
        )}

        {playbackState === 'loading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0a0d14]/95 font-mono">
            <RefreshCw className="h-10 w-10 text-amber-500 animate-spin mb-4" />
            <div className="text-amber-500 font-semibold tracking-widest text-sm text-center">
              BUFFERING MEDIA RETRIEVAL DIRECT SOURCE...
            </div>
            <div className="text-2xs text-[#64748b] mt-2">Bypassing YouTube security blocks. Preparing frames.</div>
          </div>
        )}
      </div>

      {/* Media Playback Seekbar & Controller Deck */}
      <div className="bg-[#0b0f19] px-4 py-3 flex flex-col md:flex-row md:items-center justify-between border-t border-[#1f293d] gap-3 font-mono">
        
        {/* Playback Progress Scrubber (Only if Standard Video) */}
        {activeMedia && activeMedia.type !== 'camera' && (
          <div className="w-full flex items-center space-x-3 text-xs text-[#64748b]">
            <span>{formatTime(currentTime)}</span>
            <input 
              type="range"
              min={0}
              max={100}
              value={durationPercentage}
              onChange={(e) => handleSeek(parseFloat(e.target.value))}
              className="flex-1 h-1.5 rounded bg-[#1e293b] appearance-none cursor-pointer accent-emerald-500"
            />
            <span>{formatTime(duration)}</span>
          </div>
        )}

        {/* Control Buttons row */}
        <div className="flex items-center justify-between w-full mt-1">
          <div className="flex items-center space-x-2">
            <button
              onClick={togglePlay}
              className={`p-2.5 rounded text-white flex items-center justify-center transition cursor-pointer ${
                isPlaying ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
              title={isPlaying ? 'Pause' : 'Play'}
              id="btn-play-pause"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-white" />}
            </button>

            <button
              onClick={handleStop}
              className="p-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
              title="Stop Track"
              id="btn-stop-stream"
            >
              <Square className="h-4 w-4 fill-slate-300" />
            </button>

            <span className="text-[#334155] font-light">|</span>

            {/* Mute and Audio Control */}
            <button
              onClick={handleMuteToggle}
              className="p-2.5 rounded bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
              title={isMuted ? 'Unmute' : 'Mute'}
              id="btn-mute-toggle"
            >
              {isMuted ? <VolumeX className="h-4 w-4 text-red-500" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <input 
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="w-16 h-1 bg-[#1e293b] rounded cursor-pointer accent-emerald-500"
              title="Scalar Volume"
            />
          </div>

          {/* Scale adjustments & diagnostics */}
          <div className="flex items-center space-x-2 text-2xs text-[#64748b]">
            {activeMedia && activeMedia.type !== 'camera' && (
              <button
                onClick={() => setShowSourceVideo(prev => !prev)}
                className={`flex items-center space-x-1 px-2.5 py-1.5 rounded transition border cursor-pointer ${
                  showSourceVideo ? 'bg-indigo-950 border-indigo-700 text-indigo-300' : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                }`}
                title="Preview direct RGB video frames"
                id="btn-preview-feed"
              >
                <Eye className="h-3 w-3" />
                <span>RAW VIEW</span>
              </button>
            )}

            {activeMedia && (
              <>
                <button
                  onClick={handleCopyAscii}
                  className="flex items-center space-x-1 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
                  title="Copy current frame as ASCII text"
                  id="btn-copy-ascii"
                >
                  <Copy className="h-3 w-3" />
                  <span>COPY ASCII</span>
                </button>
                <button
                  onClick={handleTakeSnapshot}
                  className="flex items-center space-x-1 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
                  title="Save current canvas frame as PNG"
                  id="btn-snapshot"
                >
                  <Download className="h-3 w-3" />
                  <span>SNAPSHOT</span>
                </button>
              </>
            )}

            <button
              onClick={() => adjustZoom(-0.1)}
              className="p-1 px-2 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:bg-slate-800 cursor-pointer"
              title="Zoom Out Screen Grid"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="text-slate-400 font-mono text-2xs">{Math.round(terminalScale * 100)}%</span>
            <button
              onClick={() => adjustZoom(0.1)}
              className="p-1 px-2 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:bg-slate-800 cursor-pointer"
              title="Zoom In Screen Grid"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
