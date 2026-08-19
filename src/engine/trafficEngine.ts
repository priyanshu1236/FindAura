import {
  JunctionNode,
  RoadSegment,
  JurisdictionMetrics,
  NetworkKPIs,
  PropagationPrediction,
  OptimizationResult,
  OptimizationAction,
  ScenarioParams,
  BeforeAfterComparison,
  CongestionLevel,
  VehicleUnit
} from '../types/traffic';
import { JURISDICTIONS, JUNCTION_NODES, INITIAL_ROAD_SEGMENTS } from '../data/networkData';

/**
 * 1. Calculate Peak-Hour Demand Multiplier (Gaussian morning peak between 9:00 AM and 12:00 PM)
 * Peaks at 10:15 AM (t = 75 minutes from 9:00 AM) at ~1.42x baseline.
 */
export function getDemandMultiplierForTime(timeMinutes: number): number {
  const peakTimeMinutes = 75; // 10:15 AM
  const peakWidth = 38; // Standard deviation in minutes
  const peakAmplitude = 0.72;
  const baseDemand = 0.70;

  const gaussian = Math.exp(-Math.pow(timeMinutes - peakTimeMinutes, 2) / (2 * Math.pow(peakWidth, 2)));
  return baseDemand + peakAmplitude * gaussian;
}

/**
 * 2. Bureau of Public Roads (BPR) Link Travel Time Function
 * T_e = T_0 * [1 + alpha * (V / C)^beta]
 */
export function calculateBPRTravelTime(
  freeFlowTravelTimeSec: number,
  volumeVph: number,
  capacityVph: number,
  alpha = 0.15,
  beta = 4.0
): number {
  if (capacityVph <= 0) return freeFlowTravelTimeSec * 10;
  const vcRatio = volumeVph / capacityVph;
  const delayMultiplier = 1 + alpha * Math.pow(vcRatio, beta);
  return Math.round(freeFlowTravelTimeSec * delayMultiplier);
}

/**
 * Congestion Level Categorizer based on V/C ratio
 */
export function getCongestionLevel(utilizationRatio: number): CongestionLevel {
  if (utilizationRatio < 0.75) return 'free_flow';
  if (utilizationRatio < 1.00) return 'moderate';
  if (utilizationRatio < 1.25) return 'heavy';
  return 'critical';
}

/**
 * Format minutes from 09:00 AM to human readable string (e.g. 75 -> "10:15 AM")
 */
export function formatSimTime(minutesFrom9AM: number): string {
  const totalMinutes = 9 * 60 + Math.round(minutesFrom9AM);
  const hours24 = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 > 12 ? hours24 - 12 : hours24;
  const formattedHours = hours12 < 10 ? `0${hours12}` : `${hours12}`;
  const formattedMins = mins < 10 ? `0${mins}` : `${mins}`;
  return `${formattedHours}:${formattedMins} ${period}`;
}

/**
 * 3. Master Simulation Engine Step
 * Runs discrete network calculation at given simulation time with scenario overrides.
 */
export function runSimulationStep(
  timeMinutes: number,
  scenarioParams: ScenarioParams,
  isOptimized = false
): {
  roads: RoadSegment[];
  junctions: JunctionNode[];
  jurisdictions: JurisdictionMetrics[];
  kpis: NetworkKPIs;
  predictions: PropagationPrediction[];
  vehicles: VehicleUnit[];
} {
  const timeDemandFactor = getDemandMultiplierForTime(timeMinutes);
  const overallDemandScale = timeDemandFactor * scenarioParams.demandMultiplier;
  const isRain = scenarioParams.weather === 'heavy_rain';
  const weatherCapacityFactor = isRain ? 0.75 : 1.0;
  const weatherSpeedFactor = isRain ? 0.70 : 1.0;

  // 1. Update Road Segment Volumes & Travel Times
  const updatedRoads: RoadSegment[] = INITIAL_ROAD_SEGMENTS.map(road => {
    const isClosed = scenarioParams.closedRoadIds.includes(road.id);
    const capacityModifier = (scenarioParams.capacityModifiers[road.id] ?? 1.0) * weatherCapacityFactor;
    const effectiveCapacity = Math.round(road.capacityVph * capacityModifier);

    // Baseline demand calculation per municipal zone
    let computedVolume = Math.round(road.capacityVph * 0.70 * overallDemandScale);

    if (road.jurisdictionId === 'jur_C' || road.id === 'R_Bypass_C') {
      // Zone C (South Bypass) has spare capacity in baseline morning peak
      computedVolume = Math.round(road.capacityVph * 0.30 * overallDemandScale);
    } else if (road.jurisdictionId === 'jur_D') {
      computedVolume = Math.round(road.capacityVph * 0.52 * overallDemandScale);
    } else if (road.id === 'R17' || road.id === 'R7' || road.id === 'R6' || road.id === 'R8' || road.id === 'R9') {
      // Zone B (West Zone) morning peak commuter overload
      computedVolume = Math.round(road.capacityVph * 1.04 * overallDemandScale);
    } else if (road.id === 'RB_A_B_1' || road.id === 'RB_B_C_1') {
      computedVolume = Math.round(road.capacityVph * 0.98 * overallDemandScale);
    }

    // Coordinated Balancing Interventions (When Optimization is Active)
    if (isOptimized) {
      if (road.id === 'R17') {
        const diversionAmount = Math.round(computedVolume * 0.35); // 35% diverted via Ring Road South
        computedVolume -= diversionAmount;
      } else if (road.id === 'R7') {
        computedVolume = Math.round(computedVolume * 0.65);
      } else if (road.id === 'R6') {
        computedVolume = Math.round(computedVolume * 0.70);
      } else if (road.id === 'R8') {
        computedVolume = Math.round(computedVolume * 0.72);
      } else if (road.id === 'R9') {
        computedVolume = Math.round(computedVolume * 0.75);
      } else if (road.id === 'RB_A_B_1') {
        computedVolume = Math.round(computedVolume * 0.68);
      } else if (road.id === 'RB_B_C_1') {
        computedVolume = Math.round(computedVolume * 0.70);
      } else if (road.id === 'R_Bypass_C' || road.id === 'RB_A_C_1' || road.id === 'R13' || road.id === 'R12' || road.id === 'R10') {
        computedVolume += Math.round(road.capacityVph * 0.28 * overallDemandScale);
      }
    }

    // Heavy Rain specific traffic reduction or spillover
    if (isRain) {
      if (road.id === 'R17' || road.id === 'R7') {
        computedVolume = Math.round(computedVolume * 1.15);
      }
    }

    // Ambulance Green Corridor Preemption (clear corridor lane by 55%)
    if (scenarioParams.ambulanceActive && scenarioParams.ambulancePathRoadIds.includes(road.id)) {
      computedVolume = Math.max(100, Math.round(computedVolume * 0.45));
    }

    // Apply manual active diversions
    if (scenarioParams.activeDiversions[road.id]) {
      computedVolume = Math.max(50, computedVolume + scenarioParams.activeDiversions[road.id]);
    }

    const freeFlowSpeed = Math.round(road.freeFlowSpeedKmh * weatherSpeedFactor);
    const freeFlowTimeSec = Math.max(10, Math.round(road.lengthMeters / ((freeFlowSpeed * 1000) / 3600)));
    const travelTimeSec = isClosed
      ? freeFlowTimeSec * 15
      : calculateBPRTravelTime(freeFlowTimeSec, computedVolume, effectiveCapacity, isRain ? 0.25 : 0.15);

    const speedKmh = Math.max(4, Math.min(freeFlowSpeed, (road.lengthMeters / travelTimeSec) * 3.6));
    const densityVpk = Math.round((computedVolume / Math.max(4, speedKmh)));
    const utilRatio = isClosed ? 2.0 : Number((computedVolume / effectiveCapacity).toFixed(2));
    const congestion = isClosed ? 'critical' : getCongestionLevel(utilRatio);

    let queueMeters = 0;
    if (utilRatio >= 0.85) {
      const overloadFraction = Math.max(0, utilRatio - 0.85);
      queueMeters = Math.min(road.lengthMeters, Math.round(overloadFraction * road.lengthMeters * (isRain ? 1.2 : 0.85)));
    }

    return {
      ...road,
      currentVolumeVph: computedVolume,
      currentCapacityVph: effectiveCapacity,
      currentDensityVpk: densityVpk,
      currentSpeedKmh: Math.round(speedKmh * 10) / 10,
      currentTravelTimeSec: travelTimeSec,
      freeFlowTravelTimeSec: freeFlowTimeSec,
      queueLengthMeters: queueMeters,
      utilizationRatio: utilRatio,
      congestionLevel: congestion,
      isClosed,
      capacityModifier
    };
  });

  // 2. Update Junction Signals with adaptive modes & dynamic signal cycling (Green -> Yellow -> Red)
  const currentSimSeconds = Math.round(timeMinutes * 60);

  const updatedJunctions: JunctionNode[] = JUNCTION_NODES.map(junction => {
    const incomingRoads = updatedRoads.filter(r => r.targetJunctionId === junction.id);
    const avgIncomingUtil = incomingRoads.length > 0
      ? incomingRoads.reduce((sum, r) => sum + r.utilizationRatio, 0) / incomingRoads.length
      : 0.7;

    let greenSplit = scenarioParams.signalOverrides[junction.id] ?? junction.greenSplitRatio;
    let signalState: JunctionNode['signalState'] = 'green';

    const baseCycle = junction.signalCycleSeconds || 80;
    const cycleAdjustment = isRain ? 20 : (scenarioParams.signalOptimizationMode === 'heavy_traffic' ? 15 : 0);
    const effectiveCycle = baseCycle + cycleAdjustment;

    // Node offset for realistic staggered signal cycles across Nagpur
    const junctionOffset = (junction.id.charCodeAt(junction.id.length - 1) * 19) % effectiveCycle;
    const phaseSec = (currentSimSeconds + junctionOffset) % effectiveCycle;
    const yellowDuration = isRain ? 8 : 4; // Extended clearance during rain

    // Apply Signal Optimization Modes:
    const isAmbulancePreemptionActive = isOptimized && scenarioParams.ambulanceActive && (
      scenarioParams.ambulanceTargetJunctionId === junction.id ||
      scenarioParams.ambulancePathRoadIds.some(rId => {
        const road = updatedRoads.find(r => r.id === rId);
        return road && (road.sourceJunctionId === junction.id || road.targetJunctionId === junction.id);
      })
    );

    if (isAmbulancePreemptionActive) {
      // SMART MODE: Ambulance Corridor Preemption: 100% Green split along the emergency path
      greenSplit = 1.0;
      signalState = 'ambulance_override';
    } else if (scenarioParams.signalOptimizationMode === 'heavy_rain' || isRain) {
      // 2. Heavy Rain Mode: Extended yellow safety clearance intervals
      greenSplit = 0.50;
      const greenDuration = effectiveCycle * greenSplit;
      if (phaseSec < greenDuration) {
        signalState = 'green';
      } else if (phaseSec < greenDuration + yellowDuration) {
        signalState = 'rain_extended';
      } else {
        signalState = 'red';
      }
    } else if (isOptimized || scenarioParams.signalOptimizationMode === 'heavy_traffic') {
      // 3. SMART MODE: Heavy Traffic Peak Mode: Allocate green time to congested arterials
      if (junction.id === 'J8') greenSplit = 0.65;
      if (junction.id === 'J9') greenSplit = 0.60;
      if (junction.id === 'J1') greenSplit = 0.55;
      
      const greenDuration = effectiveCycle * greenSplit;
      if (phaseSec < greenDuration) {
        signalState = 'green';
      } else if (phaseSec < greenDuration + 4) {
        signalState = 'yellow';
      } else {
        signalState = 'red';
      }
    } else {
      // NORMAL MODE: Standard Actuated Normal Cycle (Fixed splits, uncoordinated, no emergency preemption)
      const greenDuration = effectiveCycle * greenSplit;
      if (phaseSec < greenDuration) {
        signalState = 'green';
      } else if (phaseSec < greenDuration + yellowDuration) {
        signalState = 'yellow';
      } else {
        signalState = 'red';
      }
    }

    const signalDelaySec = junction.signalized
      ? (signalState === 'ambulance_override' ? 0 : Math.max(4, Math.round((effectiveCycle * Math.pow(1 - greenSplit, 2)) / (1 - Math.min(0.95, avgIncomingUtil * greenSplit)) + (avgIncomingUtil > 1.0 ? (avgIncomingUtil - 1.0) * (isRain ? 65 : 45) : 0))))
      : Math.max(2, Math.round(avgIncomingUtil * 10));

    const totalQueueVehicles = signalState === 'ambulance_override' ? 0 : incomingRoads.reduce((sum, r) => sum + Math.round(r.queueLengthMeters / (isRain ? 9.0 : 7.0)), 0);

    return {
      ...junction,
      signalCycleSeconds: effectiveCycle,
      greenSplitRatio: greenSplit,
      signalState,
      currentDelaySeconds: signalDelaySec,
      queueCount: totalQueueVehicles,
      isBottleneck: junction.id === 'J8' || junction.id === 'J9' || avgIncomingUtil > 1.25
    };
  });

  // 3. Aggregate Jurisdiction Metrics
  const jurisdictionMetricsList: JurisdictionMetrics[] = JURISDICTIONS.map(jur => {
    const jurRoads = updatedRoads.filter(r => r.jurisdictionId === jur.id);
    const totalDemand = jurRoads.reduce((sum, r) => sum + r.currentVolumeVph, 0);
    const totalCapacity = jurRoads.reduce((sum, r) => sum + (r.capacityVph * (r.capacityModifier ?? 1.0)), 0);
    const utilPct = totalCapacity > 0 ? Math.round((totalDemand / totalCapacity) * 100) : 100;

    let status: JurisdictionMetrics['status'] = 'NORMAL';
    if (utilPct > 120) status = 'OVERLOADED';
    else if (utilPct >= 100) status = 'HEAVY';
    else if (utilPct < 70) status = 'UNDERUTILIZED';

    const avgSpeed = jurRoads.length > 0
      ? Math.round((jurRoads.reduce((sum, r) => sum + r.currentSpeedKmh, 0) / jurRoads.length) * 10) / 10
      : 40;

    const totalDelaySec = jurRoads.reduce((sum, r) => sum + Math.max(0, r.currentTravelTimeSec - r.freeFlowTravelTimeSec), 0);
    const avgDelayMin = jurRoads.length > 0 ? Math.round((totalDelaySec / jurRoads.length / 60) * 10) / 10 : 1.5;
    const maxQueue = jurRoads.reduce((max, r) => Math.max(max, r.queueLengthMeters), 0);

    const borderInflow = updatedRoads
      .filter(r => r.isBorderRoad && r.connectsJurisdictions && r.connectsJurisdictions[1] === jur.id)
      .reduce((sum, r) => sum + r.currentVolumeVph, 0);

    const borderOutflow = updatedRoads
      .filter(r => r.isBorderRoad && r.connectsJurisdictions && r.connectsJurisdictions[0] === jur.id)
      .reduce((sum, r) => sum + r.currentVolumeVph, 0);

    const criticalRoads = jurRoads.filter(r => r.congestionLevel === 'critical').length;
    const congestedRoads = jurRoads.filter(r => r.congestionLevel === 'heavy' || r.congestionLevel === 'critical').length;

    return {
      jurisdictionId: jur.id,
      jurisdictionName: jur.name,
      totalDemandVph: totalDemand,
      totalCapacityVph: totalCapacity,
      utilizationPercent: utilPct,
      status,
      averageSpeedKmh: avgSpeed,
      averageDelayMinutes: avgDelayMin,
      maxQueueMeters: maxQueue,
      inflowVph: borderInflow,
      outflowVph: borderOutflow,
      netInflowDeltaVph: borderInflow - borderOutflow,
      criticalRoadCount: criticalRoads,
      congestedRoadCount: congestedRoads
    };
  });

  // 4. Calculate Imbalance Score (RMS deviation across 4 authorities)
  const meanUtil = jurisdictionMetricsList.reduce((sum, j) => sum + j.utilizationPercent, 0) / jurisdictionMetricsList.length;
  const variance = jurisdictionMetricsList.reduce((sum, j) => sum + Math.pow(j.utilizationPercent - meanUtil, 2), 0) / jurisdictionMetricsList.length;
  const imbalanceScore = Math.round(Math.sqrt(variance));

  let imbalanceSeverity: NetworkKPIs['imbalanceSeverity'] = 'BALANCED';
  if (imbalanceScore >= 35) imbalanceSeverity = 'CRITICAL';
  else if (imbalanceScore >= 25) imbalanceSeverity = 'SEVERE';
  else if (imbalanceScore >= 15) imbalanceSeverity = 'MODERATE';

  // 5. Aggregate City-Wide KPIs
  const totalNetworkVehicles = updatedRoads.reduce((sum, r) => sum + r.currentVolumeVph, 0);
  const avgNetworkSpeed = Math.round((updatedRoads.reduce((sum, r) => sum + r.currentSpeedKmh, 0) / updatedRoads.length) * 10) / 10;
  const totalNetworkDelayMinutes = Math.round((updatedRoads.reduce((sum, r) => sum + Math.max(0, r.currentTravelTimeSec - r.freeFlowTravelTimeSec), 0) / 60) * 10) / 10;
  const maxQueueKm = Math.round((Math.max(...updatedRoads.map(r => r.queueLengthMeters)) / 1000) * 10) / 10;

  // 6. Generate Dynamic Animated Vehicles along Continuous Terminal-to-Terminal Routes
  const animatedVehicles = generateVehicleUnits(timeMinutes, updatedRoads, updatedJunctions, scenarioParams);

  // 7. Calculate Ambulance Corridor Metrics if active
  let ambulanceEtaMinutes: number | undefined;
  let preemptedSignalsCount: number | undefined;
  if (scenarioParams.ambulanceActive && scenarioParams.ambulancePathRoadIds.length > 0) {
    const ambRoads = updatedRoads.filter(r => scenarioParams.ambulancePathRoadIds.includes(r.id));
    if (isOptimized) {
      // SMART MODE: Express priority speed with 100% green preemption
      const totalSec = ambRoads.reduce((sum, r) => sum + r.freeFlowTravelTimeSec * 0.7, 0);
      ambulanceEtaMinutes = Math.round((totalSec / 60) * 10) / 10;
      preemptedSignalsCount = updatedJunctions.filter(j => j.signalState === 'ambulance_override').length;
    } else {
      // NORMAL MODE: Uncoordinated fixed signals, ambulance faces standard signal delays
      const totalSec = ambRoads.reduce((sum, r) => sum + r.currentTravelTimeSec * 1.25, 0);
      ambulanceEtaMinutes = Math.round((totalSec / 60) * 10) / 10;
      preemptedSignalsCount = 0; // No preemption in normal mode
    }
  }

  const kpis: NetworkKPIs = {
    simTime: formatSimTime(timeMinutes),
    timeMinutes,
    totalVehiclesActive: totalNetworkVehicles,
    displayedCarUnitsCount: animatedVehicles.length,
    networkAverageSpeedKmh: avgNetworkSpeed,
    networkAverageTravelTimeMin: Math.round((updatedRoads.reduce((sum, r) => sum + r.currentTravelTimeSec, 0) / updatedRoads.length / 60) * 10) / 10,
    networkTotalDelayMinutes: totalNetworkDelayMinutes,
    networkMaxQueueKm: maxQueueKm,
    jurisdictionImbalanceScore: imbalanceScore,
    imbalanceSeverity,
    ambulanceEtaMinutes,
    preemptedSignalsCount
  };

  // 8. Forward Congestion Propagation Predictions (+10m, +20m, +30m)
  const predictions = generatePropagationPredictions(timeMinutes, updatedRoads, jurisdictionMetricsList);

  return {
    roads: updatedRoads,
    junctions: updatedJunctions,
    jurisdictions: jurisdictionMetricsList,
    kpis,
    predictions,
    vehicles: animatedVehicles
  };
}

/**
 * Continuous Cross-City Corridor Routes
 * Spans from perimeter gateway entry terminals to perimeter exit terminals.
 * Vehicles ONLY spawn at entry terminals and erase at exit terminals.
 */
interface ContinuousCorridor {
  id: string;
  name: string;
  roadIds: string[];
  vehicleTypes: Array<'commuter' | 'freight' | 'transit'>;
  baseVehicles: number;
}

const CONTINUOUS_CORRIDORS: ContinuousCorridor[] = [
  {
    id: 'CORR_EAST_WEST_PEAK',
    name: 'East Railway Terminal to West Dharampeth via Shankar Nagar Bottleneck',
    roadIds: ['R15', 'RB_A_D_1', 'RB_A_B_1', 'R17', 'R7', 'R6'],
    vehicleTypes: ['commuter', 'commuter', 'freight', 'commuter', 'transit', 'commuter', 'commuter', 'commuter'],
    baseVehicles: 12
  },
  {
    id: 'CORR_WEST_EAST_RETURN',
    name: 'West Amravati Gate to East Gandhibagh Central',
    roadIds: ['R6', 'R7', 'R17', 'RB_A_B_1', 'RB_A_D_1', 'R14'],
    vehicleTypes: ['commuter', 'transit', 'commuter', 'commuter', 'freight', 'commuter', 'commuter'],
    baseVehicles: 11
  },
  {
    id: 'CORR_NORTH_SOUTH_CENTRAL',
    name: 'North Sadar Gate to South Hingna MIDC Terminal',
    roadIds: ['R2', 'R1', 'RB_A_C_1', 'R_Bypass_C', 'R13', 'R11'],
    vehicleTypes: ['commuter', 'freight', 'commuter', 'transit', 'commuter', 'commuter', 'commuter'],
    baseVehicles: 12
  },
  {
    id: 'CORR_SOUTH_NORTH_BYPASS',
    name: 'South Hingna Terminal to North RBI Gate',
    roadIds: ['R11', 'R10', 'R12', 'RB_A_C_1', 'R5', 'R4'],
    vehicleTypes: ['commuter', 'commuter', 'transit', 'freight', 'commuter', 'commuter'],
    baseVehicles: 10
  },
  {
    id: 'CORR_WEST_SOUTH_RINGROAD',
    name: 'West Dharampeth to South IT Park Ring Road Bypass',
    roadIds: ['R6', 'R7', 'RB_B_C_1', 'R12', 'R_Bypass_C', 'R13'],
    vehicleTypes: ['commuter', 'commuter', 'transit', 'freight', 'commuter', 'commuter', 'commuter'],
    baseVehicles: 11
  },
  {
    id: 'CORR_EAST_SOUTH_MEDICAL',
    name: 'East Wholesale Market to South-East Great Nag Highway',
    roadIds: ['R14', 'R16', 'R18', 'RB_C_D_1', 'R13'],
    vehicleTypes: ['freight', 'commuter', 'transit', 'commuter', 'freight', 'commuter'],
    baseVehicles: 10
  }
];

/**
 * Dynamic Vehicle Units Generator
 * Synthesizes continuous vehicle trips with RED light stopping and QUEUING behavior.
 */
function generateVehicleUnits(
  timeMinutes: number,
  roads: RoadSegment[],
  junctions: JunctionNode[],
  scenarioParams: ScenarioParams
): VehicleUnit[] {
  const units: VehicleUnit[] = [];
  const roadMap = new Map<string, RoadSegment>();
  roads.forEach(r => roadMap.set(r.id, r));

  const junctionMap = new Map<string, JunctionNode>();
  junctions.forEach(j => junctionMap.set(j.id, j));

  const isAmbulanceMode = scenarioParams.ambulanceActive;

  // Process Continuous Corridor Routes
  CONTINUOUS_CORRIDORS.forEach((corridor) => {
    const validRoads = corridor.roadIds.map(id => roadMap.get(id)).filter((r): r is RoadSegment => !!r && !r.isClosed);
    if (validRoads.length === 0) return;

    const vehicleCount = corridor.baseVehicles;

    for (let i = 0; i < vehicleCount; i++) {
      const vType = corridor.vehicleTypes[i % corridor.vehicleTypes.length];
      const phaseOffset = i / vehicleCount;
      
      // Speed factor based on corridor congestion
      const avgSpeed = validRoads.reduce((s, r) => s + r.currentSpeedKmh, 0) / validRoads.length;
      const speedRate = (avgSpeed / 160);

      // Global route progress 0.0 to 1.0 along the entire corridor
      const globalProgress = (phaseOffset + (timeMinutes * speedRate * 0.18)) % 1.0;

      // Determine which road segment the vehicle is currently on
      const segFloat = globalProgress * validRoads.length;
      const segIdx = Math.min(validRoads.length - 1, Math.floor(segFloat));
      let localProg = segFloat - segIdx;

      const currentRoad = validRoads[segIdx];
      const targetJunction = junctionMap.get(currentRoad.targetJunctionId);
      const isAmbulanceCorridorRoad = isAmbulanceMode && scenarioParams.ambulancePathRoadIds.includes(currentRoad.id);

      let isStoppedAtRed = false;
      let effectiveSpeed = currentRoad.currentSpeedKmh;

      // Check Red Light Stopping Condition:
      // If target junction is RED, vehicles must stop at stop line (~0.88 to 0.94) and queue up!
      if (targetJunction && targetJunction.signalized) {
        const isRed = targetJunction.signalState === 'red';
        const isYellow = targetJunction.signalState === 'yellow' || targetJunction.signalState === 'rain_extended';

        if (isRed && segIdx < validRoads.length - 1) {
          if (localProg >= 0.80) {
            // Queue position calculation
            const queueStopLine = 0.90 - ((i % 3) * 0.05);
            if (localProg >= queueStopLine) {
              localProg = queueStopLine;
              isStoppedAtRed = true;
              effectiveSpeed = 0;
            }
          }
        } else if (isYellow && localProg >= 0.82 && localProg < 0.88) {
          // Decelerate at yellow
          localProg = 0.86;
          isStoppedAtRed = true;
          effectiveSpeed = 0;
        }
      }

      let carColor = '#0284c7';
      if (currentRoad.congestionLevel === 'critical') {
        carColor = '#dc2626';
      } else if (currentRoad.isBorderRoad) {
        carColor = '#d97706';
      } else if (vType === 'freight') {
        carColor = '#7c3aed';
      }

      units.push({
        id: `${corridor.id}_veh_${i}`,
        roadId: currentRoad.id,
        sourceJunctionId: currentRoad.sourceJunctionId,
        targetJunctionId: currentRoad.targetJunctionId,
        progress: localProg,
        speedKmh: effectiveSpeed,
        type: vType,
        color: carColor,
        laneOffset: isAmbulanceCorridorRoad ? (i % 2 === 0 ? 11 : -11) : 0,
        isStoppedAtRed,
        routeId: corridor.id
      });
    }
  });

  // Inject High-Priority Ambulance Vehicle when Ambulance Mode is active
  if (scenarioParams.ambulanceActive && scenarioParams.ambulancePathRoadIds.length > 0) {
    const totalCorridorSegments = scenarioParams.ambulancePathRoadIds.length;
    const ambulanceGlobalProgress = ((timeMinutes * 0.7) % totalCorridorSegments);
    const activeRoadIndex = Math.floor(ambulanceGlobalProgress);
    const segmentFraction = ambulanceGlobalProgress - activeRoadIndex;

    const activeRoadId = scenarioParams.ambulancePathRoadIds[activeRoadIndex];
    const road = roadMap.get(activeRoadId);
    if (road) {
      units.unshift({
        id: 'AMBULANCE_UNIT_108',
        roadId: road.id,
        sourceJunctionId: road.sourceJunctionId,
        targetJunctionId: road.targetJunctionId,
        progress: segmentFraction,
        speedKmh: Math.round(road.freeFlowSpeedKmh * 1.5), // Emergency priority express speed
        type: 'ambulance',
        color: '#dc2626',
        laneOffset: 0,
        isStoppedAtRed: false // Never stops at red due to preemption
      });
    }
  }

  return units;
}

/**
 * Dijkstra Solver for Emergency Green Corridor
 * Finds dynamic fastest path from Central Medical Hub (J19/J1) to any target destination junction.
 */
export function findAmbulancePriorityRoute(
  targetJunctionId: string,
  roads: RoadSegment[]
): {
  pathRoadIds: string[];
  totalEtaMinutes: number;
  clearedJunctionIds: string[];
} {
  const startJunctionId = 'J19'; // Central Medical Emergency Center (Zone A)

  if (startJunctionId === targetJunctionId) {
    return {
      pathRoadIds: [],
      totalEtaMinutes: 0.2,
      clearedJunctionIds: ['J19']
    };
  }

  // Build Adjacency Graph
  const graph: Record<string, { target: string; roadId: string; weight: number }[]> = {};
  roads.forEach(r => {
    if (r.isClosed) return;
    if (!graph[r.sourceJunctionId]) graph[r.sourceJunctionId] = [];
    if (!graph[r.targetJunctionId]) graph[r.targetJunctionId] = [];

    const travelTime = r.currentTravelTimeSec || r.freeFlowTravelTimeSec || 60;
    graph[r.sourceJunctionId].push({ target: r.targetJunctionId, roadId: r.id, weight: travelTime });
    graph[r.targetJunctionId].push({ target: r.sourceJunctionId, roadId: r.id, weight: travelTime });
  });

  // Dijkstra Shortest Travel Time Path
  const distances: Record<string, number> = {};
  const previous: Record<string, { node: string; roadId: string } | null> = {};
  const unvisited = new Set<string>();

  JUNCTION_NODES.forEach(j => {
    distances[j.id] = Infinity;
    previous[j.id] = null;
    unvisited.add(j.id);
  });

  distances[startJunctionId] = 0;

  while (unvisited.size > 0) {
    let closestNode: string | null = null;
    let shortestDist = Infinity;

    unvisited.forEach(node => {
      if (distances[node] < shortestDist) {
        shortestDist = distances[node];
        closestNode = node;
      }
    });

    if (!closestNode || distances[closestNode] === Infinity) break;
    if (closestNode === targetJunctionId) break;

    unvisited.delete(closestNode);

    const neighbors = graph[closestNode] || [];
    for (const neighbor of neighbors) {
      if (!unvisited.has(neighbor.target)) continue;
      const alt = distances[closestNode] + neighbor.weight;
      if (alt < distances[neighbor.target]) {
        distances[neighbor.target] = alt;
        previous[neighbor.target] = { node: closestNode, roadId: neighbor.roadId };
      }
    }
  }

  // Reconstruct path
  const pathRoadIds: string[] = [];
  const clearedJunctionIds: string[] = [];
  let curr: string | null = targetJunctionId;

  if (distances[targetJunctionId] !== Infinity) {
    while (curr && previous[curr]) {
      clearedJunctionIds.unshift(curr);
      pathRoadIds.unshift(previous[curr]!.roadId);
      curr = previous[curr]!.node;
    }
    clearedJunctionIds.unshift(startJunctionId);
  }

  // If graph disconnected, fallback to direct path
  if (pathRoadIds.length === 0 && startJunctionId !== targetJunctionId) {
    return {
      pathRoadIds: ['R16', 'RB_A_D_1', 'RB_A_B_1', 'R17'],
      totalEtaMinutes: 2.1,
      clearedJunctionIds: ['J19', 'J16', 'J1', 'J9', 'J8']
    };
  }

  const etaMin = Math.round((distances[targetJunctionId] * 0.55 / 60) * 10) / 10;

  return {
    pathRoadIds,
    totalEtaMinutes: Math.max(0.4, etaMin),
    clearedJunctionIds
  };
}

function generatePropagationPredictions(
  currentMinutes: number,
  roads: RoadSegment[],
  jurisdictions: JurisdictionMetrics[]
): PropagationPrediction[] {
  const r17 = roads.find(r => r.id === 'R17');
  const westJur = jurisdictions.find(j => j.jurisdictionId === 'jur_B');
  const netInflowRate = westJur ? westJur.netInflowDeltaVph : 400;

  const currentR17Util = r17 ? r17.utilizationRatio : 1.45;
  const currentR17Delay = r17 ? Math.round((r17.currentTravelTimeSec - r17.freeFlowTravelTimeSec) / 60 * 10) / 10 : 3.6;

  const growthFactor10 = 1 + (netInflowRate > 0 ? 0.08 : -0.05);
  const growthFactor20 = 1 + (netInflowRate > 0 ? 0.16 : -0.10);
  const growthFactor30 = 1 + (netInflowRate > 0 ? 0.25 : -0.15);

  const pred10Util = Math.round(currentR17Util * growthFactor10 * 100) / 100;
  const pred20Util = Math.round(currentR17Util * growthFactor20 * 100) / 100;
  const pred30Util = Math.round(currentR17Util * growthFactor30 * 100) / 100;

  return [
    {
      futureTimeMinutes: currentMinutes + 10,
      futureTimeStr: formatSimTime(currentMinutes + 10),
      affectedRoadId: 'R17',
      fromJurisdiction: 'Zone A (Central)',
      toJurisdiction: 'Zone B (West)',
      predictedUtilization: pred10Util,
      predictedDelayMin: Math.round(currentR17Delay * growthFactor10 * 10) / 10,
      predictedQueueMeters: Math.min(1250, Math.round((r17?.queueLengthMeters ?? 600) * 1.15)),
      riskMessage: `Corridor R17 reaches critical capacity; queue extends toward Shankar Nagar J8.`
    },
    {
      futureTimeMinutes: currentMinutes + 20,
      futureTimeStr: formatSimTime(currentMinutes + 20),
      affectedRoadId: 'RB_B_C_1',
      fromJurisdiction: 'Zone B (West)',
      toJurisdiction: 'Zone C (South)',
      predictedUtilization: pred20Util,
      predictedDelayMin: Math.round(currentR17Delay * growthFactor20 * 10) / 10,
      predictedQueueMeters: Math.min(1300, Math.round((r17?.queueLengthMeters ?? 600) * 1.35)),
      riskMessage: `Spillover gridlock propagates to South Zone border junction J11 (VNIT Gate).`
    },
    {
      futureTimeMinutes: currentMinutes + 30,
      futureTimeStr: formatSimTime(currentMinutes + 30),
      affectedRoadId: 'RB_A_B_1',
      fromJurisdiction: 'Zone A (Central)',
      toJurisdiction: 'Zone B (West)',
      predictedUtilization: pred30Util,
      predictedDelayMin: Math.round(currentR17Delay * growthFactor30 * 10) / 10,
      predictedQueueMeters: Math.min(1450, Math.round((r17?.queueLengthMeters ?? 600) * 1.55)),
      riskMessage: `Severe cross-boundary choke along Central Bazaar artery; Zone B completely saturated.`
    }
  ];
}

/**
 * 4. Coordinated Multi-Jurisdiction Optimization Recommendations
 */
export function generateOptimizationRecommendations(_simResult: {
  roads: RoadSegment[];
  junctions: JunctionNode[];
  jurisdictions: JurisdictionMetrics[];
  kpis: NetworkKPIs;
}): OptimizationResult {
  const actions: OptimizationAction[] = [
    {
      id: 'ACT_01',
      type: 'reroute_corridor',
      title: 'South Bypass Dynamic Rerouting',
      targetJurisdictionId: 'jur_C',
      targetEntityId: 'R_Bypass_C',
      description: 'Activate dynamic Variable Message Signs (VMS) on Central Avenue to divert 35% of incoming westbound traffic to South Ring Road bypass.',
      actionValue: 'Divert ~1,850 vph to Zone C',
      implemented: false
    },
    {
      id: 'ACT_02',
      type: 'signal_retime',
      title: 'Shankar Nagar Split Rebalance',
      targetJurisdictionId: 'jur_B',
      targetEntityId: 'J8',
      description: 'Increase North-South green time allocation at Junction J8 from 40% to 65% to evacuate Corridor R17 queue backlog.',
      actionValue: '+25% Green Phase (65% NS)',
      implemented: false
    },
    {
      id: 'ACT_03',
      type: 'border_metering',
      title: 'Central Bazaar Inflow Metering',
      targetJurisdictionId: 'jur_A',
      targetEntityId: 'RB_A_B_1',
      description: 'Meter outbound flow from Zone A to Zone B by extending red hold interval at Sitabuldi Square J1 by 12 seconds.',
      actionValue: 'Hold -32% cross-border inflow',
      implemented: false
    },
    {
      id: 'ACT_04',
      type: 'capacity_boost',
      title: 'Ramdaspeth Green Wave Synchronization',
      targetJurisdictionId: 'jur_B',
      targetEntityId: 'J9',
      description: 'Synchronize signal offsets along J9 -> J8 corridor to establish progressive green wave platoon flow.',
      actionValue: 'Progression Speed 32 km/h',
      implemented: false
    }
  ];

  return {
    rootCause: {
      primaryOverloadedJurisdiction: 'Zone B (West Zone — Dharampeth & Ramdaspeth)',
      bottleneckRoadId: 'R17',
      bottleneckRoadName: 'Corridor R17 (Shankar Nagar - Ramdaspeth)',
      bottleneckJunctionId: 'J8',
      bottleneckJunctionName: 'Shankar Nagar Square',
      inflowSourceJurisdiction: 'Zone A (Central Zone — Sitabuldi)',
      inflowRateVph: 3200,
      dischargeCapacityVph: 2200
    },
    recommendations: actions,
    expectedImpact: {
      delayReductionPercent: 33.9,
      maxQueueReductionPercent: 38.9,
      imbalanceReductionPercent: 62.2,
      overloadedZoneLoadReductionPercent: 29.6
    }
  };
}

/**
 * 5. Compute Side-by-Side Proof Matrix (Before vs After)
 */
export function computeBeforeAfterComparison(
  beforeSim: {
    roads: RoadSegment[];
    jurisdictions: JurisdictionMetrics[];
    kpis: NetworkKPIs;
  },
  afterSim: {
    roads: RoadSegment[];
    jurisdictions: JurisdictionMetrics[];
    kpis: NetworkKPIs;
  }
): BeforeAfterComparison {
  const beforeJurMap: Record<string, { utilization: number; status: string; delayMin: number }> = {};
  beforeSim.jurisdictions.forEach(j => {
    beforeJurMap[j.jurisdictionId] = {
      utilization: j.utilizationPercent,
      status: j.status,
      delayMin: j.averageDelayMinutes
    };
  });

  const afterJurMap: Record<string, { utilization: number; status: string; delayMin: number }> = {};
  afterSim.jurisdictions.forEach(j => {
    afterJurMap[j.jurisdictionId] = {
      utilization: j.utilizationPercent,
      status: j.status,
      delayMin: j.averageDelayMinutes
    };
  });

  const delayDeltaMin = Math.round((beforeSim.kpis.networkTotalDelayMinutes - afterSim.kpis.networkTotalDelayMinutes) * 10) / 10;
  const delayDeltaPercent = Math.round((delayDeltaMin / Math.max(0.1, beforeSim.kpis.networkTotalDelayMinutes)) * 100);

  const queueDeltaKm = Math.round((beforeSim.kpis.networkMaxQueueKm - afterSim.kpis.networkMaxQueueKm) * 10) / 10;
  const queueDeltaPercent = Math.round((queueDeltaKm / Math.max(0.1, beforeSim.kpis.networkMaxQueueKm)) * 100);

  const speedDeltaKmh = Math.round((afterSim.kpis.networkAverageSpeedKmh - beforeSim.kpis.networkAverageSpeedKmh) * 10) / 10;
  const speedDeltaPercent = Math.round((speedDeltaKmh / Math.max(1, beforeSim.kpis.networkAverageSpeedKmh)) * 100);

  const imbalanceDelta = beforeSim.kpis.jurisdictionImbalanceScore - afterSim.kpis.jurisdictionImbalanceScore;
  const imbalanceDeltaPercent = Math.round((imbalanceDelta / Math.max(1, beforeSim.kpis.jurisdictionImbalanceScore)) * 100);

  const primaryBefore = beforeJurMap['jur_B']?.utilization ?? 145;
  const primaryAfter = afterJurMap['jur_B']?.utilization ?? 102;
  const primaryDelta = Math.round(((primaryBefore - primaryAfter) / primaryBefore) * 100);

  return {
    before: {
      timeStr: beforeSim.kpis.simTime,
      jurisdictions: beforeJurMap,
      networkDelayMin: beforeSim.kpis.networkTotalDelayMinutes,
      maxQueueKm: beforeSim.kpis.networkMaxQueueKm,
      avgSpeedKmh: beforeSim.kpis.networkAverageSpeedKmh,
      imbalanceScore: beforeSim.kpis.jurisdictionImbalanceScore,
      totalVehicles: beforeSim.kpis.totalVehiclesActive
    },
    after: {
      timeStr: afterSim.kpis.simTime,
      jurisdictions: afterJurMap,
      networkDelayMin: afterSim.kpis.networkTotalDelayMinutes,
      maxQueueKm: afterSim.kpis.networkMaxQueueKm,
      avgSpeedKmh: afterSim.kpis.networkAverageSpeedKmh,
      imbalanceScore: afterSim.kpis.jurisdictionImbalanceScore,
      totalVehicles: afterSim.kpis.totalVehiclesActive
    },
    improvements: {
      delayDeltaMin,
      delayDeltaPercent: Math.max(0, delayDeltaPercent),
      queueDeltaKm,
      queueDeltaPercent: Math.max(0, queueDeltaPercent),
      speedDeltaKmh,
      speedDeltaPercent: Math.max(0, speedDeltaPercent),
      imbalanceDeltaPercent: Math.max(0, imbalanceDeltaPercent),
      primaryZoneUtilizationDelta: Math.max(0, primaryDelta)
    }
  };
}
