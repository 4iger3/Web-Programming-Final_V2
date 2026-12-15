import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Booking } from '../types/yacht';
import { BookingsDrawer } from './BookingsDrawer';

const BOOKING: Booking = {
  id: 'AH-12345678',
  yachtSlug: 'azimut-98-enigma',
  yachtName: 'Azimut 98 Leonardo',
  homePort: 'Monaco',
  guestName: 'Elena',
  guestEmail: 'elena@example.com',
  guestPhone: '+37129123456',
  guestsCount: 2,
  startDate: '2027-01-10',
  endDate: '2027-01-13',
  days: 3,
  skipperRequired: true,
  chefRequired: false,
  notes: '',
  pricing: {
    dailyRateEur: 9800,
    baseCharterEur: 29400,
    skipperFeeEur: 1050,
    chefFeeEur: 0,
    totalEur: 30450,
  },
  status: 'confirmed',
  createdAt: '2026-12-10T09:00:00Z',
};

function renderDrawer(onCancelBooking: (bookingId: string) => Promise<void>) {
  return render(
    <BookingsDrawer
      open
      bookings={[BOOKING]}
      loadStatus="ready"
      onClose={vi.fn()}
      onCancelBooking={onCancelBooking}
      onRetry={vi.fn()}
    />
  );
}

describe('BookingsDrawer cancellation', () => {
  it('requires explicit confirmation and allows keeping the reservation', () => {
    const onCancelBooking = vi.fn().mockResolvedValue(undefined);
    renderDrawer(onCancelBooking);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel reservation AH-12345678' }));
    expect(screen.getByText('Cancel this reservation? This action cannot be undone.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Keep reservation' }));
    expect(screen.queryByText('Cancel this reservation? This action cannot be undone.')).toBeNull();
    expect(onCancelBooking).not.toHaveBeenCalled();
  });

  it('shows the server error when cancellation fails', async () => {
    const onCancelBooking = vi.fn().mockRejectedValue(new Error('Reservation is already cancelled.'));
    renderDrawer(onCancelBooking);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel reservation AH-12345678' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Reservation is already cancelled.');
    await waitFor(() => expect(onCancelBooking).toHaveBeenCalledOnce());
  });
});
