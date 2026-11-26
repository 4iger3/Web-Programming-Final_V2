import React from 'react';
import {
  Anchor,
  Compass,
  Heart,
  Thermometer,
  Waves,
  Wind,
} from 'lucide-react';
import type { UnitSystem, Yacht } from '../types/yacht';
import { formatCurrencyEur, formatTemp, formatWind } from '../utils/units';

interface YachtCardProps {
  yacht: Yacht;
  units: UnitSystem;
  isFavorite: boolean;
  onSelect: (yacht: Yacht) => void;
  onToggleFavorite: (slug: string) => void;
}

export const YachtCard: React.FC<YachtCardProps> = ({
  yacht,
  units,
  isFavorite,
  onSelect,
  onToggleFavorite,
}) => {
  const marine = yacht.conditions?.marine;
  const weather = yacht.conditions?.weather;
  const suitability = yacht.conditions?.suitability;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(yacht);
    }
  };

  return (
    <article
      className="yacht-card"
      tabIndex={0}
      role="button"
      aria-label={`Inspect ${yacht.name} details and live marine telemetry`}
      onClick={() => onSelect(yacht)}
      onKeyDown={handleKeyDown}
    >
      <div className="yacht-card__media">
        <img src={yacht.imageUrl} alt={`${yacht.name} moored at ${yacht.homePort}`} loading="lazy" />
        <div className="yacht-card__badges">
          <span className="yacht-card__category">{yacht.category}</span>
          <button
            type="button"
            className={`yacht-card__fav-btn ${isFavorite ? 'yacht-card__fav-btn--active' : ''}`}
            aria-label={isFavorite ? `Remove ${yacht.name} from shortlist` : `Save ${yacht.name} to shortlist`}
            aria-pressed={isFavorite}
            onClick={(event) => {
              event.stopPropagation();
              onToggleFavorite(yacht.slug);
            }}
          >
            <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      <div className="yacht-card__body">
        <div className="yacht-card__port">
          <Anchor size={14} />
          <span>{yacht.homePort}</span>
        </div>

        <h2 className="yacht-card__title">{yacht.name}</h2>
        <p className="yacht-card__tagline">{yacht.tagline}</p>

        <div className="yacht-card__specs">
          <div>
            <span>Length</span>
            <strong>{yacht.lengthMeters} m</strong>
          </div>
          <div>
            <span>Capacity</span>
            <strong>{yacht.guests} guests</strong>
          </div>
          <div>
            <span>Cruising</span>
            <strong>{yacht.cruisingSpeedKnots} kn</strong>
          </div>
        </div>

        <div className="yacht-card__telemetry" aria-label="Live Open-Meteo marine and weather conditions">
          <div className="yacht-card__meteo-stats">
            <span title="Wave Height (Open-Meteo Marine)">
              <Waves size={14} />
              {marine?.waveHeightM !== null && marine?.waveHeightM !== undefined
                ? `${marine.waveHeightM.toFixed(2)} m`
                : '—'}
            </span>
            <span title="Wind Speed (Open-Meteo Weather)">
              <Wind size={14} />
              {formatWind(weather?.windSpeedKmh, units)}
            </span>
            <span title="Air / Sea Temperature">
              <Thermometer size={14} />
              {formatTemp(weather?.temperatureC, units)}
            </span>
          </div>

          {suitability && (
            <span className={`suitability-badge--${suitability.tone}`}>
              <Compass size={12} />
              {suitability.rating}
            </span>
          )}
        </div>

        <div className="yacht-card__footer">
          <div className="yacht-card__price">
            <strong>{formatCurrencyEur(yacht.dailyRateEur)}</strong>
            <span> / day</span>
          </div>
          <span className="btn btn--outline">Inspect &amp; Weather</span>
        </div>
      </div>
    </article>
  );
};
