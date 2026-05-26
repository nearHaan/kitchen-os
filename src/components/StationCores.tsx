import React from 'react';
import { useKitchenStore } from '../store/useKitchenStore';
import { Thermometer, Cpu, Play } from 'lucide-react';

export const StationCores: React.FC = () => {
  const { stations, tasks, tick } = useKitchenStore();

  const getStationLabel = (type: string) => {
    switch (type) {
      case 'flat_top_grill': return 'THERMAL_UNIT';
      case 'fryer': return 'HYDRO_FRY';
      case 'prep_station_cold': return 'COLD_PREP_LANE';
      case 'beverage_station': return 'FLUID_DISPENSE';
      case 'assembly_station': return 'COLLATE_STRUCT';
      case 'expeditor_station': return 'DISPATCH_I/O';
      default: return 'CORE';
    }
  };

  return (
    <div className="glass-panel border-cyber-border/40 p-4 h-full flex flex-col">
      <div className="flex items-center justify-between border-b border-cyber-border/50 pb-2 mb-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-cyber-accent" />
          <h2 className="text-sm font-black font-mono tracking-wider text-cyber-text">STATION_CORES (CPU_ARRAY)</h2>
        </div>
        <span className="text-[10px] font-mono bg-cyber-accent/15 text-cyber-accent px-1.5 py-0.5 rounded border border-cyber-accent/30 uppercase">
          10 Active Functional Units
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 overflow-y-auto flex-grow pr-1 max-h-[500px] lg:max-h-none">
        {stations.map((station) => {
          // Get the current running task details
          const activeTask = tasks.find((t) => t.id === station.currentTaskId);
          const totalTicks = station.utilizationTime + station.idleTime;
          const utilizationRate = totalTicks > 0 ? Math.round((station.utilizationTime / totalTicks) * 100) : 0;
          
          // Progress bar for active task
          let progressPercent = 0;
          let remainingSeconds = 0;
          if (activeTask && activeTask.actualStartTick !== undefined) {
            const elapsed = tick - activeTask.actualStartTick;
            progressPercent = Math.min(100, Math.round((elapsed / activeTask.durationSeconds) * 100));
            remainingSeconds = Math.max(0, activeTask.durationSeconds - elapsed);
          }

          // Build SVG Sparkline points for load history
          const points = station.loadHistory
            .map((val, idx) => `${idx * 8},${40 - (val / 100) * 35}`)
            .join(' ');

          return (
            <div 
              key={station.id}
              className={`p-3 rounded-lg border flex flex-col justify-between transition-all duration-300 relative ${
                activeTask 
                  ? 'bg-cyber-card border-cyber-accent/40 shadow-inner shadow-cyber-accent/5' 
                  : 'bg-cyber-bg/40 border-cyber-border/40'
              }`}
            >
              {/* Top Row: Core Metadata */}
              <div className="flex items-start justify-between gap-1 mb-2">
                <div className="overflow-hidden">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${activeTask ? 'bg-cyber-glow animate-ping' : 'bg-cyber-muted'}`} />
                    <span className="text-[10px] font-mono text-cyber-muted uppercase tracking-wider block truncate">
                      {getStationLabel(station.type)}
                    </span>
                  </div>
                  <h3 className="text-xs font-black font-mono text-cyber-text truncate uppercase leading-tight mt-0.5">
                    {station.name.replace(' Core', '').replace(' Unit', '').replace(' Line', '')}
                  </h3>
                </div>

                <div className="flex flex-col items-end">
                  <span className={`text-[10px] font-mono font-bold flex items-center gap-0.5 ${
                    station.temperature > 150 ? 'text-cyber-danger' : station.temperature > 80 ? 'text-cyber-warning' : 'text-cyber-muted'
                  }`}>
                    <Thermometer className="w-3 h-3" />
                    {station.temperature}°C
                  </span>
                  <span className="text-[9px] font-mono text-cyber-muted">{utilizationRate}% UT</span>
                </div>
              </div>

              {/* Sparkline Load History */}
              <div className="h-8 w-full bg-cyber-darkBorder/40 border border-cyber-border/30 rounded p-0.5 overflow-hidden flex items-center justify-center relative mb-2">
                <svg className="w-full h-full" viewBox="0 0 152 40" preserveAspectRatio="none">
                  <polyline
                    fill="none"
                    stroke={activeTask ? 'rgb(16, 185, 129)' : 'rgb(98, 110, 140)'}
                    strokeWidth="1.5"
                    points={points}
                  />
                  {/* Subtle grid lines in sparkline */}
                  <line x1="0" y1="20" x2="152" y2="20" stroke="rgba(255,255,255,0.05)" strokeDasharray="3,3" />
                </svg>
                <span className="absolute bottom-0.5 right-1 text-[8px] font-mono text-cyber-muted tracking-tight">UTIL_LOG</span>
              </div>

              {/* Bottom Details: Core Active Register / Idle state */}
              <div className="flex-grow flex flex-col justify-end">
                {activeTask ? (
                  <div className="bg-cyber-darkBorder/60 border border-cyber-border/60 rounded p-1.5 text-[10px] font-mono">
                    <div className="flex items-center justify-between text-[9px] text-cyber-accent font-semibold">
                      <span className="truncate">ORD {activeTask.orderNumber}</span>
                      <span className="flex items-center gap-0.5 shrink-0">
                        <Play className="w-2.5 h-2.5 text-cyber-glow shrink-0 animate-pulse fill-current" />
                        {remainingSeconds}s
                      </span>
                    </div>
                    <div className="text-cyber-text font-bold truncate mt-0.5 uppercase tracking-wide">
                      {activeTask.itemName}
                    </div>
                    <div className="text-cyber-muted truncate text-[9px] mt-0.5">
                      {activeTask.instruction}
                    </div>
                    
                    {/* CPU Pipeline register details */}
                    <div className="flex items-center gap-1.5 mt-2 bg-cyber-bg/50 p-1 rounded border border-cyber-border/20 text-[8px] text-cyber-muted justify-between">
                      <span>REG: {activeTask.stepId}</span>
                      {activeTask.simdBatchedWith && activeTask.simdBatchedWith.length > 0 && (
                        <span className="bg-cyber-glow/15 text-cyber-glow border border-cyber-glow/30 px-1 rounded font-bold">
                          SIMD x{activeTask.simdBatchedWith.length + 1}
                        </span>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="h-1 bg-cyber-border/40 rounded-full mt-2 overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-cyber-accent to-cyber-glow rounded-full transition-all duration-1000"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="bg-cyber-darkBorder/20 border border-cyber-border/20 rounded p-2 text-center text-[10px] font-mono text-cyber-muted/65 italic flex items-center justify-center gap-1.5 h-[80px]">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyber-muted/30 border border-cyber-muted/20 animate-pulse" />
                    REGISTER_FREE (CORE_IDLE)
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
