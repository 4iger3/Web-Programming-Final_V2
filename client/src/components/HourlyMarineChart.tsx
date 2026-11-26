import React from 'react';
import type { HourlyTelemetryPoint, UnitSystem } from '../types/yacht';
import { formatWind } from '../utils/units';

interface HourlyMarineChartProps {
  hourly: HourlyTelemetryPoint[];
  units: UnitSystem;
}

export const HourlyMarineChart: React.FC<HourlyMarineChartProps> = ({ hourly, units }) => {
  const points = hourly.slice(0, 16);
  if (points.length < 2) {
    return null;
  }

  const width = 420;
  const height = 110;
  const padX = 12;
  const padY = 14;

  const waves = points.map((p) => p.waveHeightM ?? 0);
  const winds = points.map((p) => p.windSpeedKmh ?? 0);

  const maxWave = Math.max(1.5, ...waves);
  const maxWind = Math.max(35, ...winds);

  const xStep = (width - padX * 2) / (points.length - 1);

  const wavePath = points
    .map((pt, idx) => {
      const x = padX + idx * xStep;
      const y = height - padY - ((pt.waveHeightM ?? 0) / maxWave) * (height - padY * 2);
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const windPath = points
    .map((pt, idx) => {
      const x = padX + idx * xStep;
      const y = height - padY - ((pt.windSpeedKmh ?? 0) / maxWind) * (height - padY * 2);
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const peakWave = Math.max(...waves);
  const peakWind = Math.max(...winds);

  return (
    <div className="telemetry-panel__chart">
      <h4>16-Hour Marine Wave &amp; Wind Trend (Open-Meteo Hourly)</h4>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height="110"
        role="img"
        aria-label="16-hour wave height and wind speed trend"
      >
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#dbe5f1" />
        <path d={windPath} fill="none" stroke="#d4a359" strokeWidth="2" strokeDasharray="4 3" />
        <path d={wavePath} fill="none" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '0.72rem',
          color: '#64748b',
          marginTop: '4px',
        }}
      >
        <span>
          <strong style={{ color: '#0284c7' }}>— Wave</strong> peak {peakWave.toFixed(2)} m
        </span>
        <span>
          <strong style={{ color: '#b8873d' }}>-- Wind</strong> peak {formatWind(peakWind, units)}
        </span>
      </div>
    </div>
  );
};
