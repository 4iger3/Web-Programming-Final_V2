import React from 'react';
import { Anchor, Heart } from 'lucide-react';
import type { Yacht } from '../types/yacht';
import { formatCurrencyEur } from '../utils/units';

interface YachtCardProps {
  yacht: Yacht;
  isFavorite: boolean;
  onSelect: (yacht: Yacht) => void;
  onToggleFavorite: (slug: string) => void;
}

export const YachtCard: React.FC<YachtCardProps> = ({
  yacht,
  isFavorite,
  onSelect,
  onToggleFavorite,
}) => {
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
      aria-label={`View ${yacht.name} details and live local conditions`}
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

        <div className="yacht-card__footer">
          <div className="yacht-card__price">
            <strong>{formatCurrencyEur(yacht.dailyRateEur)}</strong>
            <span> / day</span>
          </div>
          <span className="btn btn--outline">View yacht details</span>
        </div>
      </div>
    </article>
  );
};
