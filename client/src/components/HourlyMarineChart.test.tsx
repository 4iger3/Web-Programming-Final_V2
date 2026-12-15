import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HourlyMarineChart } from './HourlyMarineChart';
import type { HourlyTelemetryPoint } from '../types/yacht';

const forecast: HourlyTelemetryPoint[] = Array.from({ length: 72 }, (_, index) => ({
  time: new Date(Date.UTC(2026, 11, 4, index)).toISOString().slice(0, 16),
  waveHeightM: 0.5 + index / 100,
  swellHeightM: null,
  seaTemperatureC: null,
  airTemperatureC: null,
  windSpeedKmh: 18 + index / 10,
}));

describe('HourlyMarineChart', () => {
  it('shows a 72-hour sailing forecast with only wave and wind conditions', () => {
    render(<HourlyMarineChart hourly={forecast} units="metric" timezone="Europe/Monaco" />);

    expect(screen.getByRole('heading', { name: '72-Hour Sailing Conditions Forecast' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Next 72 hours of wave height and wind speed' })).toBeTruthy();
    expect(screen.getByText(/yacht local time \(Europe\/Monaco\)/)).toBeTruthy();
    expect(screen.getByText('Peak waves:')).toBeTruthy();
    expect(screen.getByText('Peak wind:')).toBeTruthy();
    expect(screen.queryByText(/temperature/i)).toBeNull();
  });

  it('limits longer forecast data to the next 72 hours', () => {
    render(<HourlyMarineChart hourly={[...forecast, ...forecast]} units="metric" />);

    expect(screen.getByRole('img', { name: 'Next 72 hours of wave height and wind speed' })).toBeTruthy();
  });

  it('renders only wind data on a fixed 0–20 m/s scale with 2 m/s divisions', () => {
    const { container } = render(
      <HourlyMarineChart
        hourly={forecast}
        units="nautical"
        windOnly
        onShowConditions={() => undefined}
      />
    );

    expect(screen.getByRole('img', { name: 'Next 72 hours of wind speed' })).toBeTruthy();
    const forecastButton = screen.getByRole('button', { name: 'Current Forecast' });
    expect(forecastButton).toBeTruthy();
    expect(forecastButton.classList.contains('btn')).toBe(true);
    expect(forecastButton.classList.contains('btn--outline')).toBe(true);
    expect(forecastButton.closest('.sailing-forecast--wind-only')).toBeTruthy();
    expect(forecastButton.parentElement?.classList.contains('sailing-forecast__toolbar')).toBe(true);
    expect(screen.queryByText('Peak waves:')).toBeNull();
    expect(container.querySelector('.sailing-forecast__line--wave')).toBeNull();
    expect(container.querySelector('.sailing-forecast__line--wind')).toBeTruthy();
    expect(
      Array.from(container.querySelectorAll('.sailing-forecast__axis-label')).map((label) => label.textContent)
    ).toEqual(['0 m/s', '2 m/s', '4 m/s', '6 m/s', '8 m/s', '10 m/s', '12 m/s', '14 m/s', '16 m/s', '18 m/s', '20 m/s']);
  });

  it('expands the wind chart into a larger dialog and returns to the compact chart', () => {
    render(
      <HourlyMarineChart
        hourly={forecast}
        units="metric"
        windOnly
        onShowConditions={() => undefined}
      />
    );

    const expandButton = screen.getByRole('button', { name: 'Expand wind forecast chart' });
    fireEvent.click(expandButton);

    const dialog = screen.getByRole('dialog', { name: 'Expanded 72-hour wind forecast' });
    expect(dialog).toBeTruthy();
    expect(
      screen.getByRole('img', { name: 'Next 72 hours of wind speed' }).getAttribute('viewBox')
    ).toBe('0 0 1200 520');

    fireEvent.click(screen.getByRole('button', { name: 'Close chart' }));

    expect(screen.queryByRole('dialog', { name: 'Expanded 72-hour wind forecast' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Expand wind forecast chart' })).toBe(document.activeElement);
  });

  it('lets winds above 20 m/s pass outside the plot before clipping', () => {
    const highWindForecast = forecast.map((point, index) => ({
      ...point,
      windSpeedKmh: index === 0 ? 90 : point.windSpeedKmh,
    }));
    const { container } = render(
      <HourlyMarineChart hourly={highWindForecast} units="metric" windOnly />
    );

    const windPath = container.querySelector('.sailing-forecast__line--wind');
    const firstY = Number(windPath?.getAttribute('d')?.match(/M [\d.]+ (-?[\d.]+)/)?.[1]);
    expect(firstY).toBeLessThan(22);
    expect(container.querySelector('g[clip-path] .sailing-forecast__line--wind')).toBeTruthy();
  });
});
