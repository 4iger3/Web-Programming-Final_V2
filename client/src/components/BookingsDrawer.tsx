import React, { useRef, useState } from 'react';
import { Calendar, Trash2, X } from 'lucide-react';
import type { Booking } from '../types/yacht';
import { formatCurrencyEur } from '../utils/units';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface BookingsDrawerProps {
  open: boolean;
  bookings: Booking[];
  loadStatus: 'loading' | 'ready' | 'error';
  onClose: () => void;
  onCancelBooking: (bookingId: string) => Promise<void>;
  onRetry: () => void;
}

export const BookingsDrawer: React.FC<BookingsDrawerProps> = ({
  open,
  bookings,
  loadStatus,
  onClose,
  onCancelBooking,
  onRetry,
}) => {
  const drawerRef = useRef<HTMLElement>(null);
  const [pendingCancelId, setPendingCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelSuccess, setCancelSuccess] = useState<string | null>(null);

  useDialogFocus(drawerRef, open, cancellingId ? undefined : onClose);

  if (!open) return null;

  const confirmCancellation = async (bookingId: string) => {
    setCancelError(null);
    setCancelSuccess(null);
    setCancellingId(bookingId);
    try {
      await onCancelBooking(bookingId);
      setPendingCancelId(null);
      setCancelSuccess('Reservation cancelled.');
    } catch (reason) {
      setCancelError(reason instanceof Error ? reason.message : 'Unable to cancel this reservation. Please try again.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div
      className="drawer-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !cancellingId) onClose();
      }}
    >
      <aside
        ref={drawerRef}
        className="bookings-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Charter bookings"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bookings-drawer__header">
          <div>
            <h2 style={{ fontSize: '1.15rem' }}>Active Charter Reservations</h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
              Stored &amp; indexed in Redis NoSQL
            </p>
          </div>
          <button
            type="button"
            className="btn btn--outline"
            aria-label="Close bookings drawer"
            disabled={Boolean(cancellingId)}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="bookings-drawer__body">
          {cancelSuccess && <p role="status">{cancelSuccess}</p>}
          {loadStatus === 'loading' ? (
            <p role="status">Loading reservations…</p>
          ) : loadStatus === 'error' ? (
            <div className="empty-state" role="alert">
              <p>Reservations could not be loaded.</p>
              <button type="button" className="btn btn--outline" onClick={onRetry}>
                Retry loading
              </button>
            </div>
          ) : bookings.length === 0 ? (
            <div className="empty-state">
              <Calendar size={28} color="#64748b" />
              <p>No active reservations yet. Click any yacht card to book charter dates.</p>
            </div>
          ) : (
            bookings.map((booking) => (
              <div key={booking.id} className="bookings-drawer__item">
                <div className="bookings-drawer__item-top">
                  <div>
                    <span className="bookings-drawer__code">{booking.id}</span>
                    <h3 style={{ fontSize: '1rem', marginTop: '2px' }}>{booking.yachtName}</h3>
                  </div>
                  <button
                    type="button"
                    className="btn btn--danger-ghost"
                    aria-label={`Cancel reservation ${booking.id}`}
                    disabled={Boolean(cancellingId)}
                    onClick={() => {
                      setCancelError(null);
                      setCancelSuccess(null);
                      setPendingCancelId(booking.id);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                {pendingCancelId === booking.id && (
                  <div className="booking-cancel-confirm" role="group" aria-label={`Confirm cancellation of ${booking.id}`}>
                    <p>Cancel this reservation? This action cannot be undone.</p>
                    <div>
                      <button
                        type="button"
                        className="btn btn--danger-ghost"
                        disabled={cancellingId === booking.id}
                        onClick={() => void confirmCancellation(booking.id)}
                      >
                        {cancellingId === booking.id ? 'Cancelling…' : 'Confirm cancellation'}
                      </button>
                      <button
                        type="button"
                        className="btn btn--outline"
                        disabled={cancellingId === booking.id}
                        onClick={() => setPendingCancelId(null)}
                      >
                        Keep reservation
                      </button>
                    </div>
                  </div>
                )}
                {cancelError && pendingCancelId === booking.id && (
                  <p className="drawer-error" role="alert">
                    {cancelError} Try again or keep the reservation.
                  </p>
                )}

                <div style={{ fontSize: '0.82rem', color: '#475569' }}>
                  <strong>{booking.guestName}</strong> &bull; {booking.guestsCount} guests &bull;{' '}
                  {booking.homePort}
                </div>
                {booking.guestPhone && (
                  <div style={{ fontSize: '0.82rem', color: '#475569' }}>
                    Phone: {booking.guestPhone}
                  </div>
                )}
                <div style={{ fontSize: '0.82rem', color: '#0b1f3a', fontWeight: 600 }}>
                  {booking.startDate} → {booking.endDate} ({booking.days} days) &bull;{' '}
                  {formatCurrencyEur(booking.pricing.totalEur)}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
