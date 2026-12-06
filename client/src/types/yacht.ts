export type UnitSystem = 'metric' | 'nautical';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface MarineTelemetry {
  waveHeightM: number | null;
  waveDirectionDeg: number | null;
  waveCardinal: string | null;
  wavePeriodS: number | null;
  swellHeightM: number | null;
  seaTemperatureC: number | null;
  oceanCurrentKmh: number | null;
}

export interface WeatherTelemetry {
  temperatureC: number | null;
  apparentTemperatureC: number | null;
  humidityPercent: number | null;
  windSpeedKmh: number | null;
  windSpeedKnots: number | null;
  windGustsKmh: number | null;
  windDirectionDeg: number | null;
  windCardinal: string | null;
  cloudCoverPercent: number | null;
  precipitationMm: number | null;
  weatherCode: number | null;
  condition: {
    label: string;
    icon: string;
  };
}

export interface SailingSuitability {
  score: number;
  rating: 'Ideal' | 'Moderate' | 'Rough' | 'Advisory';
  tone: 'optimal' | 'moderate' | 'caution' | 'advisory';
  summary: string;
}

export interface HourlyTelemetryPoint {
  time: string;
  waveHeightM: number | null;
  swellHeightM: number | null;
  seaTemperatureC: number | null;
  airTemperatureC: number | null;
  windSpeedKmh: number | null;
}

export interface YachtConditions {
  yachtSlug?: string;
  timezone?: string;
  fetchedAt: string;
  source: 'open-meteo-live' | 'unavailable';
  cacheStatus: 'redis-hit' | 'redis-miss' | 'upstream-error';
  error?: string;
  marine: MarineTelemetry | null;
  weather: WeatherTelemetry | null;
  suitability: SailingSuitability;
  hourly?: HourlyTelemetryPoint[];
}

export interface Yacht {
  slug: string;
  name: string;
  builder: string;
  model: string;
  category: string;
  year: number;
  lengthMeters: number;
  lengthFeet: number;
  beamMeters: number;
  draftMeters: number;
  cabins: number;
  guests: number;
  crew: number;
  cruisingSpeedKnots: number;
  maxSpeedKnots: number;
  dailyRateEur: number;
  homePort: string;
  region: string;
  coordinates: Coordinates;
  imageUrl: string;
  imageAttribution: string;
  tagline: string;
  description: string;
  highlights: string[];
  conditions?: YachtConditions;
}

export interface FleetResponse {
  count: number;
  totalFleet: number;
  categories: string[];
  results: Yacht[];
}

export interface Booking {
  id: string;
  yachtSlug: string;
  yachtName: string;
  homePort: string;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  guestsCount: number;
  startDate: string;
  endDate: string;
  days: number;
  skipperRequired: boolean;
  chefRequired: boolean;
  notes: string;
  pricing: {
    dailyRateEur: number;
    baseCharterEur: number;
    skipperFeeEur: number;
    chefFeeEur: number;
    totalEur: number;
  };
  status: string;
  createdAt: string;
}

export interface HealthResponse {
  status: 'healthy' | 'degraded';
  timestamp: string;
  dependencies: {
    redisNoSql: string;
    openMeteo: string;
  };
}
