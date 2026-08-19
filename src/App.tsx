import React, { useState, useEffect, useMemo } from 'react';
import {
  runSimulationStep,
  generateOptimizationRecommendations,
  computeBeforeAfterComparison,
  formatSimTime,
  findAmbulancePriorityRoute
} from './engine/trafficEngine';
import { ScenarioParams, OptimizationResult, BeforeAfterComparison } from './types/traffic';
import { KPIHeader } from './components/KPIHeader';
import { DigitalTwinMap } from './components/DigitalTwinMap';
import { JurisdictionStatusCards } from './components/JurisdictionStatusCards';
import { PropagationTimeline } from './components/PropagationTimeline';
import { DecisionSupportPanel } from './components/DecisionSupportPanel';
import { ScenarioControls } from './components/ScenarioControls';
import { BeforeAfterMatrix } from './components/BeforeAfterMatrix';
import { LocationSearch } from './components/LocationSearch';
import {
  Play,
  Pause,
  RotateCcw,
  FastForward,
  Cpu,
  Layers,
  Sliders,
  TrendingUp,
  BarChart3,
  Activity,
  Zap
} from 'lucide-react';

export const App: React.FC = () => {
  // 1. Simulation Timeline State (0 = 9:00 AM, 180 = 12:00 PM)
  const [simTimeMinutes, setSimTimeMinutes] = useState<number>(35); // Start at 09:35 AM (Morning surge)
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playSpeed, setPlaySpeed] = useState<number>(1); // 1x, 2x, 5x
  const [resetKey, setResetKey] = useState<number>(0);

  // 2. Scenario & Adaptive Optimization Profile State
  const [scenarioParams, setScenarioParams] = useState<ScenarioParams>({
    demandMultiplier: 1.0,
    weather: 'clear',
    signalOptimizationMode: 'standard',
    ambulanceActive: false,
    ambulanceTargetJunctionId: 'J8', // Default target: Shankar Nagar Hospital node
    ambulancePathRoadIds: [],
    closedRoadIds: [],
    capacityModifiers: {},
    signalOverrides: {},
    activeDiversions: {}
  });

  const [isOptimized, setIsOptimized] = useState<boolean>(false);
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'decision' | 'jurisdictions' | 'predictions' | 'scenarios'>('decision');
  const [showProofMatrix, setShowProofMatrix] = useState<boolean>(false);

  // 3. Compute Current Live Simulation State
  const currentSimResult = useMemo(() => {
    return runSimulationStep(simTimeMinutes, scenarioParams, isOptimized);
  }, [simTimeMinutes, scenarioParams, isOptimized]);

  // 4. Dynamic Ambulance Route Calculation
  const currentTargetJunction = scenarioParams.ambulanceTargetJunctionId || 'J8';
  const ambulanceRoute = useMemo(() => {
    return findAmbulancePriorityRoute(currentTargetJunction, currentSimResult?.roads || []);
  }, [currentTargetJunction, currentSimResult?.roads]);

  useEffect(() => {
    if (scenarioParams.ambulanceActive) {
      if (scenarioParams.ambulancePathRoadIds.join(',') !== ambulanceRoute.pathRoadIds.join(',')) {
        setScenarioParams(prev => ({
          ...prev,
          ambulancePathRoadIds: ambulanceRoute.pathRoadIds
        }));
      }
    } else {
      if (scenarioParams.ambulancePathRoadIds.length > 0) {
        setScenarioParams(prev => ({
          ...prev,
          ambulancePathRoadIds: []
        }));
      }
    }
  }, [scenarioParams.ambulanceActive, ambulanceRoute.pathRoadIds, scenarioParams.ambulancePathRoadIds]);

  // 5. Compute Baseline Simulation (for comparison)
  const baselineSimResult = useMemo(() => {
    return runSimulationStep(simTimeMinutes, { ...scenarioParams, ambulanceActive: false, weather: 'clear', signalOptimizationMode: 'standard' }, false);
  }, [simTimeMinutes, scenarioParams]);

  // 6. Compute Optimized Simulation (for comparison)
  const optimizedSimResult = useMemo(() => {
    return runSimulationStep(simTimeMinutes, { ...scenarioParams, signalOptimizationMode: 'heavy_traffic' }, true);
  }, [simTimeMinutes, scenarioParams]);

  // 7. Generate Recommendations & Comparison
  const optimizationResult: OptimizationResult = useMemo(() => {
    return generateOptimizationRecommendations(baselineSimResult);
  }, [baselineSimResult]);

  const beforeAfterComparison: BeforeAfterComparison = useMemo(() => {
    return computeBeforeAfterComparison(baselineSimResult, optimizedSimResult);
  }, [baselineSimResult, optimizedSimResult]);

  // 8. Smooth Simulation Ticker (60-100ms high-frequency advancement)
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setSimTimeMinutes(prev => {
        if (prev >= 180) {
          setIsPlaying(false);
          return 180;
        }
        return Math.min(180, Number((prev + 0.25 * playSpeed).toFixed(2)));
      });
    }, 150);

    return () => clearInterval(interval);
  }, [isPlaying, playSpeed]);

  const handleTogglePlay = () => {
    if (!isPlaying && simTimeMinutes >= 180) {
      setSimTimeMinutes(0);
      setIsPlaying(true);
      setResetKey(k => k + 1);
    } else {
      setIsPlaying(!isPlaying);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setSimTimeMinutes(0); // 09:00 AM
    setIsOptimized(false);
    setResetKey(k => k + 1);
  };

  const handleStepForward = () => {
    setSimTimeMinutes(prev => Math.min(180, Number((prev + 10).toFixed(2))));
  };

  const handleToggleOptimization = () => {
    const nextState = !isOptimized;
    setIsOptimized(nextState);
    if (nextState) {
      setShowProofMatrix(true);
    }
  };

  const handleUpdateParams = (newParams: Partial<ScenarioParams>) => {
    setScenarioParams(prev => ({ ...prev, ...newParams }));
  };

  const handleResetScenario = () => {
    setScenarioParams({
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
    });
  };

  const handleToggleAmbulance = () => {
    const nextAmbulance = !scenarioParams.ambulanceActive;
    setScenarioParams(prev => ({
      ...prev,
      ambulanceActive: nextAmbulance,
      signalOptimizationMode: nextAmbulance ? 'ambulance_priority' : (prev.weather === 'heavy_rain' ? 'heavy_rain' : 'standard')
    }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', backgroundColor: 'var(--bg-primary)' }}>
      {/* 1. Header Bar */}
      <header className="control-header">
        <div className="brand-badge">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={22} color="#38bdf8" />
            <span className="brand-title">FINDAURA</span>
          </div>
          <span className="brand-tag">DYNAMIC TRAFFIC DIGITAL TWIN &bull; NAGPUR SMART CITY</span>
        </div>

        {/* Location Search & Autocomplete (Section 9A) */}
        <LocationSearch
          selectedLocationId={selectedLocationId}
          onSelectLocation={setSelectedLocationId}
        />

        {/* Action Controls in Header: Segmented Normal / Smart Mode Toggle & Proof */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Prominent NORMAL SIGNAL vs SMART SIGNAL Segmented Toggle */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            background: '#f1f5f9',
            border: '1px solid var(--border-strong)',
            borderRadius: 8,
            padding: 3,
            gap: 4
          }}>
            <button
              onClick={() => {
                setIsOptimized(false);
                setIsPlaying(true);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                borderRadius: 6,
                border: 'none',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                letterSpacing: '0.3px',
                background: !isOptimized ? '#ffffff' : 'transparent',
                color: !isOptimized ? '#0f172a' : '#64748b',
                boxShadow: !isOptimized ? '0 1px 4px rgba(0, 0, 0, 0.1)' : 'none',
                transition: 'all 0.2s ease'
              }}
              title="Conventional uncoordinated traffic signal mode"
            >
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: !isOptimized ? '#059669' : '#94a3b8' }} />
              <span>NORMAL SIGNAL</span>
            </button>

            <button
              onClick={() => {
                setIsOptimized(true);
                setIsPlaying(true);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                borderRadius: 6,
                border: 'none',
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 800,
                fontFamily: 'Plus Jakarta Sans, sans-serif',
                letterSpacing: '0.3px',
                background: isOptimized ? '#0284c7' : 'transparent',
                color: isOptimized ? '#ffffff' : '#64748b',
                boxShadow: isOptimized ? '0 1px 4px rgba(2, 132, 199, 0.3)' : 'none',
                transition: 'all 0.2s ease'
              }}
              title="FindAura intelligent adaptive coordination & moving green corridor"
            >
              <Zap size={14} color={isOptimized ? '#ffffff' : '#64748b'} />
              <span>⚡ SMART SIGNAL</span>
            </button>
          </div>

          <button
            onClick={() => setShowProofMatrix(true)}
            className="playback-btn"
            style={{
              borderColor: '#059669',
              color: '#059669',
              fontWeight: 700,
              padding: '6px 12px',
              borderRadius: 6
            }}
            title="Open side-by-side Normal vs Smart A/B comparison matrix"
          >
            <BarChart3 size={14} />
            <span>NORMAL vs SMART PROOF</span>
          </button>
        </div>
      </header>

      {/* 2. Telemetry Header */}
      <KPIHeader
        kpis={currentSimResult.kpis}
        isOptimized={isOptimized}
        weather={scenarioParams.weather}
        signalMode={scenarioParams.signalOptimizationMode}
        ambulanceActive={scenarioParams.ambulanceActive}
        onToggleAmbulance={handleToggleAmbulance}
      />

      {/* 3. Main Dashboard Workspace */}
      <main className="dashboard-grid">
        {/* Left Column: Digital Twin Canvas + Timeline Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <DigitalTwinMap
            roads={currentSimResult.roads}
            junctions={currentSimResult.junctions}
            vehicles={currentSimResult.vehicles}
            selectedLocationId={selectedLocationId}
            onSelectLocation={setSelectedLocationId}
            isOptimized={isOptimized}
            weather={scenarioParams.weather}
            signalMode={scenarioParams.signalOptimizationMode}
            demandMultiplier={scenarioParams.demandMultiplier}
            ambulanceActive={scenarioParams.ambulanceActive}
            ambulancePathRoadIds={scenarioParams.ambulancePathRoadIds}
            ambulanceWaypoints={ambulanceRoute.clearedJunctionIds}
            ambulanceTargetJunctionId={scenarioParams.ambulanceTargetJunctionId}
            ambulanceEtaMinutes={currentSimResult.kpis.ambulanceEtaMinutes}
            preemptedSignalsCount={currentSimResult.kpis.preemptedSignalsCount}
            closedRoadIds={scenarioParams.closedRoadIds}
            onToggleRoadClosure={(roadId) => {
              const isClosed = scenarioParams.closedRoadIds.includes(roadId);
              const updated = isClosed
                ? scenarioParams.closedRoadIds.filter(id => id !== roadId)
                : [...scenarioParams.closedRoadIds, roadId];
              handleUpdateParams({ closedRoadIds: updated });
            }}
            isPlaying={isPlaying}
            playSpeed={playSpeed}
            simTimeMinutes={simTimeMinutes}
            resetKey={resetKey}
          />

          {/* Timeline & Playback Controller */}
          <div className="timeline-bar panel-card" style={{ padding: '12px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                onClick={handleTogglePlay}
                className={`playback-btn ${isPlaying ? 'primary' : ''}`}
                style={{ padding: '8px 14px' }}
                title={isPlaying ? 'Pause Simulation' : 'Start Simulation'}
              >
                {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                <span>{isPlaying ? 'PAUSE' : 'START'}</span>
              </button>

              <button
                onClick={handleReset}
                className="playback-btn"
                style={{ padding: '8px 12px' }}
                title="Reset to 09:00 AM"
              >
                <RotateCcw size={14} />
                <span>RESET</span>
              </button>

              <button
                onClick={handleStepForward}
                className="playback-btn"
                style={{ padding: '8px 12px' }}
                title="Step +10 mins"
              >
                <FastForward size={14} />
                <span>+10m</span>
              </button>
            </div>

            {/* Time Slider & Timestamp */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}>
              <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>09:00</span>
              <input
                type="range"
                min="0"
                max="180"
                step="0.5"
                value={simTimeMinutes}
                onChange={e => setSimTimeMinutes(parseFloat(e.target.value))}
                className="time-slider"
              />
              <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>12:00</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="font-mono" style={{ fontSize: 14, fontWeight: 800, color: '#0284c7' }}>
                {formatSimTime(simTimeMinutes)}
              </span>

              {/* Speed Toggle */}
              <div style={{ display: 'flex', background: '#ffffff', border: '1px solid var(--border-strong)', borderRadius: 4, overflow: 'hidden' }}>
                {[1, 2, 5].map(s => (
                  <button
                    key={s}
                    onClick={() => setPlaySpeed(s)}
                    style={{
                      background: playSpeed === s ? '#0284c7' : 'transparent',
                      color: playSpeed === s ? '#ffffff' : 'var(--text-secondary)',
                      border: 'none',
                      padding: '4px 8px',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontFamily: 'monospace'
                    }}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Tabbed Control Room Panels */}
        <aside className="sidebar-panel">
          {/* Tab Navigation */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, background: '#ffffff', padding: 4, borderRadius: 6, border: '1px solid var(--border-strong)' }}>
            <button
              onClick={() => setActiveTab('decision')}
              style={{
                background: activeTab === 'decision' ? '#0284c7' : 'transparent',
                color: activeTab === 'decision' ? '#ffffff' : 'var(--text-secondary)',
                border: 'none',
                padding: '7px 4px',
                borderRadius: 4,
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                boxShadow: activeTab === 'decision' ? '0 1px 3px rgba(2, 132, 199, 0.3)' : 'none'
              }}
            >
              <Cpu size={12} />
              <span>Decision</span>
            </button>

            <button
              onClick={() => setActiveTab('jurisdictions')}
              style={{
                background: activeTab === 'jurisdictions' ? '#0284c7' : 'transparent',
                color: activeTab === 'jurisdictions' ? '#ffffff' : 'var(--text-secondary)',
                border: 'none',
                padding: '7px 4px',
                borderRadius: 4,
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                boxShadow: activeTab === 'jurisdictions' ? '0 1px 3px rgba(2, 132, 199, 0.3)' : 'none'
              }}
            >
              <Layers size={12} />
              <span>Zones</span>
            </button>

            <button
              onClick={() => setActiveTab('predictions')}
              style={{
                background: activeTab === 'predictions' ? '#0284c7' : 'transparent',
                color: activeTab === 'predictions' ? '#ffffff' : 'var(--text-secondary)',
                border: 'none',
                padding: '7px 4px',
                borderRadius: 4,
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                boxShadow: activeTab === 'predictions' ? '0 1px 3px rgba(2, 132, 199, 0.3)' : 'none'
              }}
            >
              <TrendingUp size={12} />
              <span>Predict</span>
            </button>

            <button
              onClick={() => setActiveTab('scenarios')}
              style={{
                background: activeTab === 'scenarios' ? '#0284c7' : 'transparent',
                color: activeTab === 'scenarios' ? '#ffffff' : 'var(--text-secondary)',
                border: 'none',
                padding: '7px 4px',
                borderRadius: 4,
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                boxShadow: activeTab === 'scenarios' ? '0 1px 3px rgba(2, 132, 199, 0.3)' : 'none'
              }}
            >
              <Sliders size={12} />
              <span>What-If</span>
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === 'decision' && (
            <DecisionSupportPanel
              optimizationResult={optimizationResult}
              isOptimized={isOptimized}
              onToggleOptimization={handleToggleOptimization}
            />
          )}

          {activeTab === 'jurisdictions' && (
            <JurisdictionStatusCards
              jurisdictions={currentSimResult.jurisdictions}
            />
          )}

          {activeTab === 'predictions' && (
            <PropagationTimeline
              predictions={currentSimResult.predictions}
            />
          )}

          {activeTab === 'scenarios' && (
            <ScenarioControls
              scenarioParams={scenarioParams}
              onUpdateParams={handleUpdateParams}
              onResetScenario={handleResetScenario}
            />
          )}
        </aside>
      </main>

      {/* 4. Before vs After Proof Matrix Modal */}
      <BeforeAfterMatrix
        comparison={beforeAfterComparison}
        isOpen={showProofMatrix}
        onClose={() => setShowProofMatrix(false)}
      />
    </div>
  );
};
export default App;
