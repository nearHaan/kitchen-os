export type TaskState = 'idle' | 'waiting' | 'running' | 'completed' | 'blocked';

export interface CookingNode {
  step_id: string;
  instruction: string;
  hardware_required: string; // station type e.g., flat_top_grill, fryer, prep_station_cold, beverage_station, expeditor_station
  duration_seconds: number;
  depends_on: string[]; // step_ids of dependencies
}

export interface Recipe {
  item_id: string;
  item_name: string;
  total_estimated_time_seconds: number;
  nodes: CookingNode[];
}

export interface ScheduledTask {
  id: string; // unique identifier: orderId-itemId-stepId
  orderId: string;
  orderNumber: string;
  itemId: string;
  itemName: string;
  stepId: string;
  instruction: string;
  stationId: string; // specific station assigned
  hardwareRequired: string; // hardware category
  durationSeconds: number;
  dependsOn: string[];
  scheduledStartTick: number; // calculated backward from driver ETA
  scheduledEndTick: number;
  actualStartTick?: number;
  actualEndTick?: number;
  state: TaskState;
  simdBatchedWith?: string[]; // IDs of tasks batched together in this operation (SIMD)
  isCriticalPath: boolean;
}

export interface KitchenStation {
  id: string; // e.g., grill_1, fryer_1
  name: string;
  type: string; // flat_top_grill, fryer, prep_station_cold, beverage_station, assembly_station, expeditor_station
  currentTaskId: string | null;
  utilizationTime: number; // total seconds spent busy
  idleTime: number; // total seconds spent idle
  temperature: number; // simulated core temp in Celsius
  loadHistory: number[]; // history of utilization values for charts (0 to 100)
}

export interface DriverInfo {
  id: string;
  name: string;
  phone: string;
  status: 'routing' | 'arriving' | 'arrived' | 'waiting_pickup';
  gpsProgress: number; // 0 to 100 (distance to restaurant)
  initialEtaSeconds: number;
  currentEtaSeconds: number; // dynamic driver ETA
  hasInterrupt: boolean; // flag if interrupt is active (traffic delay)
}

export interface Order {
  id: string;
  orderNumber: string;
  timestamp: string;
  items: {
    id: string;
    itemId: string;
    name: string;
    recipe: Recipe;
  }[];
  driverId: string;
  status: 'pending' | 'cooking' | 'ready' | 'completed';
  targetFreshnessTick: number; // tick when driver arrives
  freshnessScore?: number; // calculated at handoff (100% is perfect, drops based on gap)
  createdAtTick: number;
}

export interface SystemStats {
  clockSpeedHz: number; // simulation speed multiplier
  systemHealth: number; // percentage based on delays and utilization
  instructionBufferDepth: number; // count of pending tasks in queue
  averageFreshnessScore: number;
  overallUtilization: number;
  simdBatchCount: number;
  pipelineStalls: number;
  totalOrdersCompleted: number;
}

export interface SimConfig {
  speedMultiplier: number;
  schedulerMode: 'pull' | 'push'; // push: start cooking immediately, pull: back-schedule from driver ETA
  isPaused: boolean;
}
