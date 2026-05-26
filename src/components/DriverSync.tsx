import React, { useState } from 'react';
import { useKitchenStore } from '../store/useKitchenStore';
import { Truck, AlertTriangle, Plus, Zap, RefreshCw } from 'lucide-react';
import { RECIPES } from '../scheduler/recipes';

export const DriverSync: React.FC = () => {
  const { orders, drivers, triggerDriverInterrupt, createOrder } = useKitchenStore();
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [customEta, setCustomEta] = useState<number>(200);

  const handleToggleItem = (itemId: string) => {
    setSelectedItems((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleCompileOrder = () => {
    if (selectedItems.length === 0) return;
    createOrder(selectedItems, customEta);
    setSelectedItems([]);
  };

  const activeOrders = orders.filter((o) => o.status !== 'completed');

  return (
    <div className="glass-panel border-cyber-border/40 p-4 h-full flex flex-col justify-between gap-4">
      {/* SECTION 1: Driver Sync & Interrupts */}
      <div className="flex-grow overflow-y-auto pr-1">
        <div className="flex items-center justify-between border-b border-cyber-border/50 pb-2 mb-3">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-cyber-info" />
            <h2 className="text-sm font-black font-mono tracking-wider text-cyber-text">DRIVER_SYNC (INTERRUPT_I/O)</h2>
          </div>
          <span className="text-[10px] font-mono text-cyber-muted font-bold">TELEMETRY_PORT</span>
        </div>

        {activeOrders.length === 0 ? (
          <div className="text-center py-6 text-xs text-cyber-muted font-mono bg-cyber-bg/25 border border-cyber-border/20 rounded-lg">
            No active drivers in routing queue.
          </div>
        ) : (
          <div className="space-y-3">
            {activeOrders.map((order) => {
              const driver = drivers[order.driverId];
              if (!driver) return null;

              return (
                <div key={order.id} className="p-3 bg-cyber-bg/50 border border-cyber-border/60 rounded-lg flex flex-col gap-2">
                  {/* Driver Header */}
                  <div className="flex justify-between items-start gap-1">
                    <div>
                      <h4 className="text-xs font-black font-mono text-cyber-text flex items-center gap-1.5 uppercase">
                        {driver.name}
                      </h4>
                      <div className="text-[9px] font-mono text-cyber-muted uppercase">
                        Linking Order: {order.orderNumber} ({order.items.length} {order.items.length === 1 ? 'item' : 'items'})
                      </div>
                    </div>
                    <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded uppercase border ${
                      driver.status === 'arrived'
                        ? 'bg-cyber-glow/15 border-cyber-glow/30 text-cyber-glow'
                        : 'bg-cyber-info/15 border-cyber-info/30 text-cyber-info animate-pulse'
                    }`}>
                      {driver.status}
                    </span>
                  </div>

                  {/* GPS Tracking Line */}
                  <div className="mt-1">
                    <div className="flex justify-between text-[9px] font-mono text-cyber-muted mb-1">
                      <span>GPS PROGRESS: {driver.gpsProgress}%</span>
                      <span>ETA: <strong className="text-cyber-text">{driver.currentEtaSeconds}s</strong></span>
                    </div>
                    
                    {/* Linear Tracking Map */}
                    <div className="h-2 bg-cyber-darkBorder/80 border border-cyber-border/40 rounded-full relative overflow-hidden flex items-center">
                      <div 
                        className="h-full bg-gradient-to-r from-cyber-info/20 to-cyber-info/60 rounded-full transition-all duration-1000"
                        style={{ width: `${driver.gpsProgress}%` }}
                      />
                      <div 
                        className="absolute w-3.5 h-3.5 bg-cyber-info rounded-full flex items-center justify-center border border-cyber-bg shadow-md shadow-cyber-info/40 transition-all duration-1000"
                        style={{ left: `calc(${driver.gpsProgress}% - 7px)` }}
                      >
                        <Truck className="w-2.5 h-2.5 text-cyber-bg" />
                      </div>
                    </div>
                  </div>

                  {/* Interrupt Command Keys */}
                  {driver.status !== 'arrived' && (
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <button
                        onClick={() => triggerDriverInterrupt(order.id, 60)}
                        className="flex items-center justify-center gap-1 px-2 py-1 rounded bg-cyber-danger/10 hover:bg-cyber-danger/25 border border-cyber-danger/30 text-cyber-danger font-mono text-[9px] font-bold transition-all"
                        title="Simulate GPS latency / delay"
                      >
                        <AlertTriangle className="w-3 h-3" /> DELAY (+60s)
                      </button>

                      <button
                        onClick={() => triggerDriverInterrupt(order.id, -30)}
                        disabled={driver.currentEtaSeconds <= 40}
                        className="flex items-center justify-center gap-1 px-2 py-1 rounded bg-cyber-glow/10 hover:bg-cyber-glow/25 border border-cyber-glow/30 text-cyber-glow font-mono text-[9px] font-bold transition-all disabled:opacity-50"
                        title="Simulate short-cut / speedup"
                      >
                        <RefreshCw className="w-3 h-3" /> ADVANCE (-30s)
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 2: Order compiler (Instruction Spawner) */}
      <div className="border-t border-cyber-border/50 pt-4 flex-shrink-0">
        <div className="flex items-center justify-between border-b border-cyber-border/40 pb-2 mb-3">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-cyber-accent" />
            <h2 className="text-sm font-black font-mono tracking-wider text-cyber-text font-bold">ORDER_COMPILER (INSTRUCTION_BUFF)</h2>
          </div>
          <span className="text-[10px] font-mono text-cyber-muted uppercase">LOAD_BIN</span>
        </div>

        {/* Menu selections */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          {Object.values(RECIPES).map((recipe) => {
            const isSelected = selectedItems.includes(recipe.item_id);
            return (
              <button
                key={recipe.item_id}
                onClick={() => handleToggleItem(recipe.item_id)}
                className={`p-2 border rounded-lg text-left font-mono text-[10px] transition-all flex flex-col justify-between gap-1 select-none relative ${
                  isSelected 
                    ? 'bg-cyber-accent/15 border-cyber-accent text-cyber-accent' 
                    : 'bg-cyber-darkBorder/40 border-cyber-border/40 text-cyber-muted hover:border-cyber-muted/50 hover:text-cyber-text'
                }`}
              >
                <div className="font-bold truncate text-cyber-text uppercase">{recipe.item_name}</div>
                <div className="flex justify-between text-[8px]">
                  <span>EST: {recipe.total_estimated_time_seconds}s</span>
                  {isSelected && (
                    <span className="bg-cyber-accent text-cyber-bg font-bold px-1 rounded">LOADED</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Driver ETA Slider */}
        <div className="mb-3 px-1">
          <div className="flex justify-between text-[9px] font-mono text-cyber-muted mb-1">
            <span>DRIVER_ETA_BIAS:</span>
            <span><strong className="text-cyber-accent">{customEta}s</strong></span>
          </div>
          <input
            type="range"
            min="60"
            max="450"
            step="10"
            value={customEta}
            onChange={(e) => setCustomEta(Number(e.target.value))}
            className="w-full h-1 bg-cyber-border rounded-lg appearance-none cursor-pointer accent-cyber-accent focus:outline-none"
          />
        </div>

        {/* Compile trigger */}
        <button
          onClick={handleCompileOrder}
          disabled={selectedItems.length === 0}
          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg font-mono text-xs font-bold transition-all border bg-cyber-accent text-cyber-bg border-cyber-accent hover:bg-cyber-accent/90 disabled:opacity-40 disabled:pointer-events-none"
        >
          <Plus className="w-4 h-4 text-cyber-bg" /> COMPILE_INSTRUCTION_PACK
        </button>
      </div>
    </div>
  );
};
