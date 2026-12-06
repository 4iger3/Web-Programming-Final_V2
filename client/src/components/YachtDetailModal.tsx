import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getCountryCallingCode, isValidPhoneNumber, type CountryCode } from 'libphonenumber-js';
import {
  Anchor,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Heart,
  MapPin,
  RefreshCw,
  Thermometer,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import {
  createBooking,
  fetchYachtDetail,
  refreshYachtConditions,
} from '../api/client';
import type { Booking, UnitSystem, Yacht, YachtConditions } from '../types/yacht';
import { formatCurrencyEur, formatTemp, formatWind } from '../utils/units';
import { HourlyMarineChart } from './HourlyMarineChart';
import { GuestPhoneField } from './GuestPhoneField';

interface YachtDetailModalProps {
  yacht: Yacht;
  units: UnitSystem;
  isAuthenticated: boolean;
  isFavorite: boolean;
  isAvailabilitySubscribed: boolean;
  onClose: () => void;
  onToggleFavorite: (slug: string) => void;
  onToggleAvailabilitySubscription: (slug: string, subscribed: boolean) => Promise<void>;
  onRequestSignIn: () => void;
  onBookingCreated: (booking: Booking) => void;
}

function getDefaultDateOffset(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().split('T')[0];
}

/** Returns all gallery images for a yacht (main + extras if available) */
function getGalleryImages(yacht: Yacht): { src: string; alt: string }[] {
  const images: { src: string; alt: string }[] = [
    { src: yacht.imageUrl, alt: yacht.name },
  ];
  // Extra images follow the naming convention: <slug>-2.jpg, <slug>-3.jpg
  for (let i = 2; i <= 10; i++) {
    images.push({
      src: `/images/yachts/gallery/${yacht.slug}-${i}.jpg`,
      alt: `${yacht.name} — view ${i}`,
    });
  }
  return images;
}

/** Is this yacht category a superyacht (crew fully included)? */
function isSuperyacht(yacht: Yacht): boolean {
  return yacht.category.toLowerCase() === 'superyacht';
}

// ─── Gallery Carousel ──────────────────────────────────────────────────────

interface GalleryCarouselProps {
  images: { src: string; alt: string }[];
  onClose: () => void;
}

const GalleryCarousel: React.FC<GalleryCarouselProps> = ({ images, onClose }) => {
  const [current, setCurrent] = useState(0);
  const [direction, setDirection] = useState<'left' | 'right' | null>(null);
  const [animating, setAnimating] = useState(false);
  // Track which images failed to load — skip those
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const validImages = images.filter((_, i) => !failed.has(i));
  const validCurrent = Math.min(current, Math.max(0, validImages.length - 1));

  const navigate = (dir: 'left' | 'right') => {
    if (animating || validImages.length <= 1) return;
    setDirection(dir);
    setAnimating(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setCurrent((prev) => {
        const len = validImages.length;
        return dir === 'right' ? (prev + 1) % len : (prev - 1 + len) % len;
      });
      setAnimating(false);
      setDirection(null);
    }, 380);
  };

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') navigate('left');
      if (e.key === 'ArrowRight') navigate('right');
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  // Map original index → valid index for failed tracking
  const handleError = (originalIdx: number) => {
    setFailed((prev) => new Set([...prev, originalIdx]));
  };

  if (validImages.length === 0) return null;

  const slideClass = animating
    ? direction === 'right'
      ? 'gallery__slide--exit-left'
      : 'gallery__slide--exit-right'
    : 'gallery__slide--active';

  return (
    <div className="gallery">
      <div className="gallery__track">
        <img
          key={validImages[validCurrent].src}
          src={validImages[validCurrent].src}
          alt={validImages[validCurrent].alt}
          className={`gallery__img ${slideClass}`}
          onError={() => {
            // Find original index
            const origIdx = images.findIndex(img => img.src === validImages[validCurrent].src);
            if (origIdx >= 0) handleError(origIdx);
          }}
        />

        {validImages.length > 1 && (
          <>
            <button
              type="button"
              className="gallery__arrow gallery__arrow--left"
              aria-label="Previous photo"
              onClick={(e) => { e.stopPropagation(); navigate('left'); }}
            >
              <ChevronLeft size={28} />
            </button>
            <button
              type="button"
              className="gallery__arrow gallery__arrow--right"
              aria-label="Next photo"
              onClick={(e) => { e.stopPropagation(); navigate('right'); }}
            >
              <ChevronRight size={28} />
            </button>
          </>
        )}

        {/* Dot indicators */}
        {validImages.length > 1 && (
          <div className="gallery__dots">
            {validImages.map((_, i) => (
              <button
                key={i}
                type="button"
                className={`gallery__dot ${i === validCurrent ? 'gallery__dot--active' : ''}`}
                aria-label={`Go to photo ${i + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!animating) {
                    setDirection(i > validCurrent ? 'right' : 'left');
                    setAnimating(true);
                    if (timeoutRef.current) clearTimeout(timeoutRef.current);
                    timeoutRef.current = setTimeout(() => {
                      setCurrent(i);
                      setAnimating(false);
                      setDirection(null);
                    }, 380);
                  }
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Overlay info */}
      <div className="gallery__overlay">
        <span className="gallery__counter">
          {validCurrent + 1} / {validImages.length}
        </span>
      </div>

      <button
        type="button"
        className="yacht-modal__close"
        aria-label="Close yacht details modal"
        onClick={onClose}
      >
        <X size={20} />
      </button>
    </div>
  );
};

// ─── Main Modal ────────────────────────────────────────────────────────────

export const YachtDetailModal: React.FC<YachtDetailModalProps> = ({
  yacht,
  units,
  isAuthenticated,
  isFavorite,
  isAvailabilitySubscribed,
  onClose,
  onToggleFavorite,
  onToggleAvailabilitySubscription,
  onRequestSignIn,
  onBookingCreated,
}) => {
  const [conditions, setConditions] = useState<YachtConditions | undefined>(yacht.conditions);
  const [yachtBookings, setYachtBookings] = useState<Booking[]>([]);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(true);
  const [refreshingMeteo, setRefreshingMeteo] = useState<boolean>(false);

  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [phoneCountry, setPhoneCountry] = useState<CountryCode>('LV');
  const [guestPhone, setGuestPhone] = useState('');
  const [reservationOpen, setReservationOpen] = useState(false);
  const [reservationRequested, setReservationRequested] = useState(false);
  const [guestsCount, setGuestsCount] = useState<number>(Math.min(4, yacht.guests));
  const [startDate, setStartDate] = useState<string>(getDefaultDateOffset(2));
  const [endDate, setEndDate] = useState<string>(getDefaultDateOffset(5));
  const [skipperRequired, setSkipperRequired] = useState<boolean>(!isSuperyacht(yacht));
  const [chefRequired, setChefRequired] = useState<boolean>(false);
  const [notes, setNotes] = useState('');
  const [showWindForecast, setShowWindForecast] = useState(false);
  const windForecastButtonRef = useRef<HTMLButtonElement>(null);
  const currentConditionsButtonRef = useRef<HTMLButtonElement>(null);
  const focusFlipButtonRef = useRef<'wind' | 'conditions' | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [bookingFeedback, setBookingFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [availabilityFeedback, setAvailabilityFeedback] = useState<string | null>(null);
  const [availabilityBusy, setAvailabilityBusy] = useState(false);

  const galleryImages = useMemo(() => getGalleryImages(yacht), [yacht]);

  useEffect(() => {
    if (focusFlipButtonRef.current === null) return;
    const ref = focusFlipButtonRef.current === 'wind'
      ? currentConditionsButtonRef
      : windForecastButtonRef;
    ref.current?.focus();
    focusFlipButtonRef.current = null;
  }, [showWindForecast]);

  useEffect(() => {
    let active = true;
    setLoadingDetail(true);
    fetchYachtDetail(yacht.slug)
      .then((res) => {
        if (!active) return;
        setConditions(res.conditions);
        setYachtBookings(res.bookings);
      })
      .catch(() => {
        // Retain summary conditions passed from catalog card if detail call fails
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });

    return () => {
      active = false;
    };
  }, [yacht.slug]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (isAuthenticated && reservationRequested) {
      setReservationOpen(true);
      setReservationRequested(false);
    }
  }, [isAuthenticated, reservationRequested]);

  const charterEstimate = useMemo(() => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffMs = end.getTime() - start.getTime();
    const days = Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
    const base = days * yacht.dailyRateEur;
    const skipper = !isSuperyacht(yacht) && skipperRequired ? days * 350 : 0;
    const chef = !isSuperyacht(yacht) && chefRequired ? days * 200 : 0;
    return { days, base, skipper, chef, total: base + skipper + chef };
  }, [startDate, endDate, skipperRequired, chefRequired, yacht]);

  const internationalPhone = `+${getCountryCallingCode(phoneCountry)}${guestPhone.replace(/\D/g, '')}`;

  const handleRefreshTelemetry = async () => {
    setRefreshingMeteo(true);
    try {
      const fresh = await refreshYachtConditions(yacht.slug);
      setConditions(fresh);
    } finally {
      setRefreshingMeteo(false);
    }
  };

  const handleBookingSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBookingFeedback(null);
    if (!isAuthenticated) {
      setReservationRequested(true);
      onRequestSignIn();
      return;
    }
    if (!isValidPhoneNumber(internationalPhone)) {
      setBookingFeedback({
        type: 'error',
        message: 'Enter a valid phone number for the selected country.',
      });
      return;
    }
    setSubmitting(true);
    try {
      const created = await createBooking({
        yachtSlug: yacht.slug,
        guestName,
        guestEmail,
        guestPhone: internationalPhone,
        guestsCount,
        startDate,
        endDate,
        skipperRequired: !isSuperyacht(yacht) && skipperRequired,
        chefRequired: !isSuperyacht(yacht) && chefRequired,
        notes,
      });
      setYachtBookings((prev) => [created, ...prev]);
      onBookingCreated(created);
      setBookingFeedback({
        type: 'success',
        message: `Reservation ${created.id} confirmed and persisted in Redis NoSQL.`,
      });
      setGuestName('');
      setGuestEmail('');
      setGuestPhone('');
      setNotes('');
    } catch (err) {
      setBookingFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to submit booking.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReserveDates = () => {
    if (!isAuthenticated) {
      setReservationRequested(true);
      onRequestSignIn();
      return;
    }
    setReservationOpen(true);
  };

  const marine = conditions?.marine;
  const weather = conditions?.weather;
  const suitability = conditions?.suitability;
  const hasWindForecast = (conditions?.hourly?.filter((point) => point.windSpeedKmh !== null).length ?? 0) >= 2;
  const superyacht = isSuperyacht(yacht);
  const today = new Date().toISOString().slice(0, 10);
  const activeBooking = yachtBookings
    .filter(
      (booking) =>
        booking.status === 'confirmed' &&
        booking.startDate <= today &&
        booking.endDate > today
    )
    .sort((left, right) => right.endDate.localeCompare(left.endDate))[0];

  const handleAvailabilityToggle = async () => {
    if (!isAuthenticated) {
      onRequestSignIn();
      return;
    }
    setAvailabilityBusy(true);
    setAvailabilityFeedback(null);
    try {
      await onToggleAvailabilitySubscription(yacht.slug, isAvailabilitySubscribed);
      setAvailabilityFeedback(
        isAvailabilitySubscribed
          ? 'Availability notifications removed.'
          : `You will be notified by email and in the site. ${
              activeBooking ? `Expected release: ${activeBooking.endDate}.` : ''
            }`
      );
    } catch (reason) {
      setAvailabilityFeedback(
        reason instanceof Error ? reason.message : 'Unable to update notification subscription.'
      );
    } finally {
      setAvailabilityBusy(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="yacht-modal-title"
      onClick={onClose}
    >
      <div className="yacht-modal" onClick={(e) => e.stopPropagation()}>

        {/* ── Gallery carousel (replaces single hero image) ── */}
        <GalleryCarousel images={galleryImages} onClose={onClose} />

        {/* Hero overlay info (layered on top of gallery) */}
        <div className="yacht-modal__hero-info">
          <span className="eyebrow">{yacht.category} &bull; {yacht.region}</span>
          <h2 id="yacht-modal-title" className="yacht-modal__title">{yacht.name}</h2>
          <div className="yacht-modal__subtitle">
            <span><Anchor size={14} /> {yacht.homePort}</span>
            <span>
              <MapPin size={14} /> {yacht.coordinates.latitude.toFixed(4)}°N,{' '}
              {yacht.coordinates.longitude.toFixed(4)}°E
            </span>
            <span>{formatCurrencyEur(yacht.dailyRateEur)} / day</span>
            {superyacht && (
              <span className="badge badge--crew-included">
                ✦ Full crew included
              </span>
            )}
          </div>
        </div>

        <div className="yacht-modal__content">
          {/* Left Column: Description, Specs & Charter Booking */}
          <div className="yacht-modal__section">
            <div className="yacht-modal__section-title">
              <span>Vessel Overview &amp; Specifications</span>
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => onToggleFavorite(yacht.slug)}
              >
                <Heart size={15} fill={isFavorite ? '#fb7185' : 'none'} color={isFavorite ? '#fb7185' : 'currentColor'} />
                {isFavorite ? 'Shortlisted' : 'Shortlist'}
              </button>
            </div>

            <p className="yacht-modal__description">{yacht.description}</p>

            <section className="availability-alert" aria-label="Availability notifications">
              <div>
                <strong>Availability alerts</strong>
                <p>
                  {activeBooking
                    ? `This yacht is booked until ${activeBooking.endDate}. Get an alert when it is expected to be free and a reminder 3 days beforehand.`
                    : 'Registered users can subscribe to alerts when a yacht is currently booked.'}
                </p>
              </div>
              {activeBooking && (
                <button
                  type="button"
                  className="btn btn--outline"
                  disabled={availabilityBusy}
                  onClick={handleAvailabilityToggle}
                >
                  {availabilityBusy
                    ? 'Saving…'
                    : isAvailabilitySubscribed
                      ? 'Remove alert'
                      : isAuthenticated
                        ? 'Notify me'
                        : 'Sign in to get alerts'}
                </button>
              )}
              {availabilityFeedback && (
                <p className="availability-alert__feedback" role="status">
                  {availabilityFeedback}
                </p>
              )}
            </section>

            <div className="yacht-modal__specs-grid">
              <div className="yacht-modal__spec-box">
                <span>Length (LOA)</span>
                <strong>{yacht.lengthMeters} m ({yacht.lengthFeet} ft)</strong>
              </div>
              <div className="yacht-modal__spec-box">
                <span>Beam / Draft</span>
                <strong>{yacht.beamMeters} m / {yacht.draftMeters} m</strong>
              </div>
              <div className="yacht-modal__spec-box">
                <span>Guests / Cabins</span>
                <strong>{yacht.guests} / {yacht.cabins}</strong>
              </div>
              <div className="yacht-modal__spec-box">
                <span>Crew</span>
                {superyacht ? (
                  <strong className="crew-included-label">
                    {yacht.crew} crew — included in charter price
                  </strong>
                ) : (
                  <strong>{yacht.crew} crew</strong>
                )}
              </div>
              <div className="yacht-modal__spec-box">
                <span>Cruising / Max</span>
                <strong>{yacht.cruisingSpeedKnots} / {yacht.maxSpeedKnots} kn</strong>
              </div>
              <div className="yacht-modal__spec-box">
                <span>Builder / Year</span>
                <strong>{yacht.builder} ({yacht.year})</strong>
              </div>
            </div>

            <ul className="yacht-modal__highlights">
              {yacht.highlights.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={15} color="#0f9f6e" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="booking-entry">
              {!reservationOpen && (
                <button
                  type="button"
                  className="btn btn--primary booking-entry__button"
                  onClick={handleReserveDates}
                >
                  Reserve Yacht Dates
                </button>
              )}
              {!isAuthenticated && !reservationOpen && (
                <p className="booking-entry__hint">
                  Sign in or create an account to request a reservation.
                </p>
              )}
            </div>

            {/* Booking details are only available to authenticated users. */}
            {isAuthenticated && reservationOpen && (
            <form className="booking-card" onSubmit={handleBookingSubmit}>
              <div className="yacht-modal__section-title">
                <span>Instant Charter Reservation</span>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  Persisted in Redis NoSQL
                </span>
              </div>
              <button
                type="button"
                className="booking-card__close"
                onClick={() => setReservationOpen(false)}
              >
                Back to yacht details
              </button>

              <div className="booking-card__row">
                <div className="booking-card__field">
                  <label htmlFor="guest-name">Lead Guest Name</label>
                  <input
                    id="guest-name"
                    type="text"
                    required
                    minLength={2}
                    placeholder="e.g. Elena Rostova"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                  />
                </div>
                <div className="booking-card__field">
                  <label htmlFor="guest-email">Email</label>
                  <input
                    id="guest-email"
                    type="email"
                    required
                    placeholder="elena@example.com"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="booking-card__row booking-card__row--phone">
                <GuestPhoneField
                  country={phoneCountry}
                  nationalNumber={guestPhone}
                  onCountryChange={setPhoneCountry}
                  onNationalNumberChange={setGuestPhone}
                />
              </div>

              <div className="booking-card__row">
                <div className="booking-card__field">
                  <label htmlFor="start-date">Embarkation Date</label>
                  <input
                    id="start-date"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div className="booking-card__field">
                  <label htmlFor="end-date">Disembarkation Date</label>
                  <input
                    id="end-date"
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="booking-card__row">
                <div className="booking-card__field">
                  <label htmlFor="guests-count">Guests (max {yacht.guests})</label>
                  <input
                    id="guests-count"
                    type="number"
                    min={1}
                    max={yacht.guests}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(Number(e.target.value))}
                  />
                </div>
                <div className="booking-card__field">
                  <label htmlFor="charter-notes">Route / Preferences</label>
                  <input
                    id="charter-notes"
                    type="text"
                    placeholder="Sunset cove anchorage..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>

              {/* Skipper option — only for non-superyachts */}
              {!superyacht && (
                <label className="booking-card__checkbox">
                  <input
                    type="checkbox"
                    checked={skipperRequired}
                    onChange={(e) => setSkipperRequired(e.target.checked)}
                  />
                  Include licensed offshore skipper (+€350 / day)
                </label>
              )}

              {/* Superyacht: crew info banner */}
              {superyacht && (
                <div className="booking-card__crew-banner">
                  ✦ Full professional crew of {yacht.crew} is included in your charter rate.
                  Skipper, deckhands, steward/stewardess — all onboard.
                </div>
              )}

              {/* Chef option — not needed when a full professional crew is included */}
              {!superyacht && (
                <label className="booking-card__checkbox">
                  <input
                    type="checkbox"
                    checked={chefRequired}
                    onChange={(e) => setChefRequired(e.target.checked)}
                  />
                  Add private on-board chef (+€200 / day)
                </label>
              )}

              {/* Pricing summary */}
              <div className="booking-card__summary">
                <div>
                  <span>
                    Charter ({charterEstimate.days} {charterEstimate.days === 1 ? 'day' : 'days'})
                  </span>
                  <span>{formatCurrencyEur(charterEstimate.base)}</span>
                </div>
                {!superyacht && charterEstimate.skipper > 0 && (
                  <div>
                    <span>Skipper &amp; Harbour Brief</span>
                    <span>{formatCurrencyEur(charterEstimate.skipper)}</span>
                  </div>
                )}
                {!superyacht && charterEstimate.chef > 0 && (
                  <div>
                    <span>Private Chef</span>
                    <span>{formatCurrencyEur(charterEstimate.chef)}</span>
                  </div>
                )}
                <div className="booking-card__summary-total">
                  <span>Estimated Total</span>
                  <span>{formatCurrencyEur(charterEstimate.total)}</span>
                </div>
              </div>

              {bookingFeedback && (
                <div
                  className={`booking-card__alert booking-card__alert--${bookingFeedback.type}`}
                  role="status"
                >
                  {bookingFeedback.message}
                </div>
              )}

              <button
                type="submit"
                className="btn btn--primary"
                disabled={submitting || charterEstimate.days <= 0}
              >
                {submitting ? 'Confirming Reservation...' : 'Confirm Reservation'}
              </button>

              {yachtBookings.length > 0 && (
                <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                  Active reserved windows:{' '}
                  {yachtBookings.map((b) => `${b.startDate} → ${b.endDate}`).join(', ')}
                </div>
              )}
            </form>
            )}
          </div>

          {/* Right Column: Live Open-Meteo Marine & Weather Telemetry */}
          <div className="yacht-modal__section">
            <div className={`weather-flip-card${showWindForecast ? ' weather-flip-card--flipped' : ''}`}>
              <div className="weather-flip-card__inner">
                <section
                  className="weather-flip-card__face"
                  aria-label="Current marine and weather conditions"
                  aria-hidden={showWindForecast}
                  inert={showWindForecast}
                >
                  <div className="telemetry-panel">
                    <div className="telemetry-panel__header">
                      <div>
                        <h3 style={{ fontSize: '1rem' }}>Live Open-Meteo Telemetry</h3>
                        <div className="telemetry-panel__meta">
                          {conditions?.source === 'open-meteo-live'
                            ? `Marine + Weather API • ${conditions.cacheStatus}`
                            : 'Upstream fallback'}
                        </div>
                      </div>
                      <div className="weather-flip-card__actions">
                        <button
                          type="button"
                          className="btn btn--outline"
                          ref={windForecastButtonRef}
                          onClick={() => {
                            focusFlipButtonRef.current = 'wind';
                            setShowWindForecast(true);
                          }}
                          aria-label="Show wind forecast"
                        >
                          <Wind size={14} /> Wind Forecast
                        </button>
                        <button
                          type="button"
                          className="btn btn--outline"
                          onClick={handleRefreshTelemetry}
                          disabled={refreshingMeteo}
                        >
                          <RefreshCw size={14} className={refreshingMeteo ? 'spin' : ''} />
                          {refreshingMeteo ? 'Syncing...' : 'Refresh Live'}
                        </button>
                      </div>
                    </div>

                    {suitability && (
                      <div
                        style={{
                          padding: '12px',
                          borderRadius: '12px',
                          background: '#ffffff',
                          border: '1px solid #d7e1ee',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0b1f3a' }}>
                            Sailing Suitability Index
                          </span>
                          <span className={`suitability-badge--${suitability.tone}`}>
                            <Compass size={12} />
                            {suitability.rating} ({suitability.score}/100)
                          </span>
                        </div>
                        <p style={{ fontSize: '0.8rem', color: '#475569' }}>{suitability.summary}</p>
                      </div>
                    )}

                    <div className="telemetry-panel__grid">
                      <div className="telemetry-panel__metric">
                        <span><Waves size={13} /> Wave Height &amp; Period</span>
                        <strong>
                          {marine?.waveHeightM !== null && marine?.waveHeightM !== undefined
                            ? `${marine.waveHeightM.toFixed(2)} m`
                            : '—'}
                        </strong>
                        <small>
                          {marine?.wavePeriodS ? `${marine.wavePeriodS}s period` : 'Period —'}{' '}
                          {marine?.waveCardinal ? `• ${marine.waveCardinal}` : ''}
                        </small>
                      </div>

                      <div className="telemetry-panel__metric">
                        <span><Waves size={13} /> Sea Surface Temp</span>
                        <strong>{formatTemp(marine?.seaTemperatureC, units)}</strong>
                        <small>
                          Swell:{' '}
                          {marine?.swellHeightM !== null && marine?.swellHeightM !== undefined
                            ? `${marine.swellHeightM.toFixed(2)} m`
                            : '—'}
                        </small>
                      </div>

                      <div className="telemetry-panel__metric">
                        <span><Wind size={13} /> Wind &amp; Gusts</span>
                        <strong>{formatWind(weather?.windSpeedKmh, units)}</strong>
                        <small>
                          {weather?.windCardinal ?? '—'} • Gusts {formatWind(weather?.windGustsKmh, units)}
                        </small>
                      </div>

                      <div className="telemetry-panel__metric">
                        <span><Thermometer size={13} /> Local Air Weather</span>
                        <strong>{formatTemp(weather?.temperatureC, units)}</strong>
                        <small>
                          {weather?.condition.label ?? 'Unavailable'} • Humidity{' '}
                          {weather?.humidityPercent ?? '—'}%
                        </small>
                      </div>
                    </div>

                    {loadingDetail && !conditions?.hourly?.length && (
                      <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        Loading the next 72 hours of weather forecast...
                      </p>
                    )}

                    <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                      Attribution: {yacht.imageAttribution}. Marine &amp; atmospheric telemetry synced
                      via Open-Meteo Marine &amp; Forecast REST APIs.
                    </div>
                  </div>
                </section>

                <section
                  className="weather-flip-card__face weather-flip-card__face--back"
                  aria-label="Wind forecast"
                  aria-hidden={!showWindForecast}
                  inert={!showWindForecast}
                >
                  {hasWindForecast && conditions?.hourly && (
                    <HourlyMarineChart
                      hourly={conditions.hourly}
                      units={units}
                      timezone={conditions.timezone}
                      windOnly
                      onShowConditions={() => {
                        focusFlipButtonRef.current = 'conditions';
                        setShowWindForecast(false);
                      }}
                      backButtonRef={currentConditionsButtonRef}
                    />
                  )}
                  {!hasWindForecast && (
                    <div className="weather-flip-card__empty">
                      <p>
                        {loadingDetail
                          ? 'Loading the next 72 hours of wind forecast...'
                          : 'Wind forecast is unavailable.'}
                      </p>
                      <button
                        type="button"
                        className="btn btn--outline"
                        ref={currentConditionsButtonRef}
                        onClick={() => {
                          focusFlipButtonRef.current = 'conditions';
                          setShowWindForecast(false);
                        }}
                        aria-label="Show current conditions"
                      >
                        <ChevronLeft size={14} /> Current Conditions
                      </button>
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
