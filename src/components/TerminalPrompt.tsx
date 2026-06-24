
import React, { useState, useRef, useEffect } from 'react';
import { CLICommandLog } from '../types';
import { Terminal, Send, ArrowRight, CornerDownLeft } from 'lucide-react';

interface TerminalPromptProps {
  logs: CLICommandLog[];
  onExecuteCommand: (commandStr: string) => void;
  onClearLogs: () => void;
}

export default function TerminalPrompt({ logs, onExecuteCommand, onClearLogs }: TerminalPromptProps) {
  const [input, setInput] = useState<string>('');
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [typedHistory, setTypedHistory] = useState<string[]>([]);
  
  const consoleBottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll log screen on update
  useEffect(() => {
    consoleBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Command input form handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = input.trim();
    if (!cmd) return;

    // Track historical submissions
    setTypedHistory(prev => [cmd, ...prev.slice(0, 49)]); // Max 50 tracking
    setHistoryIndex(-1);

    onExecuteCommand(cmd);
    setInput('');
  };

  // Autocomplete constants for shell tab completion
  const COMMANDS = [
    'help', 'play', 'stop', 'cam', 'camera', 'fps', 'res', 'resolution',
    'palette', 'chars', 'brightness', 'contrast', 'invert', 'info', 'clear'
  ];
  const PALETTES = ['monochrome', 'green', 'amber', 'rgb', 'cyberpunk'];
  const CHARSETS = ['standard', 'blocks', 'binary', 'matrix', 'vibrant', 'custom'];

  // Track Arrow Up/Down for console history retrieval, and Tab for autocompletion
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (typedHistory.length > 0 && historyIndex < typedHistory.length - 1) {
        const nextIdx = historyIndex + 1;
        setHistoryIndex(nextIdx);
        setInput(typedHistory[nextIdx]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const nextIdx = historyIndex - 1;
        setHistoryIndex(nextIdx);
        setInput(typedHistory[nextIdx]);
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setInput('');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const currentInput = input.trim();
      if (!currentInput) return;

      const parts = currentInput.split(/\s+/);
      
      if (parts.length === 1) {
        const query = parts[0].toLowerCase();
        const matches = COMMANDS.filter(cmd => cmd.startsWith(query));
        if (matches.length > 0) {
          setInput(matches[0] + ' ');
        }
      } else if (parts.length === 2) {
        const cmd = parts[0].toLowerCase();
        const argQuery = parts[1].toLowerCase();
        
        if (cmd === 'palette') {
          const matches = PALETTES.filter(p => p.startsWith(argQuery));
          if (matches.length > 0) {
            setInput(`${parts[0]} ${matches[0]}`);
          }
        } else if (cmd === 'chars') {
          const matches = CHARSETS.filter(c => c.startsWith(argQuery));
          if (matches.length > 0) {
            setInput(`${parts[0]} ${matches[0]}`);
          }
        }
      }
    }
  };

  // Quick action options
  const handleShortcutClick = (cmd: string) => {
    onExecuteCommand(cmd);
  };

  return (
    <div className="flex flex-col h-full bg-[#0a0d14] border border-[#1f293d] rounded-lg overflow-hidden font-mono text-xs shadow-xl min-h-[220px] max-h-[350px]">
      
      {/* Log Console Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#0d121f] border-b border-[#1f293d] text-[#64748b] select-none">
        <span className="flex items-center space-x-1.5 font-bold tracking-wide">
          <Terminal className="h-3.5 w-3.5 text-amber-500" />
          <span>ASCII_TUBE_SHELL v1.2</span>
        </span>
        <button 
          onClick={onClearLogs}
          className="text-2xs px-2 py-0.5 rounded border border-[#1e293b] hover:bg-slate-900 transition hover:text-slate-200"
          title="Flush Console Log Cache"
          id="btn-flush-logs"
        >
          CLEAR
        </button>
      </div>

      {/* Log Feed Frame */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2 select-text custom-scrollbar max-h-[200px]" id="terminal-scroll-viewport">
        {logs.map((log) => (
          <div key={log.id} className="leading-relaxed animate-fade-in text-2xs">
            {log.type === 'input' && (
              <div className="flex items-start text-emerald-400">
                <span className="text-[#64748b] mr-1.5 select-none">root@ascii-tube:~#</span>
                <span className="font-semibold">{log.command}</span>
              </div>
            )}
            {log.type === 'output' && (
              <div className="text-slate-300 ml-4 whitespace-pre-line leading-relaxed font-light">{log.output}</div>
            )}
            {log.type === 'success' && (
              <div className="text-emerald-500 ml-4 font-semibold">✓ {log.output}</div>
            )}
            {log.type === 'error' && (
              <div className="text-red-500 ml-4 font-bold">⚠ ERROR: {log.output}</div>
            )}
            {log.type === 'system' && (
              <div className="text-amber-500 ml-4 font-mono select-none">» {log.output}</div>
            )}
          </div>
        ))}
        <div ref={consoleBottomRef} />
      </div>

      {/* Terminal Typing Command Prompt form */}
      <form onSubmit={handleSubmit} className="p-3 bg-[#080b11] border-t border-[#1f293d] flex items-center space-x-2 relative" id="terminal-prompt-form">
        <span className="text-emerald-400 font-bold select-none whitespace-nowrap pl-1">root@ascii-tube:~#</span>
        
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck="false"
          placeholder="help | play [url] | cam | scale 80..."
          className="flex-1 bg-transparent text-emerald-300 focus:outline-none caret-emerald-400 font-semibold"
          id="terminal-input"
        />

        <button 
          type="submit"
          className="p-1 px-2.5 rounded bg-amber-600/30 text-amber-400 border border-[#b4530933] hover:bg-amber-600/40 hover:text-amber-300 transition flex items-center mb-0.5"
          title="Submit Shell Order"
          id="btn-submit-shell"
        >
          <CornerDownLeft className="h-3 w-3 mr-1" />
          <span className="text-3xs uppercase font-bold">RUN</span>
        </button>
      </form>

      {/* Recommended commands quick toolbar */}
      <div className="bg-[#05070a] px-4 py-1.5 border-t border-[#121824] flex items-center space-x-2 text-3xs text-slate-500 select-none overflow-x-auto whitespace-nowrap">
        <span className="text-[#334155] font-semibold uppercase">Quick Tools:</span>
        <button onClick={() => handleShortcutClick('help')} className="hover:text-amber-400 transition hover:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-900">help</button>
        <button onClick={() => handleShortcutClick('palette rgb')} className="hover:text-indigo-400 transition hover:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-900">color mode rgb</button>
        <button onClick={() => handleShortcutClick('palette green')} className="hover:text-emerald-400 transition hover:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-900">phosphor green</button>
        <button onClick={() => handleShortcutClick('chars blocks')} className="hover:text-cyan-400 transition hover:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-900">chars blocks</button>
        <button onClick={() => handleShortcutClick('fps 60')} className="hover:text-amber-400 transition hover:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-900">fps 60</button>
        <button onClick={() => handleShortcutClick('res ultra-low')} className="hover:text-rose-400 transition hover:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-900">res ultra-low</button>
        <button onClick={() => handleShortcutClick('stop')} className="hover:text-red-400 transition hover:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-900">stop</button>
      </div>
    </div>
  );
}
