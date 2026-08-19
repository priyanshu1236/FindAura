import React from 'react';
import { PropagationPrediction } from '../types/traffic';
import { TrendingUp, AlertCircle, ArrowRight } from 'lucide-react';

interface PropagationTimelineProps {
  predictions: PropagationPrediction[];
}

export const PropagationTimeline: React.FC<PropagationTimelineProps> = ({ predictions }) => {
  return (
    <div className="panel-card">
      <div className="section-header">
        <div className="section-title">
          <TrendingUp size={15} color="#ea580c" />
          <span>PREDICTIVE CONGESTION PROPAGATION</span>
        </div>
      </div>

      <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
          Linear gradient extrapolation based on current cross-jurisdiction net inflow rate:
        </div>

        {predictions.map((pred, index) => (
          <div
            key={index}
            style={{
              background: 'var(--bg-surface-raised)',
              border: '1px solid var(--border-subtle)',
              borderLeft: `3px solid ${index === 0 ? '#d97706' : index === 1 ? '#ea580c' : '#dc2626'}`,
              borderRadius: 4,
              padding: '8px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 4
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#0284c7' }} className="font-mono">
                +{index === 0 ? '10' : index === 1 ? '20' : '30'} MIN ({pred.futureTimeStr})
              </span>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#dc2626' }} className="font-mono">
                {Math.round(pred.predictedUtilization * 100)}% Load
              </span>
            </div>

            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <span>{pred.fromJurisdiction.split('(')[0]}</span>
              <ArrowRight size={11} color="var(--text-muted)" />
              <span>{pred.toJurisdiction.split('(')[0]}</span>
              <span style={{ color: 'var(--text-accent)', fontSize: 11 }}>({pred.affectedRoadId})</span>
            </div>

            <div style={{ fontSize: 11, color: '#334155', lineHeight: 1.3, display: 'flex', alignItems: 'flex-start', gap: 4 }}>
              <AlertCircle size={12} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{pred.riskMessage}</span>
            </div>

            <div className="telemetry-row" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
              <span>Est. Queue: {pred.predictedQueueMeters}m</span>
              <span>Est. Delay: +{pred.predictedDelayMin} min</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
