import { useEffect } from 'react';
import { useKitchenStore } from './store/useKitchenStore';
import { DashboardHeader } from './components/DashboardHeader';
import { DriverSync } from './components/DriverSync';
import { CommandCenter } from './components/CommandCenter';
import { RecipeFlow } from './components/RecipeFlow';
import { StationCores } from './components/StationCores';
import { ArchitectureInsights } from './components/ArchitectureInsights';
import { ShieldAlert } from 'lucide-react';

function App() {
  const { config, advanceTick, resetSimulation, stats } = useKitchenStore();

  // Master Clock Cycle Loop
  useEffect(() => {
    // Initialize simulation with initial mock state
    resetSimulation();
  }, [resetSimulation]);

  useEffect(() => {
    if (config.isPaused) return;

    // Tick interval in ms = 1000 / clockSpeed (Hz)
    const intervalDelay = 1000 / config.speedMultiplier;
    
    const intervalId = setInterval(() => {
      advanceTick();
    }, intervalDelay);

    return () => clearInterval(intervalId);
  }, [config.isPaused, config.speedMultiplier, advanceTick]);

  return (
    <div className="min-h-screen bg-cyber-bg p-3 xl:p-4 flex flex-col font-sans relative overflow-hidden select-none">
      {/* Scanline CRT overlay for futuristic sci-fi feel */}
      <div className="absolute inset-0 bg-repeat bg-cover pointer-events-none z-50 opacity-10 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.15)_50%)] bg-[length:100%_4px]" />

      {/* Header Diagnostic Command Bar */}
      <DashboardHeader />

      {/* Main Dashboard Grid */}
      <div className="flex-grow grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Side: Order compiler & Driver Telemetry (3 cols) */}
        <div className="lg:col-span-3 xl:col-span-3 flex flex-col h-full">
          <DriverSync />
        </div>

        {/* Right Side: Main Visualization Engine (9 cols) */}
        <div className="lg:col-span-9 xl:col-span-9 flex flex-col gap-4">
          
          {/* Top Panel: Timeline Gantt Profiler */}
          <div className="h-[240px] xl:h-[260px] shrink-0">
            <CommandCenter />
          </div>

          {/* Middle Row: DAG Engine + Station Core Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 flex-grow min-h-[300px]">
            {/* DAG Graph (5 cols) */}
            <div className="xl:col-span-5 h-full">
              <RecipeFlow />
            </div>

            {/* Station grid (7 cols) */}
            <div className="xl:col-span-7 h-full">
              <StationCores />
            </div>
          </div>

          {/* Bottom Row: Hardware audit logs & Stage registers */}
          <div className="shrink-0">
            <ArchitectureInsights />
          </div>
        </div>
      </div>

      {/* Emergency Stall overlay HUD warning */}
      {stats.systemHealth < 50 && (
        <div className="fixed bottom-4 right-4 bg-cyber-danger/90 border border-cyber-danger text-cyber-text text-xs px-3 py-2 rounded-lg font-mono flex items-center gap-2 shadow-lg shadow-cyber-danger/35 z-50 animate-bounce">
          <ShieldAlert className="w-4 h-4 text-cyber-text animate-pulse" />
          <span>WARNING: PIPELINE CONGESTION DETECTED. HEALTH CRITICAL.</span>
        </div>
      )}
    </div>
  );
}

export default App;
