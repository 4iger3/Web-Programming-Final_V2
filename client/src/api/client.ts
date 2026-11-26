import type {
  Booking,
  FleetResponse,
  HealthResponse,
  Yacht,
  YachtConditions,
} from '../types/yacht';

const API_BASE = '/api/v1';

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail =
      payload?.detail ||
      payload?.error?.details?.detail ||
      (typeof payload?.error?.details === 'object'
        ? Object.values(payload.error.details).flat().join(' ')
        : null) ||
      `Request failed (${response.status})`;
    throw new Error(String(detail));
  }
  return payload as T;
}

export interface FleetQueryParams {
  category?: string;
  minGuests?: number;
  maxPrice?: number;
  search?: string;
  sort?: string;
}

export function fetchFleet(params: FleetQueryParams = {}): Promise<FleetResponse> {
  const searchParams = new URLSearchParams();
  if (params.category && params.category !== 'All') {
    searchParams.set('category', params.category);
  }
  if (params.minGuests && params.minGuests > 0) {
    searchParams.set('minGuests', String(params.minGuests));
  }
  if (params.maxPrice && params.maxPrice > 0) {
    searchParams.set('maxPrice', String(params.maxPrice));
  }
  if (params.search?.trim()) {
    searchParams.set('search', params.search.trim());
  }
  if (params.sort && params.sort !== 'default') {
    searchParams.set('sort', params.sort);
  }

  const qs = searchParams.toString();
  return requestJson<FleetResponse>(`/yachts/${qs ? `?${qs}` : ''}`);
}

export function fetchYachtDetail(slug: string): Promise<{
  yacht: Yacht;
  conditions: YachtConditions;
  bookings: Booking[];
}> {
  return requestJson(`/yachts/${slug}/`);
}

export function refreshYachtConditions(slug: string): Promise<YachtConditions> {
  return requestJson<YachtConditions>(`/yachts/${slug}/conditions/?refresh=true`);
}

export function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/health/');
}

export function fetchFavorites(clientId: string): Promise<{ favorites: string[] }> {
  return requestJson(`/favorites/?clientId=${encodeURIComponent(clientId)}`);
}

export function toggleFavorite(
  clientId: string,
  yachtSlug: string
): Promise<{ isFavorite: boolean; favorites: string[] }> {
  return requestJson('/favorites/toggle/', {
    method: 'POST',
    body: JSON.stringify({ clientId, yachtSlug }),
  });
}

export function fetchBookings(yachtSlug?: string): Promise<{ results: Booking[] }> {
  const qs = yachtSlug ? `?yachtSlug=${encodeURIComponent(yachtSlug)}` : '';
  return requestJson(`/bookings/${qs}`);
}

export interface CreateBookingInput {
  yachtSlug: string;
  guestName: string;
  guestEmail: string;
  guestsCount: number;
  startDate: string;
  endDate: string;
  skipperRequired: boolean;
  chefRequired: boolean;
  notes?: string;
}

export function createBooking(input: CreateBookingInput): Promise<Booking> {
  return requestJson<Booking>('/bookings/', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function cancelBooking(bookingId: string): Promise<{ deleted: boolean; id: string }> {
  return requestJson(`/bookings/${encodeURIComponent(bookingId)}/`, {
    method: 'DELETE',
  });
}
