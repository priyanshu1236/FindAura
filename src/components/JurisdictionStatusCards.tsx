import React from 'react';
import { JurisdictionMetrics } from '../types/traffic';
import { JURISDICTIONS } from '../data/networkData';
import { ArrowDownRight, ArrowUpRight, Shield } from 'lucide-react';

interface JurisdictionStatusCardsProps {
  jurisdictions: JurisdictionMetrics[];
}

export const JurisdictionStatusCards: React.FC<JurisdictionStatusCardsProps> = ({ jurisdictions }) => {
  const getBadgeClass = (status: JurisdictionMetrics['status']) => {
    switch (status) {
      case 'OVERLOADED': return 'badge-overloaded';
      case 'HEAVY': return 'badge-heavy';
      case 'NORMAL': return 'badge-normal';
      case 'UNDERUTILIZED': default: return 'badge-underutilized';
    }
  };

  const getProgressColor = (util: number) => {
    if (util > 120) return 'var(--status-critical)';
    if (util >= 100) return 'var(--status-heavy)';
    if (util >= 75) return 'var(--status-moderate)';
    return 'var(--status-freeflow)';
  };

  return (
    <div className="panel-card">
      <div className="section-header">
        <div className="section-title">
          <Shield size={15} color="#38bdf8" />
          <span>JURISDICTION LOAD DISTRIBUTION</span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {jurisdictions.map(jur => {
          const config = JURISDICTIONS.find(j => j.id === jur.jurisdictionId);
          const jurColor = config?.color || '#3b82f6';

          return (
            <div key={jur.jurisdictionId} className="jurisdiction-item">
              <div className="jur-header-row">
                <div className="jur-name">
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: jurColor }} />
                  <span style={{ color: 'var(--text-primary)' }}>{jur.jurisdictionName.split('(')[0]}</span>
                </div>
                <span className={`jur-badge ${getBadgeClass(jur.status)}`}>
                  {jur.status} ({jur.utilizationPercent}%)
                </span>
              </div>

              {/* Utilization Progress Bar */}
              <div className="progress-bar-bg">
                <div
                  className="progress-bar-fill"
                  style={{
                    width: `${Math.min(100, (jur.utilizationPercent / 150) * 100)}%`,
                    backgroundColor: getProgressColor(jur.utilizationPercent)
                  }}
                />
              </div>

              {/* Demand vs Capacity & Telemetry */}
              <div className="telemetry-row">
                <span>Demand / Cap:</span>
                <span>{jur.totalDemandVph.toLocaleString()} / {jur.totalCapacityVph.toLocaleString()} vph</span>
              </div>

              <div className="telemetry-row">
                <span>Avg Speed / Delay:</span>
                <span>{jur.averageSpeedKmh} km/h | +{jur.averageDelayMinutes}m delay</span>
              </div>

              {/* Cross-border Inflow/Outflow */}
              <div className="telemetry-row" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                  <ArrowDownRight size={12} color="#f87171" /> In: {jur.inflowVph} vph
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                  <ArrowUpRight size={12} color="#34d399" /> Out: {jur.outflowVph} vph
                </span>
                <span>Net: {jur.netInflowDeltaVph > 0 ? `+${jur.netInflowDeltaVph}` : jur.netInflowDeltaVph} vph</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
