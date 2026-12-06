import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const MOCK_FLEET = {
  count: 2,
  totalFleet: 2,
  categories: ['Motor Yacht', 'Catamaran'],
  results: [
    {
      slug: 'azimut-98-enigma',
      name: "Azimut 98 Leonardo",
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
          windSpeedKmh: 64.8,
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
        hourly: [
          {
            time: '2026-11-25T01:00',
            waveHeightM: 0.45,
            swellHeightM: 0.3,
            seaTemperatureC: 18.4,
            airTemperatureC: 16.2,
            windSpeedKmh: 12.0,
          },
          {
            time: '2026-11-25T02:00',
            waveHeightM: 0.5,
            swellHeightM: 0.35,
            seaTemperatureC: 18.4,
            airTemperatureC: 16.1,
            windSpeedKmh: 18.0,
          },
        ],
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
        if (url.includes('/api/v1/session/')) {
          return Promise.resolve(
            new Response(JSON.stringify({ authenticated: false, sessionType: 'anonymous' }))
          );
        }
        if (url.includes('/api/v1/auth/me/')) {
          return Promise.resolve(new Response(JSON.stringify({ authenticated: false, user: null })));
        }
        if (url.includes('/api/v1/auth/csrf/')) {
          return Promise.resolve(new Response(JSON.stringify({ csrfToken: 'test-csrf-token' })));
        }
        if (url.includes('/api/v1/auth/login/')) {
          return Promise.resolve(
            new Response(JSON.stringify({ user: { id: 1, username: 'guest', email: 'guest@example.com' } }))
          );
        }
        if (url.includes('/api/v1/notifications/subscriptions/')) {
          return Promise.resolve(new Response(JSON.stringify({ subscriptions: [] })));
        }
        if (url.includes('/api/v1/notifications/')) {
          return Promise.resolve(new Response(JSON.stringify({ results: [], unreadCount: 0 })));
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

    const cardHeading = await screen.findByText("Azimut 98 Leonardo");
    expect(cardHeading).toBeTruthy();

    fireEvent.click(cardHeading);

    await waitFor(() => {
      expect(
        screen.getByText('Detailed Azimut 98 vessel overview for charter guests.')
      ).toBeTruthy();
      expect(screen.getByText('Live Open-Meteo Telemetry')).toBeTruthy();
    });
  });

  it('opens the registration form from the header', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /register/i }));

    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeTruthy();
    expect(screen.getByLabelText('Username')).toBeTruthy();
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });

  it('flips the weather card to a wind-only forecast', async () => {
    render(<App />);
    fireEvent.click(await screen.findByText('Azimut 98 Leonardo'));

    fireEvent.click(await screen.findByRole('button', { name: 'Show wind forecast' }));

    expect(await screen.findByRole('img', { name: 'Next 2 hours of wind speed' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Current Forecast/ })).toBe(document.activeElement);
    expect(screen.queryByRole('heading', { name: '72-Hour Wind Forecast' })).toBeNull();
    expect(screen.queryByText('Peak waves:')).toBeNull();
    expect(
      document.querySelector('.weather-flip-card__face--back')?.classList.contains(
        'weather-flip-card__face--moderate'
      )
    ).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /Current Forecast/ }));
    expect(await screen.findByText('Sailing Suitability Index')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show wind forecast' })).toBe(document.activeElement);
  });

  it('keeps yacht details visible and requires sign-in before showing the booking form', async () => {
    render(<App />);
    fireEvent.click(await screen.findByText('Azimut 98 Leonardo'));

    expect(await screen.findByText('Vessel Overview & Specifications')).toBeTruthy();
    expect(screen.getByText('Live Open-Meteo Telemetry')).toBeTruthy();
    expect(screen.queryByText('Instant Charter Reservation')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Reserve Yacht Dates' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeTruthy();
    expect(screen.queryByText('Instant Charter Reservation')).toBeNull();

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'guest@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'StrongPass123!' },
    });
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Welcome back' })).getByRole('button', {
        name: 'Sign in',
      })
    );

    expect(await screen.findByText('Instant Charter Reservation')).toBeTruthy();
    expect(screen.getByText('Live Open-Meteo Telemetry')).toBeTruthy();
    expect(screen.getByText('Vessel Overview & Specifications')).toBeTruthy();
  });
});
