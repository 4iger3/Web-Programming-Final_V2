import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  Bell,
  BookOpen,
  CalendarCheck2,
  Heart,
  LogIn,
  LogOut,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import {
  cancelBooking,
  fetchBookings,
  fetchAvailabilitySubscriptions,
  fetchCurrentUser,
  fetchFavorites,
  fetchFleet,
  fetchHealth,
  fetchNotifications,
  initializeSession,
  logoutAccount,
  markNotificationRead,
  subscribeToAvailability,
  toggleFavorite,
  unsubscribeFromAvailability,
  type AuthUser,
  type UserNotification,
} from './api/client';
import { AccountDialog } from './components/AccountDialog';
import { BookingsDrawer } from './components/BookingsDrawer';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { YachtCard } from './components/YachtCard';
import { YachtDetailModal } from './components/YachtDetailModal';
import { YachtLocationsMap } from './components/YachtLocationsMap';
import type { Booking, HealthResponse, UnitSystem, Yacht } from './types/yacht';

export const App: React.FC = () => {
  const [yachts, setYachts] = useState<Yacht[]>([]);
  const [mapYachts, setMapYachts] = useState<Yacht[]>([]);
  const [fleetTotal, setFleetTotal] = useState<number>(0);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [minGuests, setMinGuests] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(0);
  const [sortOrder, setSortOrder] = useState<string>('default');
  const [shortlistOnly, setShortlistOnly] = useState<boolean>(false);
  const units: UnitSystem = 'metric';

  const [favorites, setFavorites] = useState<string[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoaded, setBookingsLoaded] = useState<boolean>(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [sessionStatus, setSessionStatus] = useState<'loading' | 'active' | 'error'>('loading');
  const [account, setAccount] = useState<AuthUser | null>(null);
  const [showAccountDialog, setShowAccountDialog] = useState(false);
  const [accountDialogMode, setAccountDialogMode] = useState<'login' | 'register'>('login');
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [availabilitySubscriptions, setAvailabilitySubscriptions] = useState<string[]>([]);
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
        includeConditions: false,
      });
      setYachts(data.results);
      setFleetTotal(data.totalFleet);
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
    fetchFleet({ includeConditions: false })
      .then((data) => {
        setMapYachts(data.results);
        setFleetTotal(data.totalFleet);
      })
      .catch(() => setMapYachts([]));
    fetchHealth().then(setHealth).catch(() => setHealth(null));
    initializeSession()
      .then(() => fetchCurrentUser())
      .then(async (result) => {
        const signedInUser = result.authenticated ? result.user : null;
        setAccount(signedInUser);
        const favoriteResponse = await fetchFavorites();
        setFavorites(favoriteResponse.favorites);
        if (signedInUser) {
          const [subscriptionResponse, notificationResponse] = await Promise.all([
            fetchAvailabilitySubscriptions(),
            fetchNotifications(),
          ]);
          setAvailabilitySubscriptions(
            subscriptionResponse.subscriptions.map((item) => item.yachtSlug)
          );
          setNotifications(notificationResponse.results);
          setUnreadNotifications(notificationResponse.unreadCount);
        }
        setSessionStatus('active');
      })
      .catch(() => setSessionStatus('error'));
    fetchBookings()
      .then((res) => {
        setBookings(res.results);
        setBookingsLoaded(true);
      })
      .catch(() => setBookingsLoaded(false));
  }, []);

  const visibleYachts = useMemo(() => {
    if (!shortlistOnly) return yachts;
    return yachts.filter((y) => favorites.includes(y.slug));
  }, [yachts, shortlistOnly, favorites]);

  const availableYachts = useMemo(() => {
    if (!bookingsLoaded) return null;
    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');
    const bookedSlugs = new Set(
      bookings
        .filter(
          (booking) =>
            booking.status === 'confirmed' &&
            booking.startDate <= today &&
            booking.endDate > today
        )
        .map((booking) => booking.yachtSlug)
    );
    return Math.max(0, fleetTotal - bookedSlugs.size);
  }, [bookings, bookingsLoaded, fleetTotal]);

  const handleToggleFavorite = async (slug: string) => {
    try {
      const res = await toggleFavorite(slug);
      setFavorites(res.favorites);
    } catch {
      setSessionStatus('error');
    }
  };

  const handleAuthenticated = async (user: AuthUser) => {
    setAccount(user);
    setShowAccountDialog(false);
    try {
      const [favoriteResponse, subscriptionResponse, notificationResponse] = await Promise.all([
        fetchFavorites(),
        fetchAvailabilitySubscriptions(),
        fetchNotifications(),
      ]);
      setFavorites(favoriteResponse.favorites);
      setAvailabilitySubscriptions(
        subscriptionResponse.subscriptions.map((item) => item.yachtSlug)
      );
      setNotifications(notificationResponse.results);
      setUnreadNotifications(notificationResponse.unreadCount);
    } catch (reason) {
      setSessionStatus('error');
    }
  };

  const handleLogout = async () => {
    try {
      await logoutAccount();
      await initializeSession();
      setAccount(null);
      setAvailabilitySubscriptions([]);
      setNotifications([]);
      setUnreadNotifications(0);
      setFavorites([]);
      setSessionStatus('active');
    } catch {
      setSessionStatus('error');
    }
  };

  const handleSubscriptionToggle = async (slug: string, subscribed: boolean) => {
    if (subscribed) {
      await unsubscribeFromAvailability(slug);
      setAvailabilitySubscriptions((current) => current.filter((item) => item !== slug));
      return;
    }
    const subscription = await subscribeToAvailability(slug);
    setAvailabilitySubscriptions((current) =>
      current.includes(slug) ? current : [...current, subscription.yachtSlug]
    );
  };

  const handleShowNotifications = async () => {
    try {
      const response = await fetchNotifications();
      setNotifications(response.results);
      setUnreadNotifications(response.unreadCount);
      setShowNotifications(true);
    } catch {
      setSessionStatus('error');
    }
  };

  const handleMarkNotificationRead = async (notificationId: number) => {
    try {
      await markNotificationRead(notificationId);
      setNotifications((current) =>
        current.map((item) =>
          item.id === notificationId ? { ...item, read: true } : item
        )
      );
      setUnreadNotifications((count) => Math.max(0, count - 1));
    } catch {
      setSessionStatus('error');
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
                Private Mediterranean yacht charters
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
                {health?.status === 'healthy' ? 'Fleet service online' : 'Checking service'}
              </span>
            </div>
            <div className="health-chip" aria-live="polite">
              <span
                className={`health-chip__dot ${
                  sessionStatus === 'active' ? '' : 'health-chip__dot--degraded'
                }`}
              />
              <span>
                {account
                  ? `Signed in as ${account.username}`
                  : sessionStatus === 'active'
                    ? 'Guest session active'
                  : sessionStatus === 'loading'
                    ? 'Starting guest session'
                    : 'Guest session unavailable'}
              </span>
            </div>

            {account ? (
              <>
                <button type="button" className="btn btn--ghost" onClick={handleShowNotifications}>
                  <Bell size={15} />
                  Notifications ({unreadNotifications})
                </button>
                <button type="button" className="btn btn--ghost" onClick={handleLogout}>
                  <LogOut size={15} />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    setAccountDialogMode('login');
                    setShowAccountDialog(true);
                  }}
                >
                  <LogIn size={15} />
                  Sign in
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    setAccountDialogMode('register');
                    setShowAccountDialog(true);
                  }}
                >
                  <UserPlus size={15} />
                  Register
                </button>
              </>
            )}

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
        <div className="hero__inner hero__inner--summary">
          <div className="hero__metrics">
            <div className="hero__metric-card">
              <span>Total yachts</span>
              <strong>{fleetTotal} yachts</strong>
            </div>
            <div className="hero__metric-card">
              <span>Available now</span>
              <strong>{availableYachts === null ? '—' : `${availableYachts} yachts`}</strong>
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
            Showing <strong>{visibleYachts.length}</strong> yachts
          </span>
          <span>Open a yacht to see local weather, sea conditions, and booking details</span>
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
            <p>Loading yachts and current availability...</p>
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
                isFavorite={favorites.includes(yacht.slug)}
                onSelect={setSelectedYacht}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </section>
        )}
      </main>

      <section className="yacht-map-section" aria-labelledby="yacht-map-title">
        <div className="yacht-map-section__intro">
          <div>
            <span className="eyebrow">Mediterranean ports</span>
            <h2 id="yacht-map-title">Explore yacht locations</h2>
          </div>
          <p>
            Markers show each yacht's listed home port, not live onboard GPS tracking.
            Select a marker to preview the yacht and open its details.
          </p>
        </div>
        {mapYachts.length > 0 ? (
          <YachtLocationsMap yachts={mapYachts} onSelect={setSelectedYacht} />
        ) : (
          <div className="yacht-map-section__unavailable" role="status">
            Yacht locations are temporarily unavailable.
          </div>
        )}
      </section>

      <footer className="site-footer">
        <div className="site-footer__inner">
          <span>
            Azure Helm &bull; Private Mediterranean yacht charters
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
          isAuthenticated={Boolean(account)}
          isFavorite={favorites.includes(selectedYacht.slug)}
          isAvailabilitySubscribed={availabilitySubscriptions.includes(selectedYacht.slug)}
          onClose={() => setSelectedYacht(null)}
          onToggleFavorite={handleToggleFavorite}
          onToggleAvailabilitySubscription={handleSubscriptionToggle}
          onRequestSignIn={() => {
            setAccountDialogMode('login');
            setShowAccountDialog(true);
          }}
          onBookingCreated={(booking) => setBookings((prev) => [booking, ...prev])}
        />
      )}

      <BookingsDrawer
        open={drawerOpen}
        bookings={bookings}
        onClose={() => setDrawerOpen(false)}
        onCancelBooking={handleCancelBooking}
      />
      {showAccountDialog && (
        <AccountDialog
          onClose={() => setShowAccountDialog(false)}
          onAuthenticated={handleAuthenticated}
          initialMode={accountDialogMode}
        />
      )}
      {showNotifications && (
        <NotificationsDrawer
          notifications={notifications}
          onClose={() => setShowNotifications(false)}
          onMarkRead={handleMarkNotificationRead}
        />
      )}
    </div>
  );
};

export default App;
