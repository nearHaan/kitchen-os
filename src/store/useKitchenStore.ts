import { create } from 'zustand';
import type { SimConfig, SystemStats, KitchenStation, Order, ScheduledTask, DriverInfo, TaskState } from '../types';
import { scheduleOrder, STATION_INSTANCES } from '../scheduler/schedulerEngine';
import { RECIPES } from '../scheduler/recipes';

interface KitchenStore {
  tick: number;
  config: SimConfig;
  orders: Order[];
  tasks: ScheduledTask[];
  stations: KitchenStation[];
  drivers: Record<string, DriverInfo>;
  stats: SystemStats;
  selectedOrderId: string | null;
  logs: { tick: number; id: string; message: string; type: 'info' | 'warning' | 'success' | 'danger' }[];

  // Actions
  setSpeedMultiplier: (mult: number) => void;
  setSchedulerMode: (mode: 'pull' | 'push') => void;
  togglePause: () => void;
  setSelectedOrderId: (id: string | null) => void;
  createOrder: (itemIds: string[], customDriverEta?: number) => void;
  triggerDriverInterrupt: (orderId: string, delaySeconds: number) => void;
  advanceTick: () => void;
  resetSimulation: () => void;
  addLog: (message: string, type?: 'info' | 'warning' | 'success' | 'danger') => void;
}

const INITIAL_STATIONS: KitchenStation[] = STATION_INSTANCES.map((s) => ({
  id: s.id,
  name: s.name,
  type: s.type,
  currentTaskId: null,
  utilizationTime: 0,
  idleTime: 0,
  temperature: 25.0, // Room temp
  loadHistory: Array(20).fill(0),
}));

const DRIVERS_NAMES = ['Aero-Rider 09', 'Byte-Dash 42', 'Quantum-Carr 88', 'Velocity-7', 'Core-Courier 11'];

function generateMockDriver(orderId: string, customEta?: number): DriverInfo {
  const name = DRIVERS_NAMES[Math.floor(Math.random() * DRIVERS_NAMES.length)] + ` (${orderId.slice(-4)})`;
  const eta = customEta || Math.floor(Math.random() * 200) + 200; // 200 - 400 seconds
  return {
    id: `driver-${orderId}`,
    name,
    phone: `+1 (555) 019-${Math.floor(1000 + Math.random() * 9000)}`,
    status: 'routing',
    gpsProgress: 0,
    initialEtaSeconds: eta,
    currentEtaSeconds: eta,
    hasInterrupt: false,
  };
}

export const useKitchenStore = create<KitchenStore>((set, get) => {
  // Helper to add audit log
  const addLogInternal = (
    logs: KitchenStore['logs'],
    tick: number,
    message: string,
    type: 'info' | 'warning' | 'success' | 'danger' = 'info'
  ) => {
    return [
      { tick, id: `${tick}-${Math.random()}`, message, type },
      ...logs.slice(0, 49), // Limit to last 50 logs
    ];
  };

  return {
    tick: 0,
    config: {
      speedMultiplier: 2,
      schedulerMode: 'pull',
      isPaused: true,
    },
    orders: [],
    tasks: [],
    stations: INITIAL_STATIONS,
    drivers: {},
    stats: {
      clockSpeedHz: 2,
      systemHealth: 100,
      instructionBufferDepth: 0,
      averageFreshnessScore: 0,
      overallUtilization: 0,
      simdBatchCount: 0,
      pipelineStalls: 0,
      totalOrdersCompleted: 0,
    },
    selectedOrderId: null,
    logs: [],

    addLog: (message, type = 'info') => {
      set((state) => ({
        logs: addLogInternal(state.logs, state.tick, message, type),
      }));
    },

    setSpeedMultiplier: (mult) => {
      set((state) => ({
        config: { ...state.config, speedMultiplier: mult },
        stats: { ...state.stats, clockSpeedHz: mult },
      }));
      get().addLog(`Clock frequency adjusted to ${mult}x standard cycle speed.`, 'info');
    },

    setSchedulerMode: (mode) => {
      set((state) => ({
        config: { ...state.config, schedulerMode: mode },
      }));
      get().addLog(`Orchestration algorithm switched to [${mode.toUpperCase()}] mode. Re-scheduling instruction pipelines...`, 'warning');
      
      // Re-schedule all active cooking/pending orders
      const { orders, tick, tasks } = get();
      let updatedTasks = [...tasks];

      orders.forEach((order) => {
        if (order.status === 'pending' || order.status === 'cooking') {
          // Remove scheduled tasks that haven't started yet
          const startedTaskIds = tasks
            .filter((t) => t.orderId === order.id && (t.state === 'running' || t.state === 'completed'))
            .map((t) => t.id);

          const unstartedTasks = tasks.filter((t) => t.orderId === order.id && !startedTaskIds.includes(t.id));
          updatedTasks = updatedTasks.filter((t) => !unstartedTasks.includes(t));

          const driver = get().drivers[order.driverId];
          const newScheduled = scheduleOrder(
            order,
            tick,
            mode,
            driver ? driver.currentEtaSeconds : 300,
            tasks.filter((t) => startedTaskIds.includes(t.id)) // existing running tasks
          );

          // Merge back
          newScheduled.forEach((newTask) => {
            if (!startedTaskIds.includes(newTask.id)) {
              updatedTasks.push(newTask);
            }
          });
        }
      });

      set({ tasks: updatedTasks });
    },

    togglePause: () => {
      set((state) => ({
        config: { ...state.config, isPaused: !state.config.isPaused },
      }));
      const state = get();
      get().addLog(state.config.isPaused ? 'Simulation PAUSED.' : 'Simulation RUNNING.', 'info');
    },

    setSelectedOrderId: (id) => {
      set({ selectedOrderId: id });
    },

    createOrder: (itemIds, customDriverEta) => {
      const { tick, orders, config, tasks } = get();
      const orderId = `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const orderNumber = `#${String(1000 + orders.length + 1)}`;
      
      const orderItems = itemIds.map((itemId, idx) => {
        const recipe = RECIPES[itemId] || RECIPES['item_501'];
        return {
          id: `${orderId}-item-${idx}`,
          itemId,
          name: recipe.item_name,
          recipe,
        };
      });

      const driver = generateMockDriver(orderId, customDriverEta);
      
      const newOrder: Order = {
        id: orderId,
        orderNumber,
        timestamp: new Date().toLocaleTimeString(),
        items: orderItems,
        driverId: driver.id,
        status: 'pending',
        targetFreshnessTick: tick + driver.currentEtaSeconds,
        createdAtTick: tick,
      };

      // Calculate initial timeline
      const orderTasks = scheduleOrder(newOrder, tick, config.schedulerMode, driver.currentEtaSeconds, tasks);

      // Check for SIMD batches in the newly scheduled tasks
      const newSimdCount = orderTasks.filter((t) => t.simdBatchedWith && t.simdBatchedWith.length > 0).length;

      set((state) => ({
        orders: [...state.orders, newOrder],
        drivers: { ...state.drivers, [driver.id]: driver },
        tasks: [...state.tasks, ...orderTasks],
        selectedOrderId: state.selectedOrderId ? state.selectedOrderId : orderId,
        stats: {
          ...state.stats,
          simdBatchCount: state.stats.simdBatchCount + Math.floor(newSimdCount / 2),
        },
        logs: addLogInternal(
          state.logs,
          tick,
          `New Instruction Buffer: Order ${orderNumber} queued (${orderItems.map((i) => i.name).join(', ')}). Driver ETA: ${driver.currentEtaSeconds}s.`,
          'info'
        ),
      }));
    },

    triggerDriverInterrupt: (orderId, delaySeconds) => {
      const { tick, orders, drivers, tasks, config } = get();
      const order = orders.find((o) => o.id === orderId);
      if (!order || order.status === 'completed') return;

      const driver = drivers[order.driverId];
      if (!driver) return;

      const updatedDriver = {
        ...driver,
        currentEtaSeconds: driver.currentEtaSeconds + delaySeconds,
        hasInterrupt: true,
      };

      // Recalculate target freshness tick
      const updatedOrders = orders.map((o) => {
        if (o.id === orderId) {
          return {
            ...o,
            targetFreshnessTick: o.targetFreshnessTick + delaySeconds,
          };
        }
        return o;
      });

      // Scheduler Re-computation (Hardware Interrupt Handling)
      // Recalculate scheduled times for all UNSTARTED tasks of this order
      let updatedTasks = [...tasks];
      const orderTasks = tasks.filter((t) => t.orderId === orderId);
      
      const startedTaskIds = orderTasks
        .filter((t) => t.state === 'running' || t.state === 'completed')
        .map((t) => t.id);

      const unstartedTasks = orderTasks.filter((t) => !startedTaskIds.includes(t.id));
      
      // Remove unstarted
      updatedTasks = updatedTasks.filter((t) => !unstartedTasks.includes(t));

      // Re-run schedule algorithm with updated ETA
      const recalculatedTasks = scheduleOrder(
        order,
        tick,
        config.schedulerMode,
        updatedDriver.currentEtaSeconds,
        tasks.filter((t) => t.orderId !== orderId || startedTaskIds.includes(t.id)) // include others + started tasks
      );

      // Merge back recalculated tasks that weren't started yet
      recalculatedTasks.forEach((newTask) => {
        if (!startedTaskIds.includes(newTask.id)) {
          updatedTasks.push(newTask);
        }
      });

      set((state) => ({
        orders: updatedOrders,
        drivers: { ...state.drivers, [driver.id]: updatedDriver },
        tasks: updatedTasks,
        logs: addLogInternal(
          state.logs,
          tick,
          `HARDWARE INTERRUPT: Driver GPS latency delay on ${driver.name} (+${delaySeconds}s). Recomputed tasks deferred.`,
          'danger'
        ),
      }));
    },

    advanceTick: () => {
      const { tick, config, orders, tasks, stations, drivers, stats } = get();
      if (config.isPaused) return;

      const nextTick = tick + 1;

      // 1. Update Drivers
      const updatedDrivers = { ...drivers };
      Object.keys(updatedDrivers).forEach((id) => {
        const d = updatedDrivers[id];
        if (d.status === 'routing') {
          const nextEta = Math.max(0, d.currentEtaSeconds - 1);
          // Calculate GPS progress based on elapsed time
          const totalDuration = d.initialEtaSeconds + (d.hasInterrupt ? 60 : 0); // rough adjustment
          const elapsed = totalDuration - nextEta;
          const progress = Math.min(100, Math.floor((elapsed / totalDuration) * 100));

          updatedDrivers[id] = {
            ...d,
            currentEtaSeconds: nextEta,
            gpsProgress: progress,
            status: nextEta === 0 ? 'arrived' : 'routing',
          };
        }
      });

      // 2. Update Tasks
      let stallsDetected = 0;
      const updatedTasks = tasks.map((task) => {
        // If task is already completed, leave it
        if (task.state === 'completed') return task;

        const isRunning = task.state === 'running';

        // Check if dependencies are completed
        const dependenciesMet = task.dependsOn.every((depId) => {
          const depTask = tasks.find((t) => t.orderId === task.orderId && t.itemId === task.itemId && t.stepId === depId);
          return depTask && depTask.state === 'completed';
        });

        // Current state checks
        let nextState: TaskState = task.state;
        let actualStart = task.actualStartTick;
        let actualEnd = task.actualEndTick;

        if (nextTick >= task.scheduledStartTick && !isRunning) {
          if (dependenciesMet) {
            nextState = 'running';
            actualStart = nextTick;
            get().addLog(`Dispatching step [${task.stepId}] for Order ${task.orderNumber}: ${task.instruction} to ${task.stationId}.`, 'info');
          } else {
            // Pipeline Stall: Scheduler scheduled it but dependencies aren't finished!
            if (task.state !== 'blocked') {
              nextState = 'blocked';
              stallsDetected += 1;
              get().addLog(`PIPELINE STALL: Step [${task.stepId}] on ${task.stationId} blocked by upstream dependencies.`, 'warning');
            }
          }
        }

        // If running, check if finished
        if (isRunning && actualStart !== undefined) {
          const elapsed = nextTick - actualStart;
          if (elapsed >= task.durationSeconds) {
            nextState = 'completed';
            actualEnd = nextTick;
            get().addLog(`Completed step [${task.stepId}] for Order ${task.orderNumber} on ${task.stationId}.`, 'success');
          }
        }

        return {
          ...task,
          state: nextState,
          actualStartTick: actualStart,
          actualEndTick: actualEnd,
        };
      });

      // 3. Update Stations (CPU Cores)
      const updatedStations = stations.map((station) => {
        // Find if this station is currently running a task
        const runningTask = updatedTasks.find((t) => t.stationId === station.id && t.state === 'running');
        
        const isBusy = !!runningTask;
        const currentTaskId = runningTask ? runningTask.id : null;
        const utilizationTime = station.utilizationTime + (isBusy ? 1 : 0);
        const idleTime = station.idleTime + (!isBusy ? 1 : 0);

        // Core temperature logic
        let temperature = station.temperature;
        if (isBusy) {
          temperature = Math.min(185, parseFloat((temperature + 0.6).toFixed(1)));
        } else {
          temperature = Math.max(25, parseFloat((temperature - 0.3).toFixed(1)));
        }

        // Rolling history (last 20 ticks)
        const loadHistory = [...station.loadHistory.slice(1), isBusy ? 100 : 0];

        return {
          ...station,
          currentTaskId,
          utilizationTime,
          idleTime,
          temperature,
          loadHistory,
        };
      });

      // 4. Update Orders
      let newlyCompletedOrders = 0;
      let totalFreshnessAccumulated = 0;
      let freshnessCount = 0;

      const updatedOrders = orders.map((order) => {
        if (order.status === 'completed') {
          if (order.freshnessScore !== undefined) {
            totalFreshnessAccumulated += order.freshnessScore;
            freshnessCount += 1;
          }
          return order;
        }

        // Check if all tasks for this order are completed
        const orderTasks = updatedTasks.filter((t) => t.orderId === order.id);
        const allCompleted = orderTasks.every((t) => t.state === 'completed');

        let status: Order['status'] = order.status;
        let freshness = order.freshnessScore;

        if (allCompleted && status !== 'ready') {
          status = 'ready';
          get().addLog(`Order ${order.orderNumber} fully assembled. Buffering in handoff queue.`, 'success');
        }

        // Handoff check: Driver has arrived AND food is ready
        const driver = updatedDrivers[order.driverId];
        const driverArrived = driver && driver.status === 'arrived';

        if ((status === 'ready' || allCompleted) && driverArrived) {
          status = 'completed';
          newlyCompletedOrders += 1;

          // Freshness Score calculation
          // Calculate when the last task finished
          const completionTicks = orderTasks.map((t) => t.actualEndTick || nextTick);
          const actualCompletionTick = Math.max(...completionTicks);
          const driverArrivalTick = order.targetFreshnessTick;

          // Gap between completion and driver arrival
          const gap = actualCompletionTick - driverArrivalTick;
          
          if (gap <= 0) {
            // Food finished BEFORE driver arrival. Good, but sits on counter.
            // Degrade 0.2 points per second of sitting.
            const sittingTime = Math.abs(gap);
            freshness = Math.max(60, 100 - sittingTime * 0.25);
          } else {
            // Food finished AFTER driver arrival. Driver waited.
            // Degrade 0.5 points per second of driver waiting (inefficient routing).
            const waitingTime = gap;
            freshness = Math.max(50, 100 - waitingTime * 0.5);
          }

          freshness = Math.round(freshness);
          totalFreshnessAccumulated += freshness;
          freshnessCount += 1;

          get().addLog(`Order ${order.orderNumber} HANDOFF SUCCESSFUL. Freshness Score: ${freshness}%.`, 'success');
        }

        return {
          ...order,
          status,
          freshnessScore: freshness,
        };
      });

      // 5. Calculate global stats
      const totalOrders = updatedOrders.filter((o) => o.status === 'completed').length;
      
      let avgFreshness = stats.averageFreshnessScore;
      if (freshnessCount > 0 || totalOrders > 0) {
        const completedOrders = updatedOrders.filter((o) => o.status === 'completed' && o.freshnessScore !== undefined);
        if (completedOrders.length > 0) {
          const sum = completedOrders.reduce((acc, o) => acc + (o.freshnessScore || 0), 0);
          avgFreshness = Math.round(sum / completedOrders.length);
        }
      } else {
        avgFreshness = 0;
      }

      // Overall utilization
      const totalUtilization = updatedStations.reduce(
        (acc, s) => acc + (s.utilizationTime / Math.max(1, nextTick)) * 100,
        0
      );
      const overallUtilization = Math.min(100, Math.round(totalUtilization / updatedStations.length));

      // System health = 100 - (stalls * 5) - (idle_factor) - (delay_factor)
      const currentPendingTasks = updatedTasks.filter((t) => t.state === 'idle' || t.state === 'waiting' || t.state === 'blocked').length;
      let systemHealth = 100 - stallsDetected * 15 - Math.max(0, currentPendingTasks - 5) * 2;
      if (overallUtilization > 90) systemHealth -= 10; // overloaded
      systemHealth = Math.max(35, Math.min(100, systemHealth));

      // 6. Spawn random order with low probability to simulate traffic if queue is low
      const activeOrdersCount = updatedOrders.filter((o) => o.status !== 'completed').length;
      let newOrders = false;
      if (activeOrdersCount < 2 && Math.random() < 0.015) {
        // Trigger random order
        newOrders = true;
      }

      set((state) => ({
        tick: nextTick,
        drivers: updatedDrivers,
        tasks: updatedTasks,
        stations: updatedStations,
        orders: updatedOrders,
        stats: {
          ...state.stats,
          instructionBufferDepth: currentPendingTasks,
          averageFreshnessScore: avgFreshness,
          overallUtilization,
          pipelineStalls: state.stats.pipelineStalls + stallsDetected,
          systemHealth: Math.round(systemHealth),
          totalOrdersCompleted: state.stats.totalOrdersCompleted + newlyCompletedOrders,
        },
      }));

      if (newOrders) {
        // Spawn cheeseburger & fries, or pizza, or salad
        const menuItems = ['item_501', 'item_502', 'item_503', 'item_504', 'item_505'];
        const numItems = Math.floor(Math.random() * 2) + 1;
        const randomSelection = [];
        for (let i = 0; i < numItems; i++) {
          randomSelection.push(menuItems[Math.floor(Math.random() * menuItems.length)]);
        }
        get().createOrder(randomSelection);
      }
    },

    resetSimulation: () => {
      set({
        tick: 0,
        orders: [],
        tasks: [],
        stations: INITIAL_STATIONS.map((s) => ({
          ...s,
          utilizationTime: 0,
          idleTime: 0,
          temperature: 25.0,
          loadHistory: Array(20).fill(0),
        })),
        drivers: {},
        stats: {
          clockSpeedHz: 2,
          systemHealth: 100,
          instructionBufferDepth: 0,
          averageFreshnessScore: 0,
          overallUtilization: 0,
          simdBatchCount: 0,
          pipelineStalls: 0,
          totalOrdersCompleted: 0,
        },
        selectedOrderId: null,
        logs: [],
      });
      get().addLog('System master reset initiated. All registers cleared.', 'warning');
      
      // Load initial orders
      get().createOrder(['item_501', 'item_502'], 180); // cheeseburger + fries, eta 180s
      get().createOrder(['item_503', 'item_505'], 260); // pizza + shake, eta 260s
    },
  };
});
