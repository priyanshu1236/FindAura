import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  getDemandMultiplierForTime,
  calculateBPRTravelTime,
  runSimulationStep,
  generateOptimizationRecommendations,
  computeBeforeAfterComparison,
  findAmbulancePriorityRoute
} from './trafficEngine.js';
import { ScenarioParams } from '../types/traffic.js';

const defaultParams: ScenarioParams = {
  demandMultiplier: 1.0,
  weather: 'clear',
  signalOptimizationMode: 'standard',
  ambulanceActive: false,
  ambulanceTargetJunctionId: 'J8',
  ambulancePathRoadIds: [],
  closedRoadIds: [],
  capacityModifiers: {},
  signalOverrides: {},
  activeDiversions: {}
};

describe('FindAura Traffic Simulation & Adaptive Optimization Verification', () => {
  it('Demand multiplier peaks during morning commuter window (10:00 - 10:30 AM)', () => {
    const earlyMorning = getDemandMultiplierForTime(0); // 09:00 AM
    const peakMorning = getDemandMultiplierForTime(75); // 10:15 AM
    const lateMorning = getDemandMultiplierForTime(180); // 12:00 PM

    assert.ok(peakMorning > earlyMorning, 'Peak demand must exceed 9:00 AM base');
    assert.ok(peakMorning > lateMorning, 'Peak demand must exceed 12:00 PM base');
    assert.ok(peakMorning >= 1.35, 'Peak demand multiplier should reach ~1.4x');
  });

  it('BPR travel time increases non-linearly with V/C ratio', () => {
    const freeFlow = 100;
    const capacity = 2000;

    const tUncongested = calculateBPRTravelTime(freeFlow, 1000, capacity); // V/C = 0.5
    const tAtCapacity = calculateBPRTravelTime(freeFlow, 2000, capacity); // V/C = 1.0
    const tOverloaded = calculateBPRTravelTime(freeFlow, 3000, capacity); // V/C = 1.5

    assert.strictEqual(tUncongested, 101);
    assert.strictEqual(tAtCapacity, 115);
    assert.ok(tOverloaded > 170, 'Overloaded corridor travel time must exceed 170s');
  });

  it('Simulation correctly identifies Zone B overload and generates vehicle units', () => {
    const sim = runSimulationStep(75, defaultParams, false); // 10:15 AM peak
    const zoneB = sim.jurisdictions.find(j => j.jurisdictionId === 'jur_B');
    const zoneC = sim.jurisdictions.find(j => j.jurisdictionId === 'jur_C');

    assert.ok(zoneB, 'Zone B must exist');
    assert.ok(zoneC, 'Zone C must exist');
    assert.ok(zoneB.utilizationPercent > 120, `Zone B should be overloaded in peak (got ${zoneB.utilizationPercent}%)`);
    assert.ok(zoneC.utilizationPercent < 70, `Zone C should have spare capacity (got ${zoneC.utilizationPercent}%)`);
    assert.ok(sim.vehicles.length > 50, 'Must generate animated vehicle units along network');
  });

  it('Optimization engine reduces network delay and balances jurisdiction loads', () => {
    const before = runSimulationStep(75, defaultParams, false);
    const recommendations = generateOptimizationRecommendations(before);
    assert.ok(recommendations.recommendations.length >= 3, 'Should generate at least 3 coordinated actions');

    const after = runSimulationStep(75, defaultParams, true);
    const comparison = computeBeforeAfterComparison(before, after);

    assert.ok(comparison.improvements.delayDeltaPercent > 20, 'Delay reduction should be > 20%');
    assert.ok(comparison.improvements.imbalanceDeltaPercent > 35, 'Imbalance score reduction should be > 35%');
    assert.ok(after.jurisdictions.find(j => j.jurisdictionId === 'jur_B')!.utilizationPercent < 110, 'Zone B load must drop near 100%');
  });

  it('Heavy rain weather mode reduces speed and capacity', () => {
    const clearSim = runSimulationStep(60, defaultParams, false);
    const rainSim = runSimulationStep(60, { ...defaultParams, weather: 'heavy_rain' }, false);

    assert.ok(rainSim.kpis.networkAverageSpeedKmh < clearSim.kpis.networkAverageSpeedKmh, 'Rain speed must be slower than clear sky');
    assert.ok(rainSim.kpis.networkTotalDelayMinutes > clearSim.kpis.networkTotalDelayMinutes, 'Rain delay must exceed clear delay');
  });

  it('Ambulance priority routing solver finds optimal route and preempts signals', () => {
    const sim = runSimulationStep(60, defaultParams, false);
    const route = findAmbulancePriorityRoute('J8', sim.roads);

    assert.ok(route.pathRoadIds.length > 0, 'Must find valid ambulance road sequence');
    assert.ok(route.totalEtaMinutes > 0, 'Ambulance ETA must be calculated');

    const ambulanceSim = runSimulationStep(60, {
      ...defaultParams,
      ambulanceActive: true,
      ambulanceTargetJunctionId: 'J8',
      ambulancePathRoadIds: route.pathRoadIds,
      signalOptimizationMode: 'ambulance_priority'
    }, false);

    const ambulanceUnit = ambulanceSim.vehicles.find(v => v.type === 'ambulance');
    assert.ok(ambulanceUnit, 'Ambulance vehicle unit must be active on map');
    assert.strictEqual(ambulanceUnit?.type, 'ambulance');
  });

  it('Ambulance routes to ALL 20 junctions follow physically connected roads with zero flying', () => {
    const sim = runSimulationStep(60, defaultParams, false);
    const roadMap = new Map<string, { src: string; tgt: string }>();
    sim.roads.forEach(r => {
      roadMap.set(r.id, { src: r.sourceJunctionId, tgt: r.targetJunctionId });
    });

    // Test routing from Medical Center (J19) to every single junction J1..J20
    for (let i = 1; i <= 20; i++) {
      const targetId = `J${i}`;
      const route = findAmbulancePriorityRoute(targetId, sim.roads);

      assert.ok(route.clearedJunctionIds.length >= 1, `Must have waypoints for ${targetId}`);
      assert.strictEqual(route.clearedJunctionIds[0], 'J19', `Route to ${targetId} must start at J19`);
      assert.strictEqual(route.clearedJunctionIds[route.clearedJunctionIds.length - 1], targetId, `Route must end at ${targetId}`);

      // Verify every consecutive pair in clearedJunctionIds connects via a real road
      for (let w = 0; w < route.clearedJunctionIds.length - 1; w++) {
        const u = route.clearedJunctionIds[w];
        const v = route.clearedJunctionIds[w + 1];
        const roadId = route.pathRoadIds[w];
        const rInfo = roadMap.get(roadId);

        assert.ok(rInfo, `Road ${roadId} must exist between ${u} and ${v}`);
        const connects = (rInfo.src === u && rInfo.tgt === v) || (rInfo.src === v && rInfo.tgt === u);
        assert.ok(connects, `Road ${roadId} (${rInfo.src}<->${rInfo.tgt}) must connect ${u} to ${v}`);
      }
    }
  });

  it('Mode switching (NORMAL -> SMART -> NORMAL -> SMART) maintains consistent simulation state', () => {
    // 1. Initial Normal Mode
    const normalStep1 = runSimulationStep(45, defaultParams, false);
    assert.strictEqual(normalStep1.roads.length, 29);
    assert.strictEqual(normalStep1.junctions.length, 20);

    // 2. Switch to Smart Mode
    const smartStep1 = runSimulationStep(45, { ...defaultParams, signalOptimizationMode: 'heavy_traffic' }, true);
    assert.strictEqual(smartStep1.roads.length, 29);
    assert.strictEqual(smartStep1.junctions.length, 20);
    assert.ok(smartStep1.kpis.networkAverageSpeedKmh > normalStep1.kpis.networkAverageSpeedKmh);

    // 3. Switch back to Normal Mode
    const normalStep2 = runSimulationStep(45, defaultParams, false);
    assert.strictEqual(normalStep2.roads.length, 29);
    assert.strictEqual(normalStep2.kpis.networkTotalDelayMinutes, normalStep1.kpis.networkTotalDelayMinutes);

    // 4. Switch back to Smart Mode
    const smartStep2 = runSimulationStep(45, { ...defaultParams, signalOptimizationMode: 'heavy_traffic' }, true);
    assert.strictEqual(smartStep2.roads.length, 29);
    assert.strictEqual(smartStep2.kpis.networkTotalDelayMinutes, smartStep1.kpis.networkTotalDelayMinutes);
  });
});
