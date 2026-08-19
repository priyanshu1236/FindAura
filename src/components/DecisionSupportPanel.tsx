import React from 'react';
import { OptimizationResult } from '../types/traffic';
import { Cpu, AlertOctagon, Zap, ArrowRight, RefreshCw } from 'lucide-react';

interface DecisionSupportPanelProps {
  optimizationResult: OptimizationResult;
  isOptimized: boolean;
  onToggleOptimization: () => void;
}

export const DecisionSupportPanel: React.FC<DecisionSupportPanelProps> = ({
  optimizationResult,
  isOptimized,
  onToggleOptimization
}) => {
  const { rootCause, recommendations, expectedImpact } = optimizationResult;

  return (
    <div className="panel-card" style={{ borderColor: isOptimized ? 'rgba(5, 150, 105, 0.4)' : 'rgba(220, 38, 38, 0.3)' }}>
      <div className="section-header">
        <div className="section-title">
          <Cpu size={15} color={isOptimized ? '#059669' : '#0284c7'} />
          <span>CROSS-JURISDICTION DECISION SUPPORT</span>
        </div>
      </div>

      <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Diagnostic Alert Box */}
        <div className="alert-box">
          <div className="alert-title">
            <AlertOctagon size={14} color="#dc2626" />
            <span>CRITICAL BOTTLENECK DIAGNOSIS</span>
          </div>
          <div className="alert-desc">
            <strong>{rootCause.primaryOverloadedJurisdiction}</strong> is critically overloaded during peak commute.
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            <div>• Primary Corridor: <strong style={{ color: 'var(--text-primary)' }}>{rootCause.bottleneckRoadName}</strong></div>
            <div>• Bottleneck Node: <strong style={{ color: 'var(--text-primary)' }}>{rootCause.bottleneckJunctionName}</strong></div>
            <div>• Root Mechanism: Inflow from {rootCause.inflowSourceJurisdiction} exceeds local discharge rate by {rootCause.inflowRateVph} vph.</div>
          </div>
        </div>

        {/* Coordinated Recommendations */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            FINDAURA COORDINATED INTERVENTIONS
          </div>

          {recommendations.map((action, idx) => (
            <div
              key={action.id}
              style={{
                background: 'var(--bg-surface-raised)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 5,
                padding: '8px 10px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8
              }}
            >
              <span style={{
                background: 'rgba(2, 132, 199, 0.1)',
                color: '#0284c7',
                borderRadius: '50%',
                width: 18,
                height: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 10,
                fontWeight: 800,
                flexShrink: 0
              }}>
                {idx + 1}
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{action.title}</span>
                  <span style={{ fontSize: 10, background: 'rgba(5, 150, 105, 0.12)', color: '#047857', border: '1px solid rgba(5, 150, 105, 0.25)', padding: '1px 5px', borderRadius: 3, fontFamily: 'monospace', fontWeight: 700 }}>
                    {action.actionValue}
                  </span>
                </div>
                <span style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.3 }}>{action.description}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Expected Impact */}
        <div style={{
          background: 'var(--bg-surface-raised)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 6,
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6
        }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#0284c7', textTransform: 'uppercase' }}>
            {isOptimized ? 'VERIFIED SIMULATED IMPACT' : 'EXPECTED BALANCING IMPACT'}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div className="telemetry-row">
              <span>Avg Delay:</span>
              <span style={{ color: '#059669', fontWeight: 800 }}>&darr; {expectedImpact.delayReductionPercent}%</span>
            </div>
            <div className="telemetry-row">
              <span>Max Queue:</span>
              <span style={{ color: '#059669', fontWeight: 800 }}>&darr; {expectedImpact.maxQueueReductionPercent}%</span>
            </div>
            <div className="telemetry-row">
              <span>Imbalance:</span>
              <span style={{ color: '#059669', fontWeight: 800 }}>&darr; {expectedImpact.imbalanceReductionPercent}%</span>
            </div>
            <div className="telemetry-row">
              <span>Zone B Load:</span>
              <span style={{ color: '#059669', fontWeight: 800 }}>&darr; {expectedImpact.overloadedZoneLoadReductionPercent}%</span>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={onToggleOptimization}
          className={`playback-btn ${isOptimized ? '' : 'primary'}`}
          style={{
            width: '100%',
            justifyContent: 'center',
            padding: '10px 16px',
            fontSize: 12,
            textTransform: 'uppercase',
            letterSpacing: '0.04em'
          }}
        >
          {isOptimized ? (
            <>
              <RefreshCw size={14} />
              <span>RESET TO UNCOORDINATED BASELINE</span>
            </>
          ) : (
            <>
              <Zap size={14} />
              <span>SIMULATE COORDINATED OPTIMIZATION</span>
              <ArrowRight size={14} />
            </>
          )}
        </button>
      </div>
    </div>
  );
};
