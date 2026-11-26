/**
 * YachtCard.test.tsx
 *
 * Unit tests for the YachtCard component covering:
 *  - Rendering of yacht name, port, price, specs
 *  - Live telemetry display (wave height, wind, temperature)
 *  - Favourite toggle: aria-pressed state, callback invocation, stopPropagation
 *  - Keyboard navigation: Enter / Space triggers onSelect
 *  - Metric vs nautical unit formatting
 *  - Suitability badge rendering for all tone variants
 *  - Graceful degradation when telemetry is null/undefined
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { YachtCard } from './YachtCard';
import type { UnitSystem, Yacht } from '../types/yacht';

// ─── Shared test fixture ────────────────────────────────────────────────────

const BASE_YACHT: Yacht = {
  slug: 'test-yacht-01',
  name: 'Test Yacht Orion',
  builder: 'TestBuilder',
  model: 'Orion 50',
  category: 'Motor Yacht',
  year: 2022,
  lengthMeters: 15.2,
  lengthFeet: 50,
  beamMeters: 4.3,
  draftMeters: 1.6,
  cabins: 3,
  guests: 8,
  crew: 2,
  cruisingSpeedKnots: 18,
  maxSpeedKnots: 24,
  dailyRateEur: 4500,
  homePort: 'Riga, Latvia',
  region: 'Baltic Sea',
  coordinates: { latitude: 56.946, longitude: 24.1059 },
  imageUrl: '/images/yachts/test-yacht.jpg',
  imageAttribution: 'Test',
  tagline: 'Baltic beauty at speed.',
  description: 'A capable motor yacht for Baltic cruising.',
  highlights: ['Stabilisers', 'Flybridge'],
  conditions: {
    fetchedAt: '2026-11-25T06:00:00Z',
    source: 'open-meteo-live',
    cacheStatus: 'redis-hit',
    marine: {
      waveHeightM: 0.75,
      waveDirectionDeg: 270,
      waveCardinal: 'W',
      wavePeriodS: 5.0,
      swellHeightM: 0.4,
      seaTemperatureC: 8.2,
      oceanCurrentKmh: 0.3,
    },
    weather: {
      temperatureC: 12.5,
      apparentTemperatureC: 11.0,
      humidityPercent: 72,
      windSpeedKmh: 20.0,
      windSpeedKnots: 10.8,
      windGustsKmh: 28.0,
      windDirectionDeg: 250,
      windCardinal: 'WSW',
      cloudCoverPercent: 40,
      precipitationMm: 0,
      weatherCode: 2,
      condition: { label: 'Partly Cloudy', icon: 'cloud-sun' },
    },
    suitability: {
      score: 78,
      rating: 'Moderate',
      tone: 'moderate',
      summary: 'Manageable chop with fresh breeze.',
    },
  },
};

function renderCard(overrides: Partial<Yacht> = {}, {
  isFavorite = false,
  units = 'metric' as UnitSystem,
  onSelect = vi.fn(),
  onToggleFavorite = vi.fn(),
}: {
  isFavorite?: boolean;
  units?: UnitSystem;
  onSelect?: ReturnType<typeof vi.fn>;
  onToggleFavorite?: ReturnType<typeof vi.fn>;
} = {}) {
  const yacht = { ...BASE_YACHT, ...overrides };
  return {
    ...render(
      <YachtCard
        yacht={yacht}
        units={units}
        isFavorite={isFavorite}
        onSelect={onSelect}
        onToggleFavorite={onToggleFavorite}
      />
    ),
    onSelect,
    onToggleFavorite,
  };
}

// ─── Rendering ───────────────────────────────────────────────────────────────

describe('YachtCard – rendering', () => {
  it('displays the yacht name', () => {
    renderCard();
    expect(screen.getByText('Test Yacht Orion')).toBeTruthy();
  });

  it('displays the home port', () => {
    renderCard();
    expect(screen.getByText('Riga, Latvia')).toBeTruthy();
  });

  it('displays the daily rate formatted as EUR', () => {
    renderCard();
    // Intl.NumberFormat formats 4500 EUR ≈ "€4,500"
    expect(screen.getByText(/€4[,.]?500/)).toBeTruthy();
  });

  it('displays length, capacity and cruising speed specs', () => {
    renderCard();
    expect(screen.getByText('15.2 m')).toBeTruthy();
    expect(screen.getByText('8 guests')).toBeTruthy();
    expect(screen.getByText('18 kn')).toBeTruthy();
  });

  it('displays the yacht category badge', () => {
    renderCard();
    expect(screen.getByText('Motor Yacht')).toBeTruthy();
  });
});

// ─── Live telemetry ──────────────────────────────────────────────────────────

describe('YachtCard – telemetry display', () => {
  it('shows wave height from marine telemetry', () => {
    renderCard();
    // waveHeightM = 0.75 → "0.75 m"
    expect(screen.getByText('0.75 m')).toBeTruthy();
  });

  it('shows wind speed in km/h (metric units)', () => {
    renderCard();
    // windSpeedKmh = 20.0
    expect(screen.getByText('20.0 km/h')).toBeTruthy();
  });

  it('converts wind speed to knots (nautical units)', () => {
    renderCard({}, { units: 'nautical' });
    // 20.0 km/h × 0.539957 ≈ 10.8 kn
    expect(screen.getByText('10.8 kn')).toBeTruthy();
  });

  it('shows temperature in Celsius (metric)', () => {
    renderCard();
    expect(screen.getByText('12.5°C')).toBeTruthy();
  });

  it('converts temperature to Fahrenheit (nautical)', () => {
    renderCard({}, { units: 'nautical' });
    // 12.5°C → 12.5 * 9/5 + 32 = 54.5°F
    expect(screen.getByText('54.5°F')).toBeTruthy();
  });

  it('renders "—" for null wave height', () => {
    const noMarine = {
      ...BASE_YACHT.conditions!,
      marine: { ...BASE_YACHT.conditions!.marine!, waveHeightM: null },
    };
    renderCard({ conditions: noMarine });
    expect(screen.getByText('—')).toBeTruthy();
  });

  it('renders "—" for undefined weather telemetry', () => {
    const noWeather = { ...BASE_YACHT.conditions!, weather: null };
    renderCard({ conditions: noWeather });
    // Both wind and temperature fall back to '—'
    const dashes = screen.getAllByText('—');
    expect(dashes.length).toBeGreaterThanOrEqual(2);
  });
});

// ─── Suitability badge ───────────────────────────────────────────────────────

describe('YachtCard – suitability badge', () => {
  it('renders suitability rating text', () => {
    renderCard();
    expect(screen.getByText('Moderate')).toBeTruthy();
  });

  it.each([
    ['optimal', 'Ideal'],
    ['moderate', 'Moderate'],
    ['caution', 'Rough'],
    ['advisory', 'Advisory'],
  ] as const)('renders "%s" tone correctly', (tone, rating) => {
    const conditions = {
      ...BASE_YACHT.conditions!,
      suitability: { score: 50, rating, tone, summary: 'Test summary' },
    };
    renderCard({ conditions });
    expect(screen.getByText(rating)).toBeTruthy();
    expect(document.querySelector(`.suitability-badge--${tone}`)).toBeTruthy();
  });

  it('omits suitability badge when conditions are undefined', () => {
    renderCard({ conditions: undefined });
    expect(document.querySelector('[class*="suitability-badge"]')).toBeNull();
  });
});

// ─── Favourite toggle ────────────────────────────────────────────────────────

describe('YachtCard – favourite toggle', () => {
  it('shows unfilled heart when not favourite', () => {
    renderCard({ slug: 'test-yacht-01' }, { isFavorite: false });
    const btn = screen.getByRole('button', { name: /save.*shortlist/i });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
  });

  it('shows filled heart and correct aria-pressed when favourite', () => {
    renderCard({ slug: 'test-yacht-01' }, { isFavorite: true });
    const btn = screen.getByRole('button', { name: /remove.*shortlist/i });
    expect(btn.getAttribute('aria-pressed')).toBe('true');
  });

  it('calls onToggleFavorite with the yacht slug when heart is clicked', () => {
    const onToggleFavorite = vi.fn();
    renderCard({ slug: 'test-yacht-01' }, { onToggleFavorite });
    const btn = screen.getByRole('button', { name: /save.*shortlist/i });
    fireEvent.click(btn);
    expect(onToggleFavorite).toHaveBeenCalledOnce();
    expect(onToggleFavorite).toHaveBeenCalledWith('test-yacht-01');
  });

  it('does NOT call onSelect when the favourite button is clicked (stopPropagation)', () => {
    const onSelect = vi.fn();
    const onToggleFavorite = vi.fn();
    renderCard({ slug: 'test-yacht-01' }, { onSelect, onToggleFavorite });
    const btn = screen.getByRole('button', { name: /save.*shortlist/i });
    fireEvent.click(btn);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

// ─── onSelect interactions ───────────────────────────────────────────────────

describe('YachtCard – onSelect interactions', () => {
  it('calls onSelect when the card article is clicked', () => {
    const onSelect = vi.fn();
    renderCard({}, { onSelect });
    const article = document.querySelector('article.yacht-card')!;
    fireEvent.click(article);
    expect(onSelect).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ slug: 'test-yacht-01' }));
  });

  it('calls onSelect when Enter is pressed on the card', () => {
    const onSelect = vi.fn();
    renderCard({}, { onSelect });
    const article = document.querySelector('article.yacht-card')!;
    fireEvent.keyDown(article, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('calls onSelect when Space is pressed on the card', () => {
    const onSelect = vi.fn();
    renderCard({}, { onSelect });
    const article = document.querySelector('article.yacht-card')!;
    fireEvent.keyDown(article, { key: ' ' });
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('does NOT call onSelect when an unrelated key is pressed', () => {
    const onSelect = vi.fn();
    renderCard({}, { onSelect });
    const article = document.querySelector('article.yacht-card')!;
    fireEvent.keyDown(article, { key: 'Tab' });
    expect(onSelect).not.toHaveBeenCalled();
  });
});
