import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const MOCK_FLEET = {
  count: 2,
  totalFleet: 2,
  categories: ['Motor Yacht', 'Catamaran'],
  results: [
    {
      slug: 'azimut-98-enigma',
      name: "Azimut 98 Leonardo 'Enigma'",
      builder: 'Azimut Yachts',
      model: '98 Leonardo',
      category: 'Motor Yacht',
      year: 2021,
      lengthMeters: 29.9,
      lengthFeet: 98,
      beamMeters: 6.8,
      draftMeters: 2.0,
      cabins: 4,
      guests: 10,
      crew: 4,
      cruisingSpeedKnots: 26,
      maxSpeedKnots: 32,
      dailyRateEur: 9800,
      homePort: 'Port Hercule, Monaco',
      region: 'French Riviera',
      coordinates: { latitude: 43.7295, longitude: 7.438 },
      imageUrl: '/images/yachts/azimut-98-enigma.jpg',
      imageAttribution: 'Wikimedia Commons',
      tagline: 'Italian planing hull performance.',
      description: 'Detailed Azimut 98 vessel overview for charter guests.',
      highlights: ['Zero-speed fin stabilizers'],
      conditions: {
        fetchedAt: '2026-11-25T01:00:00Z',
        source: 'open-meteo-live',
        cacheStatus: 'redis-hit',
        marine: {
          waveHeightM: 0.45,
          waveDirectionDeg: 180,
          waveCardinal: 'S',
          wavePeriodS: 4.1,
          swellHeightM: 0.3,
          seaTemperatureC: 18.4,
          oceanCurrentKmh: 0.5,
        },
        weather: {
          temperatureC: 16.2,
          apparentTemperatureC: 15.8,
          humidityPercent: 68,
          windSpeedKmh: 12.0,
          windSpeedKnots: 6.5,
          windGustsKmh: 16.0,
          windDirectionDeg: 135,
          windCardinal: 'SE',
          cloudCoverPercent: 20,
          precipitationMm: 0,
          weatherCode: 1,
          condition: { label: 'Mainly Clear', icon: 'sun' },
        },
        suitability: {
          score: 92,
          rating: 'Ideal',
          tone: 'optimal',
          summary: 'Calm seas and comfortable breeze.',
        },
      },
    },
  ],
};

describe('Azure Helm Yacht Charter UI', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/v1/health/')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                status: 'healthy',
                timestamp: '2026-11-25T01:00:00Z',
                dependencies: { redisNoSql: 'connected', openMeteo: 'configured' },
              })
            )
          );
        }
        if (url.includes('/api/v1/favorites/')) {
          return Promise.resolve(new Response(JSON.stringify({ favorites: [] })));
        }
        if (url.includes('/api/v1/bookings/')) {
          return Promise.resolve(new Response(JSON.stringify({ results: [] })));
        }
        if (url.includes('/api/v1/yachts/azimut-98-enigma/')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                yacht: MOCK_FLEET.results[0],
                conditions: MOCK_FLEET.results[0].conditions,
                bookings: [],
              })
            )
          );
        }
        return Promise.resolve(new Response(JSON.stringify(MOCK_FLEET)));
      })
    );
  });

  it('renders yachts and opens the description modal when a yacht card is clicked', async () => {
    render(<App />);

    const cardHeading = await screen.findByText("Azimut 98 Leonardo 'Enigma'");
    expect(cardHeading).toBeTruthy();

    fireEvent.click(cardHeading);

    await waitFor(() => {
      expect(
        screen.getByText('Detailed Azimut 98 vessel overview for charter guests.')
      ).toBeTruthy();
      expect(screen.getByText('Live Open-Meteo Telemetry')).toBeTruthy();
    });
  });
});
