import React, { useRef, useEffect } from 'react';
import { useKitchenStore } from '../store/useKitchenStore';
import { Clock, Layers } from 'lucide-react';
import { STATION_INSTANCES } from '../scheduler/schedulerEngine';

export const CommandCenter: React.FC = () => {
  const { orders, tasks, tick, selectedOrderId, setSelectedOrderId } = useKitchenStore();
  const timelineRef = useRef<HTMLDivElement>(null);

  // Focus window: from tick - 30 to tick + 270 (300 seconds window)
  const windowStart = Math.max(0, tick - 40);
  const windowDuration = 260; // 260s window
  const windowEnd = windowStart + windowDuration;

  // Map a tick to horizontal percentage position
  const getXPos = (taskTick: number) => {
    const pct = ((taskTick - windowStart) / windowDuration) * 100;
    return `${Math.max(-10, Math.min(110, pct))}%`;
  };

  const getWidth = (start: number, end: number) => {
    const duration = end - start;
    const pct = (duration / windowDuration) * 100;
    return `${Math.max(1, Math.min(100, pct))}%`;
  };

  const activeOrders = orders.filter((o) => o.status !== 'completed');

  // Trigger auto-scroll on tick change if necessary
  useEffect(() => {
    if (timelineRef.current) {
      // Logic to auto-scroll grid if overflowed, but since we map to a fixed viewport, it updates reactively.
    }
  }, [tick]);

  const getTaskColorClass = (state: string, isHighlighted: boolean) => {
    let base = '';
    switch (state) {
      case 'completed':
        base = 'bg-cyber-info/20 border-cyber-info text-cyber-info';
        break;
      case 'running':
        base = 'bg-cyber-glow/20 border-cyber-glow text-cyber-glow animate-pulse';
        break;
      case 'blocked':
        base = 'bg-cyber-danger/35 border-cyber-danger text-cyber-danger animate-bounce';
        break;
      case 'waiting':
        base = 'bg-cyber-accent/25 border-cyber-accent text-cyber-accent';
        break;
      default:
        base = 'bg-cyber-muted/10 border-cyber-border text-cyber-muted';
        break;
    }
    return `${base} ${isHighlighted ? 'ring-1 ring-white/60 shadow-lg shadow-white/5 z-20' : 'opacity-70 hover:opacity-100'}`;
  };

  return (
    <div className="glass-panel border-cyber-border/40 p-4 h-full flex flex-col justify-between">
      {/* Timeline Header */}
      <div className="flex flex-wrap items-center justify-between border-b border-cyber-border/50 pb-2 mb-3 gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyber-glow" />
          <h2 className="text-sm font-black font-mono tracking-wider text-cyber-text">AI_TIMELINE_SCHEDULER (GANTT_PROFILER)</h2>
        </div>
        
        {/* Order highlighting bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-mono text-cyber-muted uppercase mr-1">View Buffer:</span>
          {activeOrders.length === 0 ? (
            <span className="text-[9px] font-mono text-cyber-muted">No jobs</span>
          ) : (
            activeOrders.map((o) => (
              <button
                key={o.id}
                onClick={() => setSelectedOrderId(o.id)}
                className={`px-2 py-0.5 rounded text-[9px] font-mono border transition-all ${
                  selectedOrderId === o.id
                    ? 'bg-cyber-glow/15 border-cyber-glow text-cyber-glow font-bold'
                    : 'bg-cyber-bg/50 border-cyber-border text-cyber-muted hover:text-cyber-text'
                }`}
              >
                {o.orderNumber}
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Gantt Grid */}
      <div className="flex-grow overflow-x-hidden relative flex flex-col justify-between select-none">
        
        {/* Background Grid Lines */}
        <div className="absolute inset-0 timeline-grid pointer-events-none rounded opacity-80" />

        {/* Dispatch "Now" line (clock cycle marker) */}
        <div 
          className="absolute top-0 bottom-0 w-0.5 bg-cyber-glow z-30 border-l border-cyber-glow/40 pointer-events-none"
          style={{ left: getXPos(tick) }}
        >
          <div className="absolute -top-1 -left-12 bg-cyber-glow text-cyber-bg text-[8px] font-black font-mono px-1 rounded shadow-sm border border-cyber-glow tracking-tighter">
            DISPATCH_CLK
          </div>
        </div>

        {/* Sync Barrier lines (Driver Arrival times) */}
        {activeOrders.map((order) => {
          const x = getXPos(order.targetFreshnessTick);
          const isHighlighted = selectedOrderId === order.id;
          return (
            <div 
              key={`barrier-${order.id}`}
              className={`absolute top-0 bottom-0 w-0.5 z-25 border-l border-dashed pointer-events-none transition-all duration-300 ${
                isHighlighted ? 'border-cyber-accent border-2 opacity-95' : 'border-cyber-muted/30 opacity-40'
              }`}
              style={{ left: x }}
            >
              <div className={`absolute bottom-0 -left-12 text-[7px] font-black font-mono px-1 rounded shadow-sm border truncate max-w-[80px] ${
                isHighlighted ? 'bg-cyber-accent text-cyber-text border-cyber-accent' : 'bg-cyber-bg text-cyber-muted border-cyber-border'
              }`}>
                {order.orderNumber}_SYNC
              </div>
            </div>
          );
        })}

        {/* Timeline Rows (Stations) */}
        <div className="flex-grow space-y-1 relative" ref={timelineRef}>
          {STATION_INSTANCES.map((station) => {
            // Find tasks scheduled or running on this station
            const stationTasks = tasks.filter(
              (t) => t.stationId === station.id && 
              t.scheduledEndTick > windowStart && 
              t.scheduledStartTick < windowEnd
            );

            return (
              <div 
                key={station.id} 
                className="h-[30px] flex items-center relative border-b border-cyber-border/25 last:border-0"
              >
                {/* Station Label (Row Label) */}
                <div className="w-[110px] shrink-0 font-mono text-[9px] font-bold text-cyber-muted uppercase border-r border-cyber-border/40 pr-2 truncate z-10 bg-cyber-bg/85">
                  {station.name.replace(' Core', '').replace(' Unit', '').replace(' Line', '')}
                </div>

                {/* Task Slots */}
                <div className="flex-grow relative h-full">
                  {stationTasks.map((task) => {
                    const isHighlighted = selectedOrderId === task.orderId;
                    const left = getXPos(task.actualStartTick ?? task.scheduledStartTick);
                    const width = getWidth(
                      task.actualStartTick ?? task.scheduledStartTick,
                      task.actualEndTick ?? task.scheduledEndTick
                    );

                    return (
                      <div
                        key={task.id}
                        onClick={() => setSelectedOrderId(task.orderId)}
                        className={`absolute top-1 bottom-1 border rounded px-1.5 flex items-center justify-between overflow-hidden cursor-pointer select-none transition-all text-[8px] font-mono font-semibold ${getTaskColorClass(
                          task.state,
                          isHighlighted
                        )}`}
                        style={{ left, width }}
                        title={`[${task.orderNumber}] ${task.itemName} - ${task.instruction}`}
                      >
                        <span className="truncate pr-1">
                          {task.orderNumber} • {task.instruction.split(' ')[0]} {task.instruction.split(' ')[1] || ''}
                        </span>
                        
                        {/* Batch flag / latency warnings */}
                        {task.simdBatchedWith && task.simdBatchedWith.length > 0 && (
                          <span className="bg-cyber-glow/30 text-cyber-glow border border-cyber-glow/50 px-0.5 rounded text-[6px] shrink-0 font-bold scale-90">
                            SIMD
                          </span>
                        )}
                        {task.state === 'blocked' && (
                          <span className="text-[7px] text-cyber-danger shrink-0 font-black animate-pulse">
                            STALL
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Timeline Footer Legend */}
      <div className="flex items-center justify-between border-t border-cyber-border/40 pt-2 mt-2 text-[8px] font-mono text-cyber-muted">
        <div className="flex items-center gap-1">
          <Clock className="w-3 h-3 text-cyber-muted" />
          <span>VIEWPORT: {windowStart}s to {windowEnd}s (SCALE: 1s/px)</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyber-accent/30 border border-cyber-accent" />
            <span>WAITING</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyber-glow/30 border border-cyber-glow animate-pulse" />
            <span>RUNNING</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyber-info/30 border border-cyber-info" />
            <span>COMPLETED</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-cyber-danger/30 border border-cyber-danger animate-bounce" />
            <span className="text-cyber-danger font-bold">PIPELINE_STALL</span>
          </div>
        </div>
      </div>
    </div>
  );
};
