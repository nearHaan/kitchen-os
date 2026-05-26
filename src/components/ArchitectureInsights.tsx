import React, { useEffect, useRef } from 'react';
import { useKitchenStore } from '../store/useKitchenStore';
import { Terminal, Shield, Shuffle, Columns, RefreshCw, Cpu } from 'lucide-react';

export const ArchitectureInsights: React.FC = () => {
  const { logs, stats, tasks } = useKitchenStore();
  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom of terminal when logs change
  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Determine tasks inside pipeline stages
  // Pipeline: Prep (prep_station_cold) -> Cook (flat_top_grill, fryer, beverage_station) -> Assemble (assembly_station) -> Package (expeditor_station)
  const getTasksInStage = (stage: 'prep' | 'cook' | 'assemble' | 'package') => {
    return tasks.filter((t) => {
      if (t.state !== 'running') return false;
      const hw = t.hardwareRequired;
      if (stage === 'prep') return hw === 'prep_station_cold';
      if (stage === 'cook') return hw === 'flat_top_grill' || hw === 'fryer' || hw === 'beverage_station';
      if (stage === 'assemble') return hw === 'assembly_station';
      if (stage === 'package') return hw === 'expeditor_station';
      return false;
    });
  };

  const prepStage = getTasksInStage('prep');
  const cookStage = getTasksInStage('cook');
  const assembleStage = getTasksInStage('assemble');
  const packageStage = getTasksInStage('package');

  return (
    <div className="glass-panel border-cyber-border/40 p-4 h-full grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* LEFT COLUMN: Hardware Event Log (Terminal) */}
      <div className="lg:col-span-5 flex flex-col h-full justify-between min-h-[220px]">
        <div className="flex items-center justify-between border-b border-cyber-border/50 pb-2 mb-2 shrink-0">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-cyber-glow" />
            <h2 className="text-sm font-black font-mono tracking-wider text-cyber-text">AUDIT_LOG (KERN_TERMINAL)</h2>
          </div>
          <span className="text-[8px] font-mono text-cyber-glow bg-cyber-glow/10 border border-cyber-glow/30 px-1 py-0.5 rounded animate-pulse">
            TTY_SYS_OK
          </span>
        </div>

        {/* Scrolling logs container */}
        <div className="flex-grow bg-cyber-darkBorder/90 border border-cyber-border/50 rounded-lg p-2.5 font-mono text-[9px] overflow-y-auto max-h-[240px] lg:max-h-[300px] flex flex-col gap-1.5 shadow-inner">
          {logs.length === 0 ? (
            <div className="text-cyber-muted italic text-center py-8">
              Initializing kernel instruction logging... Standby.
            </div>
          ) : (
            logs.map((log) => {
              let color = 'text-cyber-text';
              if (log.type === 'success') color = 'text-cyber-glow';
              if (log.type === 'warning') color = 'text-cyber-warning';
              if (log.type === 'danger') color = 'text-cyber-danger';

              return (
                <div key={log.id} className="leading-normal flex items-start gap-1">
                  <span className="text-cyber-muted shrink-0">[{log.tick}s]</span>
                  <span className={`${color}`}>{log.message}</span>
                </div>
              );
            })
          )}
          <div ref={terminalEndRef} />
        </div>
      </div>

      {/* CENTER COLUMN: Instruction Pipeline stages */}
      <div className="lg:col-span-4 flex flex-col justify-between">
        <div className="flex items-center justify-between border-b border-cyber-border/50 pb-2 mb-2">
          <div className="flex items-center gap-2">
            <Columns className="w-4 h-4 text-cyber-accent" />
            <h2 className="text-sm font-black font-mono tracking-wider text-cyber-text">STAGE_REGISTERS (PIPELINE)</h2>
          </div>
          <span className="text-[10px] font-mono text-cyber-muted">CYC_RATE</span>
        </div>

        {/* Pipeline Stage Visual Blocks */}
        <div className="flex-grow flex flex-col gap-2.5 justify-center py-1">
          {/* Stage 1: PREP */}
          <div className="bg-cyber-bg/30 border border-cyber-border/40 p-2 rounded-lg relative">
            <div className="flex justify-between items-center mb-1 text-[8px] font-mono text-cyber-muted">
              <span>STAGE_1: PREFETCH (PREP)</span>
              <span className="text-cyber-info font-bold">L1 CACHE</span>
            </div>
            <div className="h-6 flex items-center justify-center gap-1.5 bg-cyber-darkBorder/60 rounded border border-cyber-border/20 text-[9px] font-mono">
              {prepStage.length === 0 ? (
                <span className="text-cyber-muted/30 italic">PIPELINE_FREE</span>
              ) : (
                prepStage.map((t) => (
                  <span key={t.id} className="bg-cyber-info/10 text-cyber-info border border-cyber-info/30 px-1 rounded font-bold truncate max-w-[80px]">
                    {t.orderNumber}-{t.stepId}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Stage 2: COOK */}
          <div className="bg-cyber-bg/30 border border-cyber-border/40 p-2 rounded-lg relative">
            <div className="flex justify-between items-center mb-1 text-[8px] font-mono text-cyber-muted">
              <span>STAGE_2: EXECUTE (COOK)</span>
              <span className="text-cyber-danger font-bold">ALU CORE</span>
            </div>
            <div className="h-6 flex items-center justify-center gap-1.5 bg-cyber-darkBorder/60 rounded border border-cyber-border/20 text-[9px] font-mono">
              {cookStage.length === 0 ? (
                <span className="text-cyber-muted/30 italic">PIPELINE_FREE</span>
              ) : (
                cookStage.map((t) => (
                  <span key={t.id} className="bg-cyber-danger/10 text-cyber-danger border border-cyber-danger/30 px-1 rounded font-bold truncate max-w-[80px]">
                    {t.orderNumber}-{t.stepId}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Stage 3: ASSEMBLE */}
          <div className="bg-cyber-bg/30 border border-cyber-border/40 p-2 rounded-lg relative">
            <div className="flex justify-between items-center mb-1 text-[8px] font-mono text-cyber-muted">
              <span>STAGE_3: MERGE (ASSEMBLE)</span>
              <span className="text-cyber-accent font-bold">CROSSBAR</span>
            </div>
            <div className="h-6 flex items-center justify-center gap-1.5 bg-cyber-darkBorder/60 rounded border border-cyber-border/20 text-[9px] font-mono">
              {assembleStage.length === 0 ? (
                <span className="text-cyber-muted/30 italic">PIPELINE_FREE</span>
              ) : (
                assembleStage.map((t) => (
                  <span key={t.id} className="bg-cyber-accent/10 text-cyber-accent border border-cyber-accent/30 px-1 rounded font-bold truncate max-w-[80px]">
                    {t.orderNumber}-{t.stepId}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Stage 4: PACKAGE */}
          <div className="bg-cyber-bg/30 border border-cyber-border/40 p-2 rounded-lg relative">
            <div className="flex justify-between items-center mb-1 text-[8px] font-mono text-cyber-muted">
              <span>STAGE_4: COMMIT (PACKAGE)</span>
              <span className="text-cyber-glow font-bold">WRITEBACK</span>
            </div>
            <div className="h-6 flex items-center justify-center gap-1.5 bg-cyber-darkBorder/60 rounded border border-cyber-border/20 text-[9px] font-mono">
              {packageStage.length === 0 ? (
                <span className="text-cyber-muted/30 italic">PIPELINE_FREE</span>
              ) : (
                packageStage.map((t) => (
                  <span key={t.id} className="bg-cyber-glow/10 text-cyber-glow border border-cyber-glow/30 px-1 rounded font-bold truncate max-w-[80px]">
                    {t.orderNumber}-{t.stepId}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Optimization Metrics & CS Meta */}
      <div className="lg:col-span-3 flex flex-col justify-between">
        <div className="flex items-center justify-between border-b border-cyber-border/50 pb-2 mb-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyber-info" />
            <h2 className="text-sm font-black font-mono tracking-wider text-cyber-text">COMPILER_STAT (TELEMETRY)</h2>
          </div>
          <span className="text-[10px] font-mono text-cyber-muted">CACHE_HIT</span>
        </div>

        {/* CS Metaphors diagnostic readout */}
        <div className="flex-grow flex flex-col justify-around gap-2 py-1 font-mono text-[10px]">
          {/* SIMD batch count */}
          <div className="p-2 bg-cyber-bg/50 border border-cyber-border/60 rounded-lg flex items-center justify-between">
            <div>
              <div className="font-bold text-cyber-text flex items-center gap-1 uppercase">
                <Shuffle className="w-3.5 h-3.5 text-cyber-glow" /> SIMD Batches
              </div>
              <div className="text-[8px] text-cyber-muted mt-0.5">Instruction parallelism merges</div>
            </div>
            <span className="text-lg font-black text-cyber-glow text-glow-green">{stats.simdBatchCount}</span>
          </div>

          {/* Pipeline Stalls count */}
          <div className="p-2 bg-cyber-bg/50 border border-cyber-border/60 rounded-lg flex items-center justify-between">
            <div>
              <div className="font-bold text-cyber-text flex items-center gap-1 uppercase">
                <RefreshCw className="w-3.5 h-3.5 text-cyber-danger" /> Pipeline Stalls
              </div>
              <div className="text-[8px] text-cyber-muted mt-0.5">Upstream dependency blockages</div>
            </div>
            <span className="text-lg font-black text-cyber-danger text-glow-orange">{stats.pipelineStalls}</span>
          </div>

          {/* Push vs Pull compiler highlights */}
          <div className="p-2 bg-cyber-accent/5 border border-cyber-accent/25 rounded-lg flex flex-col gap-1.5">
            <div className="font-bold text-cyber-text flex items-center gap-1 uppercase text-cyber-accent text-[9px]">
              <Shield className="w-3.5 h-3.5" /> PULL ORCHESTRATION PROFILE
            </div>
            <p className="text-[8px] text-cyber-muted leading-relaxed">
              Pull-based compilation back-schedules tasks from Driver ETA. This defers execution, buffers materials, and aligns assembly merge times, boosting freshness scores by <span className="text-cyber-glow font-bold">~40%</span> over naive Push FIFO dispatching.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
