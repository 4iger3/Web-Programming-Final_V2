import React from 'react';
import { Anchor, Heart } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { Yacht } from '../types/yacht';
import { formatCurrencyEur, formatWind } from '../utils/units';

interface YachtCardProps {
  yacht: Yacht;
  units: 'metric' | 'nautical';
  isFavorite: boolean;
  isFavoriteBusy: boolean;
  onSelect: (yacht: Yacht) => void;
  onToggleFavorite: (slug: string) => Promise<boolean>;
}

export const YachtCard: React.FC<YachtCardProps> = ({
  yacht,
  units,
  isFavorite,
  isFavoriteBusy,
  onSelect,
  onToggleFavorite,
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.article
      className="yacht-card"
      initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 280, damping: 26 }}
      whileHover={shouldReduceMotion ? undefined : { y: -4 }}
    >
      <button
        type="button"
        className="yacht-card__details"
        aria-label={`View ${yacht.name} details and live local conditions`}
        onClick={() => onSelect(yacht)}
      >
        <div className="yacht-card__media">
          <img src={yacht.imageUrl} alt={`${yacht.name} moored at ${yacht.homePort}`} loading="lazy" />
          <div className="yacht-card__badges">
            <span className="yacht-card__category">{yacht.category}</span>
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
              <strong>{formatWind(yacht.cruisingSpeedKnots * 1.852, units)}</strong>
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
      </button>
      <button
        type="button"
        className={`yacht-card__fav-btn ${isFavorite ? 'yacht-card__fav-btn--active' : ''}`}
        aria-label={isFavorite ? `Remove ${yacht.name} from shortlist` : `Save ${yacht.name} to shortlist`}
        aria-pressed={isFavorite}
        disabled={isFavoriteBusy}
        aria-busy={isFavoriteBusy}
        onClick={() => void onToggleFavorite(yacht.slug)}
      >
        <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
    </motion.article>
  );
};
