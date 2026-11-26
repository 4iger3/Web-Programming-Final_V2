import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  BookOpen,
  CalendarCheck2,
  Compass,
  Heart,
  RefreshCw,
} from 'lucide-react';
import {
  cancelBooking,
  fetchBookings,
  fetchFavorites,
  fetchFleet,
  fetchHealth,
  toggleFavorite,
} from './api/client';
import { BookingsDrawer } from './components/BookingsDrawer';
import { YachtCard } from './components/YachtCard';
import { YachtDetailModal } from './components/YachtDetailModal';
import type { Booking, HealthResponse, UnitSystem, Yacht } from './types/yacht';
import { formatTemp, formatWind } from './utils/units';

const CLIENT_ID = 'interview-demo-guest';

export const App: React.FC = () => {
  const [yachts, setYachts] = useState<Yacht[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [minGuests, setMinGuests] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [sortOrder, setSortOrder] = useState<string>('default');
  const [shortlistOnly, setShortlistOnly] = useState<boolean>(false);
  const [units, setUnits] = useState<UnitSystem>('metric');

  const [favorites, setFavorites] = useState<string[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [selectedYacht, setSelectedYacht] = useState<Yacht | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadFleet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchFleet({
        category: selectedCategory,
        minGuests,
        maxPrice,
        search: searchQuery,
        sort: sortOrder,
      });
      setYachts(data.results);
      if (data.categories.length > 0) {
        setCategories(data.categories);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load charter fleet.');
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, minGuests, maxPrice, searchQuery, sortOrder]);

  useEffect(() => {
    loadFleet();
  }, [loadFleet]);

  useEffect(() => {
    fetchHealth().then(setHealth).catch(() => setHealth(null));
    fetchFavorites(CLIENT_ID)
      .then((res) => setFavorites(res.favorites))
      .catch(() => {});
    fetchBookings()
      .then((res) => setBookings(res.results))
      .catch(() => {});
  }, []);

  const visibleYachts = useMemo(() => {
    if (!shortlistOnly) return yachts;
    return yachts.filter((y) => favorites.includes(y.slug));
  }, [yachts, shortlistOnly, favorites]);

  const fleetTelemetrySummary = useMemo(() => {
    const withData = yachts.filter((y) => y.conditions?.marine && y.conditions?.weather);
    if (withData.length === 0) return { avgSeaC: null, avgWindKmh: null };
    const seaValues = withData
      .map((y) => y.conditions?.marine?.seaTemperatureC)
      .filter((v): v is number => typeof v === 'number');
    const windValues = withData
      .map((y) => y.conditions?.weather?.windSpeedKmh)
      .filter((v): v is number => typeof v === 'number');

    return {
      avgSeaC: seaValues.length
        ? seaValues.reduce((a, b) => a + b, 0) / seaValues.length
        : null,
      avgWindKmh: windValues.length
        ? windValues.reduce((a, b) => a + b, 0) / windValues.length
        : null,
    };
  }, [yachts]);

  const handleToggleFavorite = async (slug: string) => {
    try {
      const res = await toggleFavorite(CLIENT_ID, slug);
      setFavorites(res.favorites);
    } catch {
      // Optimistic fallback if offline
      setFavorites((prev) =>
        prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
      );
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    await cancelBooking(bookingId);
    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
  };

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header__inner">
          <div className="site-header__brand">
            <div className="site-header__logo" aria-hidden="true">
              <Anchor size={22} />
            </div>
            <div>
              <div className="site-header__title">Azure Helm</div>
              <div className="site-header__subtitle">
                Mediterranean Yacht Charter &amp; Live Open-Meteo Marine Telemetry
              </div>
            </div>
          </div>

          <div className="site-header__actions">
            <div className="health-chip" title="Django REST + Redis NoSQL Status">
              <span
                className={`health-chip__dot ${
                  health?.status === 'healthy' ? '' : 'health-chip__dot--degraded'
                }`}
              />
              <span>
                {health?.status === 'healthy' ? 'Redis NoSQL Connected' : 'Checking API'}
              </span>
            </div>

            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setUnits((u) => (u === 'metric' ? 'nautical' : 'metric'))}
              title="Toggle Metric (°C, km/h) vs Nautical (°F, knots)"
            >
              <Compass size={15} />
              {units === 'metric' ? '°C / km/h' : '°F / knots'}
            </button>

            <button
              type="button"
              className="btn btn--gold"
              onClick={() => setDrawerOpen(true)}
            >
              <CalendarCheck2 size={15} />
              Bookings ({bookings.length})
            </button>

            <a
              className="btn btn--ghost"
              href="http://127.0.0.1:8000/api/docs/"
              target="_blank"
              rel="noreferrer"
            >
              <BookOpen size={15} />
              API Docs
            </a>
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="hero__inner">
          <div>
            <span className="eyebrow">Python Django REST &bull; Redis NoSQL &bull; Open-Meteo</span>
            <h1 className="hero__heading">
              Curated Yacht Charters Backed by Real-Time Marine Telemetry
            </h1>
            <p className="hero__lead">
              Inspect five flagship vessels moored across Monaco, Cannes, Mallorca, Split, and Corfu.
              Click any yacht to open its full specifications, live Open-Meteo Marine wave &amp; sea
              temperature feed, local atmospheric weather, and instant reservation engine.
            </p>
          </div>

          <div className="hero__metrics">
            <div className="hero__metric-card">
              <span>Active Fleet</span>
              <strong>{yachts.length} Yachts</strong>
            </div>
            <div className="hero__metric-card">
              <span>Avg Sea Temp</span>
              <strong>{formatTemp(fleetTelemetrySummary.avgSeaC, units)}</strong>
            </div>
            <div className="hero__metric-card">
              <span>Avg Mooring Wind</span>
              <strong>{formatWind(fleetTelemetrySummary.avgWindKmh, units)}</strong>
            </div>
          </div>
        </div>
      </section>

      <main className="app-main">
        <section className="filters-bar" aria-label="Fleet filters and sorting">
          <div className="filters-bar__top">
            <div className="filters-bar__field">
              <label htmlFor="fleet-search">Search Yacht, Builder, or Home Port</label>
              <input
                id="fleet-search"
                type="search"
                placeholder="Search Azimut, Monaco, Lagoon, Split..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="filters-bar__field">
              <label htmlFor="min-guests">Minimum Guests</label>
              <select
                id="min-guests"
                value={minGuests}
                onChange={(e) => setMinGuests(Number(e.target.value))}
              >
                <option value={0}>Any capacity</option>
                <option value={8}>8+ guests</option>
                <option value={10}>10+ guests</option>
                <option value={12}>12+ guests</option>
              </select>
            </div>

            <div className="filters-bar__field">
              <label htmlFor="max-price">Max Daily Rate (EUR)</label>
              <select
                id="max-price"
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
              >
                <option value={0}>Any budget</option>
                <option value={5000}>Up to €5,000 / day</option>
                <option value={12000}>Up to €12,000 / day</option>
                <option value={20000}>Up to €20,000 / day</option>
              </select>
            </div>

            <div className="filters-bar__field">
              <label htmlFor="sort-order">Sort Fleet</label>
              <select
                id="sort-order"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              >
                <option value="default">Featured Order</option>
                <option value="price-asc">Daily Rate: Low to High</option>
                <option value="price-desc">Daily Rate: High to Low</option>
                <option value="length-desc">Length: Longest First</option>
                <option value="guests-desc">Guest Capacity</option>
              </select>
            </div>
          </div>

          <div className="filters-bar__bottom">
            <div className="filters-bar__categories" role="group" aria-label="Vessel categories">
              {['All', ...categories].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip-btn ${selectedCategory === cat ? 'chip-btn--active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="filters-bar__toggles">
              <button
                type="button"
                className={`chip-btn ${shortlistOnly ? 'chip-btn--active' : ''}`}
                onClick={() => setShortlistOnly((prev) => !prev)}
              >
                <Heart size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                Shortlisted ({favorites.length})
              </button>

              <button
                type="button"
                className="btn btn--outline"
                onClick={loadFleet}
                disabled={loading}
              >
                <RefreshCw size={14} />
                Sync Fleet
              </button>
            </div>
          </div>
        </section>

        <div className="results-meta">
          <span>
            Showing <strong>{visibleYachts.length}</strong> curated yachts with live Open-Meteo
            Marine &amp; Weather conditions
          </span>
          <span>Click any vessel card to open its full dossier &amp; booking modal</span>
        </div>

        {error ? (
          <div className="empty-state" role="alert">
            <h3>Unable to reach Django Backend API</h3>
            <p>{error}</p>
            <button type="button" className="btn btn--primary" onClick={loadFleet}>
              Retry Connection
            </button>
          </div>
        ) : loading ? (
          <div className="empty-state">
            <p>Synchronizing fleet documents from Redis &amp; querying Open-Meteo APIs...</p>
          </div>
        ) : visibleYachts.length === 0 ? (
          <div className="empty-state">
            <h3>No yachts match your current filters</h3>
            <p>Adjust your search, capacity, or shortlist toggle to view available vessels.</p>
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
                setMinGuests(0);
                setMaxPrice(0);
                setShortlistOnly(false);
              }}
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <section className="fleet-grid" aria-label="Available yachts">
            {visibleYachts.map((yacht) => (
              <YachtCard
                key={yacht.slug}
                yacht={yacht}
                units={units}
                isFavorite={favorites.includes(yacht.slug)}
                onSelect={setSelectedYacht}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </section>
        )}
      </main>

      <footer className="site-footer">
        <div className="site-footer__inner">
          <span>
            Azure Helm &bull; Python/Django REST + Redis NoSQL + React/TypeScript + SASS/PostCSS
          </span>
          <span>
            Marine &amp; Weather Data:{' '}
            <a href="https://open-meteo.com/en/docs/marine-weather-api" target="_blank" rel="noreferrer">
              Open-Meteo Marine API
            </a>{' '}
            &amp;{' '}
            <a href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">
              Open-Meteo Weather API
            </a>
          </span>
        </div>
      </footer>

      {selectedYacht && (
        <YachtDetailModal
          yacht={selectedYacht}
          units={units}
          isFavorite={favorites.includes(selectedYacht.slug)}
          onClose={() => setSelectedYacht(null)}
          onToggleFavorite={handleToggleFavorite}
          onBookingCreated={(booking) => setBookings((prev) => [booking, ...prev])}
        />
      )}

      <BookingsDrawer
        open={drawerOpen}
        bookings={bookings}
        onClose={() => setDrawerOpen(false)}
        onCancelBooking={handleCancelBooking}
      />
    </div>
  );
};

export default App;
