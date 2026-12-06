import React, { useEffect } from 'react';
import { Calendar, Trash2, X } from 'lucide-react';
import type { Booking } from '../types/yacht';
import { formatCurrencyEur } from '../utils/units';

interface BookingsDrawerProps {
  open: boolean;
  bookings: Booking[];
  onClose: () => void;
  onCancelBooking: (bookingId: string) => Promise<void>;
}

export const BookingsDrawer: React.FC<BookingsDrawerProps> = ({
  open,
  bookings,
  onClose,
  onCancelBooking,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label="Charter bookings" onClick={onClose}>
      <aside className="bookings-drawer" onClick={(e) => e.stopPropagation()}>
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
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="bookings-drawer__body">
          {bookings.length === 0 ? (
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
                    onClick={() => onCancelBooking(booking.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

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
