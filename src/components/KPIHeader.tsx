import React from 'react';
import { NetworkKPIs, WeatherMode, SignalOptimizationMode } from '../types/traffic';
import { Activity, Gauge, Clock, AlertTriangle, Car, CloudRain, Sun, Siren } from 'lucide-react';

interface KPIHeaderProps {
  kpis: NetworkKPIs;
  isOptimized: boolean;
  weather: WeatherMode;
  signalMode: SignalOptimizationMode;
  ambulanceActive: boolean;
  onToggleAmbulance: () => void;
}

export const KPIHeader: React.FC<KPIHeaderProps> = ({
  kpis,
  isOptimized,
  weather,
  signalMode,
  ambulanceActive,
  onToggleAmbulance
}) => {
  const getImbalanceColor = (score: number) => {
    if (score >= 35) return '#dc2626';
    if (score >= 25) return '#ea580c';
    if (score >= 15) return '#d97706';
    return '#059669';
  };

  return (
    <div className="kpi-grid">
      {/* 1. Simulation Time & Active Signal Mode */}
      <div className="kpi-card">
        <div className="kpi-label">
          <span>SIMULATION CLOCK</span>
          <Clock size={14} color="#0284c7" />
        </div>
        <div className="kpi-value" style={{ color: '#0284c7' }}>{kpis.simTime}</div>
        <div className="kpi-subtext">
          {isOptimized
            ? `⚡ Smart Adaptive (${signalMode === 'heavy_traffic' ? 'Peak Surge' : signalMode === 'ambulance_priority' ? 'Green Corridor' : 'Coordinated'})`
            : '● Normal Signal (Uncoordinated)'}
        </div>
      </div>

      {/* 2. Network Avg Speed */}
      <div className="kpi-card">
        <div className="kpi-label">
          <span>AVG NETWORK SPEED</span>
          <Gauge size={14} color="#059669" />
        </div>
        <div className="kpi-value">
          {kpis.networkAverageSpeedKmh} <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>km/h</span>
        </div>
        <div className="kpi-subtext">
          {weather === 'heavy_rain' ? 'Monsoon limit: ~22 km/h' : 'Target standard: ≥25.0 km/h'}
        </div>
      </div>

      {/* 3. Total Network Delay */}
      <div className="kpi-card">
        <div className="kpi-label">
          <span>AGGREGATE DELAY</span>
          <Activity size={14} color={kpis.networkTotalDelayMinutes > 5.0 ? '#dc2626' : '#d97706'} />
        </div>
        <div className="kpi-value" style={{ color: kpis.networkTotalDelayMinutes > 5.0 ? '#dc2626' : 'var(--text-primary)' }}>
          {kpis.networkTotalDelayMinutes} <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>min</span>
        </div>
        <div className="kpi-subtext">
          Excess travel delay vs free-flow
        </div>
      </div>

      {/* 4. Max Corridor Queue Length */}
      <div className="kpi-card">
        <div className="kpi-label">
          <span>MAX CORRIDOR QUEUE</span>
          <AlertTriangle size={14} color={kpis.networkMaxQueueKm > 1.2 ? '#dc2626' : '#059669'} />
        </div>
        <div className="kpi-value">
          {kpis.networkMaxQueueKm} <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>km</span>
        </div>
        <div className="kpi-subtext">
          Peak queue chokepoint: Corridor R17
        </div>
      </div>

      {/* 5. Jurisdiction Imbalance Score */}
      <div className="kpi-card" style={{ borderColor: getImbalanceColor(kpis.jurisdictionImbalanceScore) }}>
        <div className="kpi-label">
          <span style={{ color: getImbalanceColor(kpis.jurisdictionImbalanceScore) }}>IMBALANCE SCORE</span>
          <Activity size={14} color={getImbalanceColor(kpis.jurisdictionImbalanceScore)} />
        </div>
        <div className="kpi-value" style={{ color: getImbalanceColor(kpis.jurisdictionImbalanceScore) }}>
          {kpis.jurisdictionImbalanceScore}%
        </div>
        <div className="kpi-subtext">
          Status: <strong style={{ color: getImbalanceColor(kpis.jurisdictionImbalanceScore) }}>{kpis.imbalanceSeverity}</strong>
        </div>
      </div>

      {/* 6. Active Fleet & Telemetry Status (Simplified, no duplicate weather forms) */}
      <div className="kpi-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <div className="kpi-label">
            <span>ACTIVE FLEET & WEATHER</span>
            <Car size={14} color="#0284c7" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
            <div className="kpi-value" style={{ fontSize: 17, color: 'var(--text-primary)' }}>
              {kpis.displayedCarUnitsCount} <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>units</span>
            </div>
            <div style={{
              fontSize: 10,
              fontWeight: 800,
              padding: '2px 7px',
              borderRadius: 4,
              background: weather === 'heavy_rain' ? '#e0f2fe' : '#fef3c7',
              color: weather === 'heavy_rain' ? '#0369a1' : '#b45309',
              display: 'flex',
              alignItems: 'center',
              gap: 4
            }}>
              {weather === 'heavy_rain' ? <CloudRain size={11} /> : <Sun size={11} />}
              <span>{weather === 'heavy_rain' ? 'Heavy Rain' : 'Clear Sky'}</span>
            </div>
          </div>
        </div>

        {/* Quick Emergency Ambulance Trigger */}
        <button
          onClick={onToggleAmbulance}
          style={{
            marginTop: 4,
            background: ambulanceActive ? '#fee2e2' : '#ffffff',
            border: `1px solid ${ambulanceActive ? '#dc2626' : 'var(--border-strong)'}`,
            color: ambulanceActive ? '#b91c1c' : 'var(--text-primary)',
            padding: '4px 8px',
            borderRadius: 4,
            fontSize: 10,
            fontWeight: 800,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            transition: 'all 0.15s ease'
          }}
          title="Toggle 108 Emergency Ambulance Corridor"
        >
          <Siren size={12} color={ambulanceActive ? '#dc2626' : '#64748b'} />
          <span>{ambulanceActive ? '🚨 108 AMBULANCE ACTIVE' : '🚑 DISPATCH AMBULANCE 108'}</span>
        </button>
      </div>
    </div>
  );
};

export default KPIHeader;
