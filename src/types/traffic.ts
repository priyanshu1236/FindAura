// Traffic Types and Data Contracts for FindAura

export type CongestionLevel = 'free_flow' | 'moderate' | 'heavy' | 'critical';
export type WeatherMode = 'clear' | 'heavy_rain';
export type SignalOptimizationMode = 'standard' | 'heavy_traffic' | 'heavy_rain' | 'ambulance_priority';

export interface Point {
  x: number;
  y: number;
}

export interface Jurisdiction {
  id: string;
  name: string;
  code: string;
  authorityName: string;
  color: string;
  description: string;
  centerPoint: Point;
  boundary: Point[];
  totalRoadCapacity: number;
  baseDemandFactor: number;
}

export interface JunctionNode {
  id: string;
  name: string;
  shortCode: string;
  jurisdictionId: string;
  position: Point;
  type: 'arterial' | 'transit_hub' | 'chokepoint' | 'perimeter' | 'bypass';
  signalized: boolean;
  signalCycleSeconds: number;
  greenSplitRatio: number; // 0.0 to 1.0 (NS to EW split)
  signalState?: 'green' | 'red' | 'yellow' | 'ambulance_override' | 'green_ns' | 'green_ew' | 'rain_extended';
  currentDelaySeconds: number;
  queueCount: number;
  isBottleneck?: boolean;
}

export interface RoadSegment {
  id: string;
  name: string;
  sourceJunctionId: string;
  targetJunctionId: string;
  jurisdictionId: string;
  isBorderRoad: boolean;
  connectsJurisdictions?: [string, string];
  lengthMeters: number;
  lanes: number;
  capacityVph: number;
  freeFlowSpeedKmh: number;
  
  // Real-time dynamic computed state
  currentVolumeVph: number;
  currentDensityVpk: number;
  currentSpeedKmh: number;
  currentTravelTimeSec: number;
  freeFlowTravelTimeSec: number;
  queueLengthMeters: number;
  utilizationRatio: number;
  congestionLevel: CongestionLevel;
  
  // Controls / Overrides
  isClosed?: boolean;
  capacityModifier?: number;
  divertedFlowVph?: number;
}

export interface VehicleUnit {
  id: string;
  roadId: string;
  sourceJunctionId: string;
  targetJunctionId: string;
  progress: number; // 0.0 to 1.0 along current road
  speedKmh: number;
  type: 'commuter' | 'freight' | 'transit' | 'ambulance';
  color: string;
  laneOffset?: number; // Visual lane parting when ambulance passes
  isStoppedAtRed?: boolean; // True when halted at red signal stop line
  routeId?: string;
}

export interface ODRoute {
  id: string;
  name: string;
  originJunctionId: string;
  destinationJunctionId: string;
  corridorName: string;
  segmentIds: string[];
  crossesJurisdictions: string[];
  baseFlowVph: number;
  currentFlowVph: number;
  travelTimeSec: number;
  alternativeRouteId?: string;
}

export interface JurisdictionMetrics {
  jurisdictionId: string;
  jurisdictionName: string;
  totalDemandVph: number;
  totalCapacityVph: number;
  utilizationPercent: number;
  status: 'UNDERUTILIZED' | 'NORMAL' | 'HEAVY' | 'OVERLOADED';
  averageSpeedKmh: number;
  averageDelayMinutes: number;
  maxQueueMeters: number;
  inflowVph: number;
  outflowVph: number;
  netInflowDeltaVph: number;
  criticalRoadCount: number;
  congestedRoadCount: number;
}

export interface NetworkKPIs {
  simTime: string;
  timeMinutes: number;
  totalVehiclesActive: number;
  displayedCarUnitsCount: number;
  networkAverageSpeedKmh: number;
  networkAverageTravelTimeMin: number;
  networkTotalDelayMinutes: number;
  networkMaxQueueKm: number;
  jurisdictionImbalanceScore: number;
  imbalanceSeverity: 'BALANCED' | 'MODERATE' | 'SEVERE' | 'CRITICAL';
  ambulanceEtaMinutes?: number;
  preemptedSignalsCount?: number;
}

export interface PropagationPrediction {
  futureTimeMinutes: number;
  futureTimeStr: string;
  affectedRoadId: string;
  fromJurisdiction: string;
  toJurisdiction: string;
  predictedUtilization: number;
  predictedQueueMeters: number;
  predictedDelayMin: number;
  riskMessage: string;
}

export interface OptimizationAction {
  id: string;
  type: 'signal_retime' | 'reroute_corridor' | 'border_metering' | 'capacity_boost' | 'ambulance_preemption';
  title: string;
  targetJurisdictionId: string;
  targetEntityId: string;
  description: string;
  actionValue: string;
  implemented: boolean;
}

export interface OptimizationResult {
  rootCause: {
    primaryOverloadedJurisdiction: string;
    bottleneckRoadId: string;
    bottleneckRoadName: string;
    bottleneckJunctionId: string;
    bottleneckJunctionName: string;
    inflowSourceJurisdiction: string;
    inflowRateVph: number;
    dischargeCapacityVph: number;
  };
  recommendations: OptimizationAction[];
  expectedImpact: {
    delayReductionPercent: number;
    maxQueueReductionPercent: number;
    imbalanceReductionPercent: number;
    overloadedZoneLoadReductionPercent: number;
  };
}

export interface ScenarioParams {
  demandMultiplier: number;
  weather: WeatherMode;
  signalOptimizationMode: SignalOptimizationMode;
  ambulanceActive: boolean;
  ambulanceTargetJunctionId?: string;
  ambulancePathRoadIds: string[];
  closedRoadIds: string[];
  capacityModifiers: Record<string, number>;
  signalOverrides: Record<string, number>;
  activeDiversions: Record<string, number>;
}

export interface BeforeAfterComparison {
  before: {
    timeStr: string;
    jurisdictions: Record<string, { utilization: number; status: string; delayMin: number }>;
    networkDelayMin: number;
    maxQueueKm: number;
    avgSpeedKmh: number;
    imbalanceScore: number;
    totalVehicles: number;
  };
  after: {
    timeStr: string;
    jurisdictions: Record<string, { utilization: number; status: string; delayMin: number }>;
    networkDelayMin: number;
    maxQueueKm: number;
    avgSpeedKmh: number;
    imbalanceScore: number;
    totalVehicles: number;
  };
  improvements: {
    delayDeltaMin: number;
    delayDeltaPercent: number;
    queueDeltaKm: number;
    queueDeltaPercent: number;
    speedDeltaKmh: number;
    speedDeltaPercent: number;
    imbalanceDeltaPercent: number;
    primaryZoneUtilizationDelta: number;
  };
}

export interface LocationItem {
  id: string;
  name: string;
  type: 'junction' | 'road' | 'jurisdiction' | 'landmark';
  jurisdictionId: string;
  jurisdictionName: string;
  coordinates: Point;
  description: string;
  aliases: string[];
}
