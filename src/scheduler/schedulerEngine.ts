import type { CookingNode, Order, Recipe, ScheduledTask } from '../types';

// Calculate the critical path for a recipe
export function calculateCriticalPath(recipe: Recipe): Set<string> {
  const memo: Record<string, number> = {};
  const nextNodes: Record<string, string[]> = {};

  // Build reverse adjacency list
  recipe.nodes.forEach((node) => {
    node.depends_on.forEach((dep) => {
      if (!nextNodes[dep]) {
        nextNodes[dep] = [];
      }
      nextNodes[dep].push(node.step_id);
    });
  });

  function getLongestPathFrom(nodeId: string): number {
    if (memo[nodeId] !== undefined) return memo[nodeId];

    const node = recipe.nodes.find((n) => n.step_id === nodeId);
    if (!node) return 0;

    const nexts = nextNodes[nodeId] || [];
    if (nexts.length === 0) {
      memo[nodeId] = node.duration_seconds;
      return node.duration_seconds;
    }

    const maxChildPath = Math.max(...nexts.map((nextId) => getLongestPathFrom(nextId)));
    memo[nodeId] = node.duration_seconds + maxChildPath;
    return memo[nodeId];
  }

  // Find longest path overall
  let maxPathLength = 0;
  let startNodeId = '';

  recipe.nodes.forEach((node) => {
    const pathLen = getLongestPathFrom(node.step_id);
    if (pathLen > maxPathLength) {
      maxPathLength = pathLen;
      startNodeId = node.step_id;
    }
  });

  // Reconstruct path
  const criticalNodes = new Set<string>();
  let currentId = startNodeId;
  criticalNodes.add(currentId);

  while (true) {
    const nexts = nextNodes[currentId] || [];
    if (nexts.length === 0) break;

    // Find next node that gives the maximum remaining path length
    let nextCriticalId = nexts[0];
    let maxRemaining = -1;

    nexts.forEach((nextId) => {
      const remaining = memo[nextId];
      if (remaining > maxRemaining) {
        maxRemaining = remaining;
        nextCriticalId = nextId;
      }
    });

    currentId = nextCriticalId;
    criticalNodes.add(currentId);
  }

  return criticalNodes;
}

// Define the available station instances mapping to types
export const STATION_INSTANCES = [
  { id: 'grill_1', name: 'Grill Core 1', type: 'flat_top_grill' },
  { id: 'grill_2', name: 'Grill Core 2', type: 'flat_top_grill' },
  { id: 'fryer_1', name: 'Fryer Core 1', type: 'fryer' },
  { id: 'fryer_2', name: 'Fryer Core 2', type: 'fryer' },
  { id: 'cold_prep_1', name: 'Cold Prep Core 1', type: 'prep_station_cold' },
  { id: 'cold_prep_2', name: 'Cold Prep Core 2', type: 'prep_station_cold' },
  { id: 'beverage_1', name: 'Beverage Unit 1', type: 'beverage_station' },
  { id: 'assembly_1', name: 'Assembly Line 1', type: 'assembly_station' },
  { id: 'assembly_2', name: 'Assembly Line 2', type: 'assembly_station' },
  { id: 'expeditor_1', name: 'Expeditor 1', type: 'expeditor_station' },
];

/**
 * AI Scheduler Engine: Schedules an order dynamically.
 * Supports standard PUSH (immediate forward scheduling) and pull-based PULL (backward scheduling from driver ETA).
 */
export function scheduleOrder(
  order: Order,
  currentTick: number,
  mode: 'pull' | 'push',
  driverEtaSeconds: number,
  existingTasks: ScheduledTask[] = []
): ScheduledTask[] {
  const scheduledTasks: ScheduledTask[] = [];

  // 1. Gather all recipe steps for all items in the order
  interface UnscheduledTask {
    id: string; // orderId-itemId-stepId
    orderId: string;
    orderNumber: string;
    itemId: string;
    itemName: string;
    node: CookingNode;
    isCriticalPath: boolean;
  }

  const tasksToSchedule: UnscheduledTask[] = [];

  order.items.forEach((item) => {
    const recipe = item.recipe;
    const criticalNodes = calculateCriticalPath(recipe);

    recipe.nodes.forEach((node) => {
      tasksToSchedule.push({
        id: `${order.id}-${item.id}-${node.step_id}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        itemId: item.id,
        itemName: item.name,
        node,
        isCriticalPath: criticalNodes.has(node.step_id),
      });
    });
  });

  if (mode === 'push') {
    // === PUSH SCHEDULER: Forward Schedule Immediately ===
    // We schedule tasks as early as possible starting at currentTick
    // Resolve station assignments dynamically by finding the earliest available slot.

    const stationAvailability: Record<string, number> = {}; // stationId -> tick when it becomes free
    STATION_INSTANCES.forEach((s) => {
      stationAvailability[s.id] = currentTick;
    });

    // Also look at existing running/completed tasks to see when stations become free
    existingTasks.forEach((t) => {
      if (t.state === 'running' || t.state === 'completed') {
        const freeTick = t.actualEndTick || t.scheduledEndTick;
        if (freeTick > (stationAvailability[t.stationId] || 0)) {
          stationAvailability[t.stationId] = freeTick;
        }
      }
    });

    // We must schedule item-by-item or step-by-step maintaining dependency order.
    // For each item, order nodes topologically. Since dependencies point backward,
    // we can sort them such that dependencies come first.
    order.items.forEach((item) => {
      const itemTasks = tasksToSchedule.filter((t) => t.itemId === item.id);
      
      // Topological sort based on depends_on
      const sorted: UnscheduledTask[] = [];
      const visited = new Set<string>();

      function visit(t: UnscheduledTask) {
        if (visited.has(t.node.step_id)) return;
        t.node.depends_on.forEach((depId) => {
          const depTask = itemTasks.find((it) => it.node.step_id === depId);
          if (depTask) visit(depTask);
        });
        visited.add(t.node.step_id);
        sorted.push(t);
      }

      itemTasks.forEach((t) => visit(t));

      // Now schedule each in order
      const completedTicks: Record<string, number> = {}; // step_id -> endTick

      sorted.forEach((task) => {
        // Earliest start time is the max of the end times of its dependencies
        let dependencyReadyTick = currentTick;
        task.node.depends_on.forEach((depId) => {
          if (completedTicks[depId] > dependencyReadyTick) {
            dependencyReadyTick = completedTicks[depId];
          }
        });

        // Find available station of matching type that can start earliest
        const validStations = STATION_INSTANCES.filter((s) => s.type === task.node.hardware_required);
        let selectedStationId = validStations[0]?.id || 'grill_1';
        let earliestStartTick = Infinity;

        validStations.forEach((s) => {
          const stationFreeTick = stationAvailability[s.id] || currentTick;
          const startTick = Math.max(dependencyReadyTick, stationFreeTick);
          if (startTick < earliestStartTick) {
            earliestStartTick = startTick;
            selectedStationId = s.id;
          }
        });

        const endTick = earliestStartTick + task.node.duration_seconds;

        // Reserve station
        stationAvailability[selectedStationId] = endTick;
        completedTicks[task.node.step_id] = endTick;

        scheduledTasks.push({
          id: task.id,
          orderId: task.orderId,
          orderNumber: task.orderNumber,
          itemId: task.itemId,
          itemName: task.itemName,
          stepId: task.node.step_id,
          instruction: task.node.instruction,
          stationId: selectedStationId,
          hardwareRequired: task.node.hardware_required,
          durationSeconds: task.node.duration_seconds,
          dependsOn: task.node.depends_on,
          scheduledStartTick: earliestStartTick,
          scheduledEndTick: endTick,
          state: 'idle',
          isCriticalPath: task.isCriticalPath,
        });
      });
    });

  } else {
    // === PULL SCHEDULER: Backward Schedule from Driver ETA ===
    // Target completion tick is when the driver arrives. We add a buffer of 10s.
    const targetHandoffTick = currentTick + driverEtaSeconds - 10;

    // Track task details that need to be processed
    interface ScheduledInterval {
      task: UnscheduledTask;
      latestStart: number;
      latestEnd: number;
    }

    // Process item by item to find raw backward intervals
    const rawIntervals: ScheduledInterval[] = [];

    order.items.forEach((item) => {
      const itemTasks = tasksToSchedule.filter((t) => t.itemId === item.id);
      
      // Calculate latest possible end times working backwards from sink nodes
      const latestEndTicks: Record<string, number> = {}; // step_id -> endTick
      
      // Topological sort reverse order (from sink to source)
      const reverseSorted: UnscheduledTask[] = [];
      const visited = new Set<string>();

      function visitReverse(t: UnscheduledTask) {
        if (visited.has(t.node.step_id)) return;
        
        // Find tasks that depend on this task (successors)
        const successors = itemTasks.filter((it) => it.node.depends_on.includes(t.node.step_id));
        successors.forEach((succ) => visitReverse(succ));

        visited.add(t.node.step_id);
        reverseSorted.push(t);
      }

      itemTasks.forEach((t) => visitReverse(t));

      // Set latest end ticks
      reverseSorted.forEach((task) => {
        const successors = itemTasks.filter((it) => it.node.depends_on.includes(task.node.step_id));
        if (successors.length === 0) {
          // Sink node: must finish by targetHandoffTick
          latestEndTicks[task.node.step_id] = targetHandoffTick;
        } else {
          // Predecessor: must finish by the earliest start of its successors
          let minSuccessorStart = Infinity;
          successors.forEach((succ) => {
            const succEnd = latestEndTicks[succ.node.step_id];
            const succStart = succEnd - succ.node.duration_seconds;
            if (succStart < minSuccessorStart) {
              minSuccessorStart = succStart;
            }
          });
          latestEndTicks[task.node.step_id] = minSuccessorStart;
        }

        const end = latestEndTicks[task.node.step_id];
        const start = end - task.node.duration_seconds;

        rawIntervals.push({
          task,
          latestStart: start,
          latestEnd: end,
        });
      });
    });

    // Sort intervals by latestStart ascending so we schedule earlier tasks first
    rawIntervals.sort((a, b) => a.latestStart - b.latestStart);

    // Keep track of busy intervals on each station
    // Format: stationId -> list of {start, end, taskId}
    interface BusySlot {
      start: number;
      end: number;
      taskId: string;
    }
    const stationReservations: Record<string, BusySlot[]> = {};
    STATION_INSTANCES.forEach((s) => {
      stationReservations[s.id] = [];
    });

    // Include existing tasks reservations
    existingTasks.forEach((t) => {
      if (t.state === 'running' || t.state === 'completed') {
        const start = t.actualStartTick || t.scheduledStartTick;
        const end = t.actualEndTick || t.scheduledEndTick;
        stationReservations[t.stationId].push({ start, end, taskId: t.id });
      }
    });

    // Helper to find a free interval ending on or before `latestEnd` on any station of type `hardwareRequired`
    function findFreeInterval(
      hardwareRequired: string,
      duration: number,
      latestEnd: number,
      minStartLimit: number // cannot schedule before currentTick
    ): { stationId: string; start: number; end: number } {
      const validStations = STATION_INSTANCES.filter((s) => s.type === hardwareRequired);
      let bestStationId = validStations[0]?.id || '';
      let bestStart = -Infinity;
      let bestEnd = -Infinity;

      validStations.forEach((station) => {
        const reservations = [...stationReservations[station.id]].sort((a, b) => a.start - b.start);
        
        // We want to find the latest available slot [S, E] of size `duration` where E <= latestEnd and S >= minStartLimit,
        // which does not overlap with any reservation on this station.
        // We can check backward starting from latestEnd.
        let targetEnd = latestEnd;
        let found = false;

        while (targetEnd - duration >= minStartLimit) {
          const targetStart = targetEnd - duration;
          // Check overlap
          const overlap = reservations.find(
            (r) => !(targetEnd <= r.start || targetStart >= r.end)
          );

          if (!overlap) {
            // Found a slot!
            if (targetStart > bestStart) {
              bestStart = targetStart;
              bestEnd = targetEnd;
              bestStationId = station.id;
            }
            found = true;
            break;
          } else {
            // Shift targetEnd to the start of the overlapping reservation to search earlier
            targetEnd = overlap.start;
          }
        }

        // If no slot found, we might have to schedule at the earliest possible free slot in the future (though this is rare unless completely full)
        if (!found) {
          // Just schedule it immediately after the latest reservation
          const lastRes = reservations[reservations.length - 1];
          const start = Math.max(minStartLimit, lastRes ? lastRes.end : minStartLimit);
          const end = start + duration;
          if (bestStart === -Infinity || start < bestStart) {
            bestStart = start;
            bestEnd = end;
            bestStationId = station.id;
          }
        }
      });

      return { stationId: bestStationId, start: bestStart, end: bestEnd };
    }

    // Now, schedule each raw task interval, starting from the ones that start latest or sorting logically.
    // Actually, scheduling from sink to source works best because it sets the limits for predecessors.
    // Let's group raw intervals by order item and schedule from sink to source.
    order.items.forEach((item) => {
      const itemIntervals = rawIntervals.filter((ri) => ri.task.itemId === item.id);
      
      // Map step_id to actual scheduled start/end
      const scheduledLocally: Record<string, { start: number; end: number; stationId: string }> = {};

      // Sort itemIntervals so sinks are processed first. Sinks have no successors.
      // We can use a dependency count.
      const processedSteps = new Set<string>();

      while (processedSteps.size < itemIntervals.length) {
        // Find a step where all its successors are already scheduled
        const nextInterval = itemIntervals.find((ri) => {
          if (processedSteps.has(ri.task.node.step_id)) return false;
          // Check successors
          const successors = itemIntervals.filter((other) => other.task.node.depends_on.includes(ri.task.node.step_id));
          return successors.every((succ) => processedSteps.has(succ.task.node.step_id));
        });

        if (!nextInterval) break; // Should not happen for DAG

        const node = nextInterval.task.node;
        const successors = itemIntervals.filter((other) => other.task.node.depends_on.includes(node.step_id));
        
        let targetEnd = targetHandoffTick;
        if (successors.length > 0) {
          // Must finish before the earliest start of successors
          targetEnd = Math.min(...successors.map((succ) => scheduledLocally[succ.task.node.step_id].start));
        }

        // Find best station slot
        const placement = findFreeInterval(node.hardware_required, node.duration_seconds, targetEnd, currentTick);

        // Reserve it
        if (placement.stationId) {
          stationReservations[placement.stationId].push({
            start: placement.start,
            end: placement.end,
            taskId: nextInterval.task.id,
          });
        }

        scheduledLocally[node.step_id] = {
          start: placement.start,
          end: placement.end,
          stationId: placement.stationId,
        };

        processedSteps.add(node.step_id);
      }

      // Convert local scheduled tasks to output objects
      itemIntervals.forEach((ri) => {
        const sched = scheduledLocally[ri.task.node.step_id];
        scheduledTasks.push({
          id: ri.task.id,
          orderId: ri.task.orderId,
          orderNumber: ri.task.orderNumber,
          itemId: ri.task.itemId,
          itemName: ri.task.itemName,
          stepId: ri.task.node.step_id,
          instruction: ri.task.node.instruction,
          stationId: sched.stationId,
          hardwareRequired: ri.task.node.hardware_required,
          durationSeconds: ri.task.node.duration_seconds,
          dependsOn: ri.task.node.depends_on,
          scheduledStartTick: sched.start,
          scheduledEndTick: sched.end,
          state: 'idle',
          isCriticalPath: ri.task.isCriticalPath,
        });
      });
    });

    // === SIMD BATCHING OPTIMIZATION ===
    // If multiple tasks in the newly scheduled list have:
    // 1. Same hardware required
    // 2. Same step instructions (e.g. grill patty)
    // 3. Substantial overlap in scheduled execution intervals (within 30 seconds of start times)
    // We can merge them to run on a single station core at the same time!
    // This is SIMD (Single Instruction Multiple Data).

    const simdGroupings: Record<string, ScheduledTask[]> = {};

    scheduledTasks.forEach((task) => {
      // Create a key based on step ID / instruction and scheduled start window (binned in 30s intervals)
      const startBin = Math.round(task.scheduledStartTick / 30) * 30;
      const key = `${task.hardwareRequired}-${task.stepId}-${startBin}`;
      if (!simdGroupings[key]) {
        simdGroupings[key] = [];
      }
      simdGroupings[key].push(task);
    });

    Object.values(simdGroupings).forEach((group) => {
      if (group.length > 1) {
        // We have SIMD batching!
        // Align all tasks in the group to execute on the same station and at the same time.
        // Choose the average start tick or the earliest start tick
        const earliestStart = Math.min(...group.map((t) => t.scheduledStartTick));
        const selectedStation = group[0].stationId; // Use the first station
        const groupIds = group.map((t) => t.id);

        group.forEach((task) => {
          task.stationId = selectedStation;
          task.scheduledStartTick = earliestStart;
          task.scheduledEndTick = earliestStart + task.durationSeconds;
          task.simdBatchedWith = groupIds.filter((id) => id !== task.id);
        });
      }
    });
  }

  return scheduledTasks;
}
