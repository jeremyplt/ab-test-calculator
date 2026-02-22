'use client';

import { useState, useMemo } from 'react';

// Normal distribution approximation
function normalCDF(z: number): number {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429;
  const p = 0.3275911;
  const sign = z < 0 ? -1 : 1;
  z = Math.abs(z) / Math.sqrt(2);
  const t = 1 / (1 + p * z);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-z * z);
  return 0.5 * (1 + sign * y);
}

function normalQuantile(p: number): number {
  // Rational approximation
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  if (p < 0.5) return -normalQuantile(1 - p);
  const t = Math.sqrt(-2 * Math.log(1 - p));
  const c0 = 2.515517, c1 = 0.802853, c2 = 0.010328;
  const d1 = 1.432788, d2 = 0.189269, d3 = 0.001308;
  return t - (c0 + c1 * t + c2 * t * t) / (1 + d1 * t + d2 * t * t + d3 * t * t * t);
}

function calculateSampleSize(baseline: number, mde: number, alpha: number, power: number): number {
  const p1 = baseline / 100;
  const p2 = (baseline + mde) / 100;
  const zAlpha = normalQuantile(1 - alpha / 2);
  const zBeta = normalQuantile(power);
  const pBar = (p1 + p2) / 2;
  const n = Math.ceil(
    (Math.pow(zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) + zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)), 2)) /
    Math.pow(p2 - p1, 2)
  );
  return n;
}

function calculateSignificance(controlConv: number, controlN: number, variantConv: number, variantN: number): { zScore: number; pValue: number; significant: boolean; lift: number } {
  const p1 = controlConv / 100;
  const p2 = variantConv / 100;
  const pPool = (p1 * controlN + p2 * variantN) / (controlN + variantN);
  const se = Math.sqrt(pPool * (1 - pPool) * (1 / controlN + 1 / variantN));
  const zScore = se > 0 ? (p2 - p1) / se : 0;
  const pValue = 2 * (1 - normalCDF(Math.abs(zScore)));
  const lift = p1 > 0 ? ((p2 - p1) / p1) * 100 : 0;
  return { zScore, pValue, significant: pValue < 0.05, lift };
}

function Input({ label, value, onChange, suffix, prefix }: { label: string; value: number; onChange: (v: number) => void; suffix?: string; prefix?: string }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={{ fontSize: 12, color: '#888', display: 'block', marginBottom: 4 }}>{label}</label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        {prefix && <span style={{ color: '#666', fontSize: 13 }}>{prefix}</span>}
        <input type="number" value={value} onChange={e => onChange(parseFloat(e.target.value) || 0)}
          style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #333', background: '#111', color: '#f1f1f1', fontSize: 13, boxSizing: 'border-box' }} />
        {suffix && <span style={{ color: '#666', fontSize: 13 }}>{suffix}</span>}
      </div>
    </div>
  );
}

export default function Home() {
  const [tab, setTab] = useState<'plan' | 'analyze'>('plan');
  
  // Planning
  const [baseline, setBaseline] = useState(3);
  const [mde, setMde] = useState(0.5);
  const [alpha, setAlpha] = useState(0.05);
  const [power, setPower] = useState(0.8);
  const [dailyTraffic, setDailyTraffic] = useState(1000);

  // Analysis
  const [controlConv, setControlConv] = useState(3.0);
  const [controlN, setControlN] = useState(5000);
  const [variantConv, setVariantConv] = useState(3.8);
  const [variantN, setVariantN] = useState(5000);

  const sampleSize = useMemo(() => calculateSampleSize(baseline, mde, alpha, power), [baseline, mde, alpha, power]);
  const daysNeeded = useMemo(() => Math.ceil((sampleSize * 2) / dailyTraffic), [sampleSize, dailyTraffic]);
  const result = useMemo(() => calculateSignificance(controlConv, controlN, variantConv, variantN), [controlConv, controlN, variantConv, variantN]);

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '40px 20px' }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 8 }}>🧪 A/B Test Calculator</h1>
      <p style={{ color: '#888', marginBottom: 24 }}>Plan sample sizes and analyze statistical significance</p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {(['plan', 'analyze'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '8px 20px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, background: tab === t ? '#3b82f6' : '#1a1a2e', color: '#fff' }}>
            {t === 'plan' ? '📐 Plan Test' : '📊 Analyze Results'}
          </button>
        ))}
      </div>

      {tab === 'plan' ? (
        <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 32 }}>
          <div>
            <h3 style={{ fontSize: 14, marginTop: 0, color: '#888' }}>Parameters</h3>
            <Input label="Baseline Conversion Rate" value={baseline} onChange={setBaseline} suffix="%" />
            <Input label="Min Detectable Effect (absolute)" value={mde} onChange={setMde} suffix="pp" />
            <Input label="Significance Level (α)" value={alpha} onChange={setAlpha} />
            <Input label="Statistical Power" value={power} onChange={setPower} />
            <Input label="Daily Traffic (both groups)" value={dailyTraffic} onChange={setDailyTraffic} />
          </div>
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 24 }}>
              <div style={{ background: '#111', borderRadius: 12, padding: 20, border: '1px solid #222', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>Sample Size Per Group</div>
                <div style={{ fontSize: 32, fontWeight: 700, color: '#3b82f6' }}>{sampleSize.toLocaleString()}</div>
              </div>
              <div style={{ background: '#111', borderRadius: 12, padding: 20, border: '1px solid #222', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>Days to Run</div>
                <div style={{ fontSize: 32, fontWeight: 700, color: daysNeeded > 30 ? '#f59e0b' : '#22c55e' }}>{daysNeeded}</div>
                <div style={{ fontSize: 11, color: '#666', marginTop: 4 }}>{(sampleSize * 2).toLocaleString()} total users needed</div>
              </div>
            </div>
            <div style={{ background: '#111', borderRadius: 12, padding: 20, border: '1px solid #222' }}>
              <h4 style={{ fontSize: 13, color: '#888', marginTop: 0 }}>What this means</h4>
              <p style={{ fontSize: 13, color: '#aaa', lineHeight: 1.7 }}>
                To detect a change from <strong>{baseline}%</strong> to <strong>{(baseline + mde).toFixed(1)}%</strong> conversion rate
                ({((mde / baseline) * 100).toFixed(0)}% relative lift), you need <strong>{sampleSize.toLocaleString()}</strong> users per group.
                At <strong>{dailyTraffic.toLocaleString()}</strong> daily visitors, this test will take <strong>{daysNeeded} days</strong> ({(daysNeeded / 7).toFixed(1)} weeks).
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 32 }}>
          <div>
            <h3 style={{ fontSize: 14, marginTop: 0, color: '#888' }}>Control</h3>
            <Input label="Conversion Rate" value={controlConv} onChange={setControlConv} suffix="%" />
            <Input label="Sample Size" value={controlN} onChange={setControlN} />
            <h3 style={{ fontSize: 14, color: '#888' }}>Variant</h3>
            <Input label="Conversion Rate" value={variantConv} onChange={setVariantConv} suffix="%" />
            <Input label="Sample Size" value={variantN} onChange={setVariantN} />
          </div>
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 24 }}>
              <div style={{ background: '#111', borderRadius: 12, padding: 20, border: `1px solid ${result.significant ? '#22c55e40' : '#f59e0b40'}`, textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>Result</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: result.significant ? '#22c55e' : '#f59e0b' }}>
                  {result.significant ? '✅ Significant' : '⏳ Not Significant'}
                </div>
              </div>
              <div style={{ background: '#111', borderRadius: 12, padding: 20, border: '1px solid #222', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>Lift</div>
                <div style={{ fontSize: 32, fontWeight: 700, color: result.lift > 0 ? '#22c55e' : '#ef4444' }}>
                  {result.lift > 0 ? '+' : ''}{result.lift.toFixed(1)}%
                </div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div style={{ background: '#111', borderRadius: 12, padding: 16, border: '1px solid #222', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>p-value</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: result.pValue < 0.05 ? '#22c55e' : '#f59e0b' }}>
                  {result.pValue < 0.001 ? '<0.001' : result.pValue.toFixed(4)}
                </div>
              </div>
              <div style={{ background: '#111', borderRadius: 12, padding: 16, border: '1px solid #222', textAlign: 'center' }}>
                <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>Z-Score</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{result.zScore.toFixed(3)}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
