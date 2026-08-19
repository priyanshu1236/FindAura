import React from 'react';
import { ScenarioParams, SignalOptimizationMode, WeatherMode, JunctionNode } from '../types/traffic';
import { Sliders, RotateCcw, CloudRain, Sun, Siren, Flame, Gauge } from 'lucide-react';
import { JUNCTION_NODES } from '../data/networkData';

interface ScenarioControlsProps {
  scenarioParams: ScenarioParams;
  onUpdateParams: (newParams: Partial<ScenarioParams>) => void;
  onResetScenario: () => void;
}

export const ScenarioControls: React.FC<ScenarioControlsProps> = ({
  scenarioParams,
  onUpdateParams,
  onResetScenario
}) => {
  const demandOptions = [0.8, 1.0, 1.2, 1.5];

  const handleToggleRoadClosure = (roadId: string) => {
    const isClosed = scenarioParams.closedRoadIds.includes(roadId);
    const updated = isClosed
      ? scenarioParams.closedRoadIds.filter(id => id !== roadId)
      : [...scenarioParams.closedRoadIds, roadId];
    onUpdateParams({ closedRoadIds: updated });
  };

  const handleSignalOverride = (junctionId: string, ratio: number) => {
    onUpdateParams({
      signalOverrides: {
        ...scenarioParams.signalOverrides,
        [junctionId]: ratio
      }
    });
  };

  const handleWeatherChange = (weather: WeatherMode) => {
    onUpdateParams({
      weather,
      signalOptimizationMode: weather === 'heavy_rain' ? 'heavy_rain' : scenarioParams.signalOptimizationMode === 'heavy_rain' ? 'standard' : scenarioParams.signalOptimizationMode
    });
  };

  const handleSignalModeChange = (mode: SignalOptimizationMode) => {
    onUpdateParams({ signalOptimizationMode: mode });
  };

  return (
    <div className="panel-card">
      <div className="section-header">
        <div className="section-title">
          <Sliders size={15} color="#0284c7" />
          <span>WHAT-IF & SCENARIO CONTROLS</span>
        </div>
        <button
          onClick={onResetScenario}
          className="playback-btn"
          style={{ fontSize: 11, padding: '3px 8px' }}
          title="Reset Parameters to 100% Baseline"
        >
          <RotateCcw size={12} />
          <span>Reset</span>
        </button>
      </div>

      <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        
        {/* 1. Single Unified Weather & Friction Selector */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase' }}>
            Weather & Road Surface Friction:
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              onClick={() => handleWeatherChange('clear')}
              className={`playback-btn ${scenarioParams.weather === 'clear' ? 'primary' : ''}`}
              style={{ justifyContent: 'center', padding: '7px 0', fontSize: 11 }}
            >
              <Sun size={13} color="#d97706" />
              <span>☀️ Clear Sky (Nominal)</span>
            </button>
            <button
              onClick={() => handleWeatherChange('heavy_rain')}
              className={`playback-btn ${scenarioParams.weather === 'heavy_rain' ? 'primary' : ''}`}
              style={{ justifyContent: 'center', padding: '7px 0', fontSize: 11 }}
            >
              <CloudRain size={13} color="#0284c7" />
              <span>🌧️ Heavy Monsoon (-25% Cap)</span>
            </button>
          </div>
        </div>

        {/* 2. City Traffic Demand Multiplier */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase' }}>
            City Traffic Demand Surge: <strong style={{ color: '#0284c7' }}>{Math.round(scenarioParams.demandMultiplier * 100)}%</strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {demandOptions.map(val => (
              <button
                key={val}
                onClick={() => onUpdateParams({ demandMultiplier: val })}
                className={`playback-btn ${scenarioParams.demandMultiplier === val ? 'primary' : ''}`}
                style={{ justifyContent: 'center', padding: '6px 0', fontSize: 11 }}
              >
                {Math.round(val * 100)}%
              </button>
            ))}
          </div>
        </div>

        {/* 3. Signal Optimization Profiles */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase' }}>
            Adaptive Coordination Strategy:
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              onClick={() => handleSignalModeChange('standard')}
              className={`playback-btn ${scenarioParams.signalOptimizationMode === 'standard' ? 'primary' : ''}`}
              style={{ justifyContent: 'center', padding: '6px 4px', fontSize: 11 }}
            >
              <Gauge size={12} />
              <span>Standard Actuated</span>
            </button>

            <button
              onClick={() => handleSignalModeChange('heavy_traffic')}
              className={`playback-btn ${scenarioParams.signalOptimizationMode === 'heavy_traffic' ? 'primary' : ''}`}
              style={{ justifyContent: 'center', padding: '6px 4px', fontSize: 11 }}
            >
              <Flame size={12} color="#ea580c" />
              <span>Heavy Peak Surge</span>
            </button>
          </div>
        </div>

        {/* 4. Emergency Ambulance Priority Toggle & Destination */}
        <div style={{
          background: scenarioParams.ambulanceActive ? '#fee2e2' : 'var(--bg-surface-raised)',
          border: `1px solid ${scenarioParams.ambulanceActive ? '#f87171' : 'var(--border-strong)'}`,
          borderRadius: 6,
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: scenarioParams.ambulanceActive ? '#991b1b' : 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Siren size={13} color={scenarioParams.ambulanceActive ? '#dc2626' : '#64748b'} />
              <span>108 EMERGENCY AMBULANCE PREEMPTION</span>
            </span>
            <button
              onClick={() => onUpdateParams({
                ambulanceActive: !scenarioParams.ambulanceActive,
                signalOptimizationMode: !scenarioParams.ambulanceActive ? 'ambulance_priority' : 'standard'
              })}
              style={{
                background: scenarioParams.ambulanceActive ? '#dc2626' : '#ffffff',
                border: `1px solid ${scenarioParams.ambulanceActive ? '#dc2626' : 'var(--border-strong)'}`,
                color: scenarioParams.ambulanceActive ? '#ffffff' : '#0f172a',
                padding: '3px 8px',
                borderRadius: 4,
                fontSize: 10,
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {scenarioParams.ambulanceActive ? 'ACTIVE (ON)' : 'ENABLE'}
            </button>
          </div>

          {scenarioParams.ambulanceActive && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#991b1b', marginBottom: 4 }}>
                Target Destination Medical Node:
              </div>
              <select
                value={scenarioParams.ambulanceTargetJunctionId || 'J8'}
                onChange={e => onUpdateParams({ ambulanceTargetJunctionId: e.target.value })}
                style={{
                  width: '100%',
                  background: '#ffffff',
                  border: '1px solid #fca5a5',
                  color: '#991b1b',
                  padding: '5px 8px',
                  borderRadius: 4,
                  fontSize: 11,
                  fontFamily: 'inherit',
                  fontWeight: 700
                }}
              >
                {JUNCTION_NODES.map((j: JunctionNode) => (
                  <option key={j.id} value={j.id}>
                    {j.id} — {j.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* 5. Simulated Road Closures */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase' }}>
            Simulate Road Closures / Maintenance:
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              { id: 'R17', name: 'Corridor R17 (Shankar Nagar - Ramdaspeth)' },
              { id: 'RB_A_B_1', name: 'Central Link (Sitabuldi -> Ramdaspeth)' },
              { id: 'R_Bypass_C', name: 'Corridor C (Ring Road South Bypass)' }
            ].map(item => {
              const isClosed = scenarioParams.closedRoadIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => handleToggleRoadClosure(item.id)}
                  style={{
                    background: isClosed ? '#fee2e2' : 'var(--bg-surface-raised)',
                    border: `1px solid ${isClosed ? '#dc2626' : 'var(--border-strong)'}`,
                    color: isClosed ? '#b91c1c' : 'var(--text-primary)',
                    borderRadius: 4,
                    padding: '6px 10px',
                    fontSize: 11,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
                  }}
                >
                  <span>{item.name}</span>
                  <span style={{ fontWeight: 800 }}>{isClosed ? '🔴 CLOSED' : '🟢 OPEN'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 6. Signal Green Split Override */}
        <div>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', marginBottom: 6, textTransform: 'uppercase' }}>
            Junction J8 (Shankar Nagar) Green Split: <strong style={{ color: '#0284c7' }}>{Math.round((scenarioParams.signalOverrides['J8'] ?? 0.40) * 100)}% NS</strong>
          </div>
          <input
            type="range"
            min="0.25"
            max="0.80"
            step="0.05"
            value={scenarioParams.signalOverrides['J8'] ?? 0.40}
            onChange={e => handleSignalOverride('J8', parseFloat(e.target.value))}
            className="time-slider"
            style={{ width: '100%' }}
          />
          <div className="telemetry-row" style={{ fontSize: 10, marginTop: 2 }}>
            <span>25% (Constrained)</span>
            <span>40% (Baseline)</span>
            <span>80% (Priority Preempt)</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ScenarioControls;
