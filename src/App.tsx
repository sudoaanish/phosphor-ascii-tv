import React, { useState, useEffect, useCallback } from 'react';
import { ASCIISettings, ActiveMedia, CLICommandLog } from './types';
import TerminalScreen from './components/TerminalScreen';
import TerminalPrompt from './components/TerminalPrompt';
import DashboardController from './components/DashboardController';
import { executeCommand } from './utils/commandProcessor';
import { Terminal, Cpu, Info } from 'lucide-react';

export default function App() {
  const [settings, setSettings] = useState<ASCIISettings>({
    colorMode: 'green',
    charSet: 'standard',
    customChars: '@#%*+=-:. ',
    fps: 30,
    resolution: 110,
    brightness: 100,
    contrast: 100,
    invert: false,
    colorDithering: false,
  });

  const [activeMedia, setActiveMedia] = useState<ActiveMedia | null>(null);
  const [playbackState, setPlaybackState] = useState<'idle' | 'playing' | 'paused' | 'loading'>('idle');
  const [logs, setLogs] = useState<CLICommandLog[]>([]);

  // Setup welcome sequence logs
  useEffect(() => {
    const defaultWelcomeLogs: CLICommandLog[] = [
      {
        id: 'boot-1',
        command: '',
        output: '========================================= \n   ___  ____   ___ ___ ___   _______     __\n  / _ \\/ ___| / __|_ _|_ _| |_   _\\ \\   / /\n / /_\\ \\___ \\| |    | | | |    | |  \\ \\ / / \n/ ___  |___) | |___ | | | |    | |  \\ V /  \n/_/   \\_\\____/ \\___|___|___|   |_|    \\_/   \n=========================================\nREAL-TIME TERMINAL-ACCELERATED VIDEO RENDERER',
        timestamp: new Date().toLocaleTimeString(),
        type: 'system'
      },
      {
        id: 'boot-2',
        command: '',
        output: `[DRIVERS] Loading CUDA Kernels ... OK\n[DEVICES] CRT Monitor [VT-100 Compliant] online.\n[PORTS] Listening on secure ingress route: 3000.\n[SYS] Target framerate initialized at: 30 FPS.`,
        timestamp: new Date().toLocaleTimeString(),
        type: 'system'
      },
      {
        id: 'boot-3',
        command: '',
        output: 'Type "help" to view the terminal handbook, or use the CRT controllers on the sidebar cards to instantly play streams!',
        timestamp: new Date().toLocaleTimeString(),
        type: 'output'
      }
    ];
    setLogs(defaultWelcomeLogs);
  }, []);

  const logMessage = useCallback((msg: string, type: 'input' | 'output' | 'error' | 'success' | 'system' = 'output') => {
    setLogs(prev => [
      ...prev,
      {
        id: `log-${Date.now()}-${Math.random()}`,
        command: '',
        output: msg,
        timestamp: new Date().toLocaleTimeString(),
        type
      }
    ]);
  }, []);

  const handleExecuteCommand = useCallback((commandStr: string) => {
    // 1. Log direct client input
    setLogs(prev => [
      ...prev,
      {
        id: `cmd-${Date.now()}`,
        command: commandStr,
        output: '',
        timestamp: new Date().toLocaleTimeString(),
        type: 'input'
      }
    ]);

    // 2. Delegate execution logic to processor
    executeCommand(commandStr, settings, activeMedia, {
      setSettings,
      setActiveMedia,
      setPlaybackState,
      clearLogs: () => setLogs([]),
      logMessage
    });
  }, [settings, activeMedia, logMessage]);

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col font-sans relative antialiased overflow-x-hidden selection:bg-emerald-500 selection:text-black">
      
      {/* Glow Overlay */}
      <div className="absolute top-0 left-0 right-0 h-1 pointer-events-none bg-emerald-500/20 shadow-[0_0_80px_rgba(16,185,129,0.2)]" />
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Main Header */}
      <header className="border-b border-[#1f293d] bg-[#0b0f19]/80 backdrop-blur-md px-6 py-4 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded bg-amber-500/10 border border-amber-500/20 text-amber-500 animate-pulse">
            <Terminal className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-sm tracking-wider font-extrabold uppercase text-white">ASCII-TV COMMAND BOX</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-400 font-mono text-3xs font-semibold uppercase tracking-wider border border-emerald-900/30">VT-100 CRT</span>
            </div>
            <p className="text-3xs font-mono text-slate-500 uppercase mt-0.5">Dual-channel media transcoding console & shell terminal</p>
          </div>
        </div>

        <div className="hidden sm:flex items-center space-x-6 text-2xs font-mono">
          <div className="flex items-center space-x-2 text-slate-400">
            <Cpu className="h-4 w-4 text-cyan-500" />
            <span>DRIVER: <b className="text-slate-200">WEBGL2</b></span>
          </div>
          <div className="flex items-center space-x-2 text-slate-400">
            <Info className="h-4 w-4 text-emerald-500" />
            <span>CORE NODE: <b className="text-emerald-400">ONLINE</b></span>
          </div>
        </div>
      </header>

      {/* Main Page Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Controls Column */}
        <section className="lg:col-span-4 space-y-6">
          <DashboardController 
            settings={settings}
            onSettingsChange={setSettings}
            onLoadMedia={setActiveMedia}
            onLogMessage={logMessage}
            playbackState={playbackState}
          />
        </section>

        {/* Display Screens & Terminal Shell Prompt Column */}
        <section className="lg:col-span-8 flex flex-col space-y-6">
          <TerminalScreen 
            activeMedia={activeMedia}
            settings={settings}
            onSettingsChange={setSettings}
            onLogMessage={logMessage}
            onPlaybackStateChange={setPlaybackState}
            playbackState={playbackState}
          />

          <TerminalPrompt 
            logs={logs}
            onExecuteCommand={handleExecuteCommand}
            onClearLogs={() => setLogs([])}
          />
        </section>

      </main>

      {/* Global Status Footer */}
      <footer className="border-t border-[#121824] bg-[#05070a] px-6 py-3 font-mono text-3xs text-[#475569] flex flex-col sm:flex-row items-center justify-between gap-2 mt-auto">
        <div className="flex items-center space-x-2">
          <span>VT100 SYSTEMS EMULATOR PRO v1.2.4</span>
          <span>|</span>
          <span>USER SESSION OUTLET: OK</span>
        </div>
        <div className="flex items-center space-x-4">
          <span>UTC CURRENT: Wed Jun 24 21:35:00 2026</span>
          <span>|</span>
          <span className="text-emerald-500 font-semibold uppercase">ACCELERATOR ACTIVE: GPU CANVAS PASS</span>
        </div>
      </footer>
    </div>
  );
}
