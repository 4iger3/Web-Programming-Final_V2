import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, Maximize2, Minimize2 } from 'lucide-react';
import type { HourlyTelemetryPoint, UnitSystem } from '../types/yacht';
import { formatWind } from '../utils/units';

interface HourlyMarineChartProps {
  hourly: HourlyTelemetryPoint[];
  units: UnitSystem;
  timezone?: string;
  windOnly?: boolean;
  onShowConditions?: () => void;
  backButtonRef?: React.RefObject<HTMLButtonElement | null>;
}

function formatForecastTime(value: string): string {
  const [datePart, timePart] = value.split('T');
  const [year, month, day] = (datePart ?? '').split('-').map(Number);
  const [hour, minute] = (timePart ?? '').split(':').map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite)) return value;
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    timeZone: 'UTC',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export const HourlyMarineChart: React.FC<HourlyMarineChartProps> = ({
  hourly,
  units,
  timezone,
  windOnly = false,
  onShowConditions,
  backButtonRef,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const expandButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!isExpanded) return;

    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (dialog?.open && typeof dialog.close === 'function') {
        dialog.close();
      }
      expandButtonRef.current?.focus();
    };
  }, [isExpanded]);

  const points = hourly.slice(0, 72);
  if (points.length < 2) {
    return null;
  }

  const width = isExpanded ? 1200 : 840;
  const height = isExpanded ? 520 : 220;
  const padX = isExpanded ? 70 : 46;
  const padRight = isExpanded ? 76 : 52;
  const padY = isExpanded ? 40 : 22;
  const plotHeight = height - padY * 2;
  const plotWidth = width - padX - padRight;
  const waves = points.map((point) => point.waveHeightM);
  const winds = points.map((point) => point.windSpeedKmh);
  const windValues = winds.filter((value): value is number => value !== null);
  if (windOnly && windValues.length < 2) return null;
  const clipId = useId();
  const waveMax = Math.max(1, ...waves.filter((value): value is number => value !== null));
  const windSpeeds = windOnly ? windValues.map((value) => value / 3.6) : windValues;
  const windMax = windOnly
    ? 20
    : Math.max(36, ...windSpeeds);
  const x = (index: number) => padX + (index / (points.length - 1)) * plotWidth;
  const y = (value: number, max: number) => height - padY - (value / max) * plotHeight;

  const wavePath = points
    .map((point, index) => {
      if (point.waveHeightM === null) return '';
      return `${index === 0 || points[index - 1].waveHeightM === null ? 'M' : 'L'} ${x(index).toFixed(1)} ${y(point.waveHeightM, waveMax).toFixed(1)}`;
    })
    .filter(Boolean)
    .join(' ');
  const windPath = points
    .map((point, index) => {
      if (point.windSpeedKmh === null) return '';
      const windSpeed = windOnly ? point.windSpeedKmh / 3.6 : point.windSpeedKmh;
      return `${index === 0 || points[index - 1].windSpeedKmh === null ? 'M' : 'L'} ${x(index).toFixed(1)} ${y(windSpeed, windMax).toFixed(1)}`;
    })
    .filter(Boolean)
    .join(' ');

  const waveValues = waves.filter((value): value is number => value !== null);
  const peakWave = waveValues.length ? Math.max(...waveValues) : null;
  const peakWind = windValues.length ? Math.max(...windValues) : null;
  const forecastStart = formatForecastTime(points[0].time);
  const forecastEnd = formatForecastTime(points[points.length - 1].time);
  const windTicks = windOnly
    ? Array.from({ length: 11 }, (_, index) => index * 2)
    : [windMax, windMax / 2, 0];

  const chart = (
    <section
      className={`telemetry-panel__chart${windOnly ? ' sailing-forecast--wind-only' : ''}${isExpanded ? ' sailing-forecast--expanded' : ''}`}
      aria-label={windOnly ? 'Wind forecast chart' : undefined}
      aria-labelledby={windOnly ? undefined : 'sailing-forecast-title'}
    >
      {!windOnly && (
        <div className="sailing-forecast__header">
          <div>
            <h4 id="sailing-forecast-title">72-Hour Sailing Conditions Forecast</h4>
            <p>
              {forecastStart} — {forecastEnd} · hourly wave height and wind
              {timezone ? ` · yacht local time (${timezone})` : ' · yacht local time'}
            </p>
          </div>
          <div className="sailing-forecast__legend" aria-label="Chart legend">
            <span><i className="sailing-forecast__swatch sailing-forecast__swatch--wave" /> Wave (m)</span>
            <span>
              <i className="sailing-forecast__swatch sailing-forecast__swatch--wind" />
              Wind ({units === 'nautical' ? 'kn' : 'm/s'})
            </span>
          </div>
        </div>
      )}

      {windOnly && (onShowConditions || !isExpanded) && (
        <div className="sailing-forecast__toolbar">
          {onShowConditions && (
            <button
              type="button"
              className="btn btn--outline sailing-forecast__back"
              ref={backButtonRef}
              onClick={onShowConditions}
            >
              <ChevronLeft size={14} />
              Current Forecast
            </button>
          )}
          {!isExpanded && (
            <button
              type="button"
              className="btn btn--outline sailing-forecast__expand"
              ref={expandButtonRef}
              onClick={() => setIsExpanded(true)}
              aria-label="Expand wind forecast chart"
            >
              <Maximize2 size={14} />
              Expand chart
            </button>
          )}
        </div>
      )}

      <div className="sailing-forecast__scroll">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio={isExpanded ? 'none' : 'xMidYMid meet'}
          role="img"
          aria-label={
            windOnly
              ? `Next ${points.length} hours of wind speed`
              : `Next ${points.length} hours of wave height and wind speed`
          }
        >
          <defs>
            <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
              <rect x={padX} y={padY} width={plotWidth} height={plotHeight} />
            </clipPath>
          </defs>
          {(windOnly ? windTicks : [0, 0.5, 1]).map((tick) => {
            const fraction = windOnly ? 1 - tick / windMax : tick;
            const gridY = padY + fraction * plotHeight;
            return (
              <g key={tick}>
                <line
                  x1={padX}
                  y1={gridY}
                  x2={width - padRight}
                  y2={gridY}
                  className="sailing-forecast__gridline"
                />
                {!windOnly && (
                  <text x={padX - 8} y={gridY + 4} textAnchor="end" className="sailing-forecast__axis-label">
                    {(waveMax * (1 - fraction)).toFixed(1)}
                  </text>
                )}
                <text x={width - padRight + 8} y={gridY + 4} className="sailing-forecast__axis-label">
                  {windOnly
                    ? `${tick} m/s`
                    : formatWind(windMax * (1 - fraction), units)}
                </text>
              </g>
            );
          })}

          <g clipPath={`url(#${clipId})`}>
            {!windOnly && (
              <path d={wavePath} className="sailing-forecast__line sailing-forecast__line--wave" />
            )}
            <path d={windPath} className="sailing-forecast__line sailing-forecast__line--wind" />

            {points.map((point, index) => (
              <g key={point.time}>
                {!windOnly && point.waveHeightM !== null && (
                  <circle
                    cx={x(index)}
                    cy={y(point.waveHeightM, waveMax)}
                    r="2.5"
                    className="sailing-forecast__point sailing-forecast__point--wave"
                  >
                    <title>{`${formatForecastTime(point.time)} · Wave ${point.waveHeightM.toFixed(2)} m`}</title>
                  </circle>
                )}
                {point.windSpeedKmh !== null && (
                  <circle
                    cx={x(index)}
                    cy={y(windOnly ? point.windSpeedKmh / 3.6 : point.windSpeedKmh, windMax)}
                    r="2.5"
                    className="sailing-forecast__point sailing-forecast__point--wind"
                  >
                    <title>
                      {`${formatForecastTime(point.time)} · Wind ${
                        windOnly
                          ? `${(point.windSpeedKmh / 3.6).toFixed(1)} m/s`
                          : formatWind(point.windSpeedKmh, units)
                      }`}
                    </title>
                  </circle>
                )}
              </g>
            ))}
          </g>

          {points.map((point, index) => (
            index % 12 === 0 && (
              <text
                key={point.time}
                x={x(index)}
                y={height - 2}
                textAnchor="middle"
                className="sailing-forecast__time-label"
              >
                {formatForecastTime(point.time)}
              </text>
            )
          ))}
        </svg>
      </div>

      {!windOnly && (
        <div className="sailing-forecast__peaks">
          <span>
            Peak waves: <strong>{peakWave === null ? '—' : `${peakWave.toFixed(2)} m`}</strong>
          </span>
          <span>
            Peak wind: <strong>{peakWind === null ? '—' : formatWind(peakWind, units)}</strong>
          </span>
        </div>
      )}
    </section>
  );

  if (!isExpanded) return chart;

  return (
    <>
      {createPortal(
        <dialog
          ref={dialogRef}
          className="sailing-forecast-dialog"
          aria-labelledby="sailing-forecast-dialog-title"
          onCancel={(event) => {
            event.preventDefault();
            setIsExpanded(false);
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsExpanded(false);
            }
          }}
        >
          <div className="sailing-forecast-dialog__content">
            <header className="sailing-forecast-dialog__header">
              <h2 id="sailing-forecast-dialog-title">Expanded 72-hour wind forecast</h2>
              <button
                type="button"
                className="btn btn--outline"
                ref={closeButtonRef}
                onClick={() => setIsExpanded(false)}
              >
                <Minimize2 size={14} />
                Close chart
              </button>
            </header>
            {chart}
          </div>
        </dialog>,
        document.body
      )}
    </>
  );
};
