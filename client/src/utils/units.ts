import type { UnitSystem } from '../types/yacht';

export function formatTemp(celsius: number | null | undefined, units: UnitSystem): string {
  if (celsius === null || celsius === undefined) return '—';
  if (units === 'nautical') {
    const f = celsius * (9 / 5) + 32;
    return `${f.toFixed(1)}°F`;
  }
  return `${celsius.toFixed(1)}°C`;
}

export function formatWind(kmh: number | null | undefined, units: UnitSystem): string {
  if (kmh === null || kmh === undefined) return '—';
  if (units === 'nautical') {
    const knots = kmh * 0.539957;
    return `${knots.toFixed(1)} kn`;
  }
  const metersPerSecond = kmh / 3.6;
  return `${metersPerSecond.toFixed(1)} m/s`;
}

export function formatCurrencyEur(amount: number): string {
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(amount);
}
