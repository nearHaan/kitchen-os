import React from 'react';
import { useKitchenStore } from '../store/useKitchenStore';
import { Play, Pause, RotateCcw, Cpu, Zap, Activity, Thermometer, ShieldAlert } from 'lucide-react';

export const DashboardHeader: React.FC = () => {
  const { config, stats, tick, togglePause, setSpeedMultiplier, setSchedulerMode, resetSimulation } = useKitchenStore();

  const handleModeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSchedulerMode(e.target.value as 'pull' | 'push');
  };

  return (
    <header className="glass-panel border-cyber-border/40 p-4 flex flex-col xl:flex-row items-center justify-between gap-4 mb-4 select-none relative">
      <div className="crt-scanline"></div>
      
      {/* Title & Core Tech Specs */}
      <div className="flex items-center gap-3 w-full xl:w-auto">
        <div className="bg-cyber-glow/10 p-2 rounded-lg border border-cyber-glow/30 animate-pulse-slow">
          <Cpu className="w-6 h-6 text-cyber-glow" />
        </div>
        <div>
          <h1 className="text-xl font-black font-mono tracking-widest text-glow-green text-cyber-glow flex items-center gap-2">
            KITCHEN_OS <span className="text-xs bg-cyber-glow/20 text-cyber-glow px-1.5 py-0.5 rounded border border-cyber-glow/30 font-sans tracking-normal font-medium">v1.0.4 - ACTIVE</span>
          </h1>
          <p className="text-xs text-cyber-muted font-mono uppercase tracking-wider">
            AI-Agentic Decentralized Task Orchestration Kernel • Tick: <span className="text-cyber-text font-bold">{tick}s</span>
          </p>
        </div>
      </div>

      {/* Control Console */}
      <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto justify-start xl:justify-end">
        {/* Core Algorithm Selector */}
        <div className="flex items-center gap-2 bg-cyber-bg border border-cyber-border/80 px-3 py-1.5 rounded-lg">
          <Zap className="w-4 h-4 text-cyber-accent" />
          <span className="text-xs font-mono text-cyber-muted uppercase">Scheduler:</span>
          <select 
            value={config.schedulerMode} 
            onChange={handleModeChange}
            className="bg-transparent text-xs font-mono text-cyber-text focus:outline-none cursor-pointer font-semibold"
          >
            <option value="pull" className="bg-cyber-card text-cyber-text">PULL (AI Out-of-Order)</option>
            <option value="push" className="bg-cyber-card text-cyber-text">PUSH (Naive FIFO)</option>
          </select>
        </div>

        {/* Speed Frequency Multiplier */}
        <div className="flex items-center bg-cyber-bg border border-cyber-border/80 rounded-lg p-0.5">
          <span className="text-[10px] font-mono text-cyber-muted px-2 uppercase">Freq:</span>
          {([1, 2, 5, 10] as const).map((mult) => (
            <button
              key={mult}
              onClick={() => setSpeedMultiplier(mult)}
              className={`px-2.5 py-1 text-xs font-mono rounded-md transition-all ${
                config.speedMultiplier === mult
                  ? 'bg-cyber-accent/20 text-cyber-accent border border-cyber-accent/40 font-bold'
                  : 'text-cyber-muted hover:text-cyber-text'
              }`}
            >
              {mult}Hz
            </button>
          ))}
        </div>

        {/* Play/Pause/Reset Keys */}
        <div className="flex items-center gap-2">
          <button
            onClick={togglePause}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-all border ${
              config.isPaused
                ? 'bg-cyber-glow/20 border-cyber-glow/40 text-cyber-glow hover:bg-cyber-glow/30'
                : 'bg-cyber-danger/20 border-cyber-danger/40 text-cyber-danger hover:bg-cyber-danger/30'
            }`}
          >
            {config.isPaused ? (
              <>
                <Play className="w-3.5 h-3.5 fill-current" /> EXECUTE
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" /> HALT
              </>
            )}
          </button>

          <button
            onClick={resetSimulation}
            className="p-1.5 rounded-lg bg-cyber-bg border border-cyber-border hover:border-cyber-muted text-cyber-muted hover:text-cyber-text transition-all"
            title="Master Kernel Reset"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hardware Diagnostic Telemetry */}
      <div className="flex flex-wrap items-center gap-4 w-full xl:w-auto xl:border-l xl:border-cyber-border xl:pl-4 justify-between xl:justify-start">
        {/* Diagnostic 1: System Health */}
        <div className="flex items-center gap-2">
          {stats.systemHealth < 80 ? (
            <ShieldAlert className="w-4 h-4 text-cyber-danger animate-bounce" />
          ) : (
            <Activity className="w-4 h-4 text-cyber-glow animate-pulse" />
          )}
          <div>
            <div className="text-[10px] text-cyber-muted font-mono uppercase">System Health</div>
            <div className={`text-sm font-black font-mono leading-none ${
              stats.systemHealth < 60 ? 'text-cyber-danger' : stats.systemHealth < 85 ? 'text-cyber-warning' : 'text-cyber-glow'
            }`}>
              {stats.systemHealth}%
            </div>
          </div>
        </div>

        {/* Diagnostic 2: Freshness Score */}
        <div className="flex items-center gap-2">
          <Thermometer className="w-4 h-4 text-cyber-info" />
          <div>
            <div className="text-[10px] text-cyber-muted font-mono uppercase">Avg Freshness</div>
            <div className="text-sm font-black font-mono text-cyber-info leading-none">
              {stats.averageFreshnessScore > 0 ? `${stats.averageFreshnessScore}%` : 'N/A'}
            </div>
          </div>
        </div>

        {/* Diagnostic 3: Core Load */}
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-cyber-accent" />
          <div>
            <div className="text-[10px] text-cyber-muted font-mono uppercase">Core Load</div>
            <div className="text-sm font-black font-mono text-cyber-accent leading-none">
              {stats.overallUtilization}%
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
