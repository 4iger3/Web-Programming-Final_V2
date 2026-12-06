/**
 * YachtCard.test.tsx
 *
 * Unit tests for the YachtCard component covering:
 *  - Rendering of yacht name, port, price, specs
 *  - Keeping yacht-specific weather out of the fleet overview
 *  - Favourite toggle: aria-pressed state, callback invocation, stopPropagation
 *  - Keyboard navigation: Enter / Space triggers onSelect
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { YachtCard } from './YachtCard';
import type { Yacht } from '../types/yacht';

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
  onSelect = vi.fn(),
  onToggleFavorite = vi.fn(),
}: {
  isFavorite?: boolean;
  onSelect?: ReturnType<typeof vi.fn>;
  onToggleFavorite?: ReturnType<typeof vi.fn>;
} = {}) {
  const yacht = { ...BASE_YACHT, ...overrides };
  return {
    ...render(
      <YachtCard
        yacht={yacht}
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

describe('YachtCard – weather visibility', () => {
  it('does not show weather or marine telemetry in the fleet overview', () => {
    renderCard();
    expect(screen.queryByText('0.75 m')).toBeNull();
    expect(screen.queryByText('20.0 km/h')).toBeNull();
    expect(screen.queryByText('12.5°C')).toBeNull();
    expect(screen.getByText('View yacht details')).toBeTruthy();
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
