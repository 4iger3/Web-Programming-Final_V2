import type {
  Booking,
  FleetResponse,
  HealthResponse,
  Yacht,
  YachtConditions,
} from '../types/yacht';

const API_BASE = '/api/v1';

async function getCsrfToken(): Promise<string> {
  const response = await fetch(`${API_BASE}/auth/csrf/`, {
    credentials: 'same-origin',
  });
  if (!response.ok) {
    throw new Error(`Unable to initialize request security (${response.status})`);
  }
  const payload = (await response.json()) as { csrfToken: string };
  return payload.csrfToken;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const method = init?.method?.toUpperCase() ?? 'GET';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)) {
    headers['X-CSRFToken'] = await getCsrfToken();
  }
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'same-origin',
    headers,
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

export interface AuthUser {
  id: number;
  username: string;
  email: string;
}

export interface UserNotification {
  id: number;
  kind: 'three_day_reminder' | 'available';
  title: string;
  message: string;
  scheduledFor: string;
  read: boolean;
}

export function fetchCurrentUser(): Promise<{
  authenticated: boolean;
  user: AuthUser | null;
}> {
  return requestJson('/auth/me/');
}

export function registerAccount(input: {
  username: string;
  email: string;
  password: string;
}): Promise<{ user: AuthUser }> {
  return requestJson('/auth/register/', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function loginAccount(input: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser }> {
  return requestJson('/auth/login/', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function logoutAccount(): Promise<void> {
  return requestJson('/auth/logout/', { method: 'POST' });
}

export function fetchNotifications(): Promise<{
  results: UserNotification[];
  unreadCount: number;
}> {
  return requestJson('/notifications/');
}

export function markNotificationRead(notificationId: number): Promise<{ read: boolean }> {
  return requestJson(`/notifications/${notificationId}/read/`, { method: 'POST' });
}

export function fetchAvailabilitySubscriptions(): Promise<{
  subscriptions: { yachtSlug: string; yachtName: string; releaseDate: string }[];
}> {
  return requestJson('/notifications/subscriptions/');
}

export function subscribeToAvailability(yachtSlug: string): Promise<{
  yachtSlug: string;
  yachtName: string;
  releaseDate: string;
  created: boolean;
}> {
  return requestJson('/notifications/subscriptions/', {
    method: 'POST',
    body: JSON.stringify({ yachtSlug }),
  });
}

export function unsubscribeFromAvailability(yachtSlug: string): Promise<void> {
  return requestJson(`/notifications/subscriptions/?yachtSlug=${encodeURIComponent(yachtSlug)}`, {
    method: 'DELETE',
  });
}

export interface FleetQueryParams {
  category?: string;
  minGuests?: number;
  maxPrice?: number;
  search?: string;
  sort?: string;
  includeConditions?: boolean;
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
  if (params.includeConditions === false) {
    searchParams.set('includeConditions', 'false');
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

export function initializeSession(): Promise<{
  authenticated: boolean;
  sessionType: 'anonymous' | 'account';
}> {
  return requestJson('/session/');
}

export function fetchFavorites(): Promise<{ favorites: string[] }> {
  return requestJson('/favorites/');
}

export function toggleFavorite(yachtSlug: string): Promise<{
  isFavorite: boolean;
  favorites: string[];
}> {
  return requestJson('/favorites/toggle/', {
    method: 'POST',
    body: JSON.stringify({ yachtSlug }),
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
  guestPhone: string;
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
