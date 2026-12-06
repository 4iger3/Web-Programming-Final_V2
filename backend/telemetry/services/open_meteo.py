"""
Open-Meteo Marine & Atmospheric Weather aggregation service.

Fetches real-time marine data (wave height, swell, wave period, sea surface
temperature, ocean current velocity) and local atmospheric weather data
(air temperature, wind speed/gusts/direction, humidity, cloud cover, visibility,
WMO weather code) concurrently for a yacht's mooring coordinates, computes a
Sailing Suitability Index, and caches results in Redis.
"""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import logging
from typing import Any, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.conf import settings
import requests

from core.repositories import RedisCharterStore, get_store

logger = logging.getLogger("azure_helm.telemetry")

WMO_WEATHER_LABELS: dict[int, tuple[str, str]] = {
    0: ("Clear Sky", "sun"),
    1: ("Mainly Clear", "sun"),
    2: ("Partly Cloudy", "cloud-sun"),
    3: ("Overcast", "cloud"),
    45: ("Coastal Fog", "cloud-fog"),
    48: ("Rime Fog", "cloud-fog"),
    51: ("Light Drizzle", "cloud-drizzle"),
    53: ("Moderate Drizzle", "cloud-drizzle"),
    55: ("Dense Drizzle", "cloud-drizzle"),
    61: ("Slight Rain", "cloud-rain"),
    63: ("Moderate Rain", "cloud-rain"),
    65: ("Heavy Rain", "cloud-rain"),
    71: ("Light Snow", "snowflake"),
    80: ("Rain Showers", "cloud-rain"),
    81: ("Moderate Showers", "cloud-rain"),
    82: ("Violent Showers", "cloud-lightning"),
    95: ("Thunderstorm", "cloud-lightning"),
    96: ("Thunderstorm with Hail", "cloud-lightning"),
}

CARDINAL_DIRECTIONS = (
    "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
    "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
)


def degrees_to_cardinal(degrees: Optional[float]) -> Optional[str]:
    """Convert meteorological compass degrees (0-360) into a 16-point cardinal label."""
    if degrees is None:
        return None
    idx = round((degrees % 360) / 22.5) % 16
    return CARDINAL_DIRECTIONS[idx]


def describe_wmo_code(code: Optional[int]) -> dict[str, str]:
    """Map WMO weather code to human-readable label and semantic icon key."""
    if code is None:
        return {"label": "Unavailable", "icon": "cloud"}
    label, icon = WMO_WEATHER_LABELS.get(int(code), ("Variable Conditions", "cloud-sun"))
    return {"label": label, "icon": icon}


def compute_sailing_suitability(
    wave_height_m: Optional[float],
    wind_speed_kmh: Optional[float],
    wind_gusts_kmh: Optional[float],
    weather_code: Optional[int],
) -> dict[str, Any]:
    """
    Compute a 0-100 Sailing Suitability Score and operational status badge.

    Evaluates wave height, sustained wind speed, gusts, and severe weather codes
    to give charter guests and skippers an immediate go/caution indicator.
    """
    score = 100
    wave = wave_height_m if wave_height_m is not None else 0.5
    wind = wind_speed_kmh if wind_speed_kmh is not None else 15.0
    gust = wind_gusts_kmh if wind_gusts_kmh is not None else wind

    # Penalize choppy or heavy seas
    if wave > 0.6:
        score -= int((wave - 0.6) * 28)
    # Penalize high winds (ideal cruising around 10-25 km/h)
    if wind > 28:
        score -= int((wind - 28) * 1.6)
    elif wind < 6:
        score -= 4  # Calm motoring, low sail breeze
    # Penalize strong gusts
    if gust > 40:
        score -= int((gust - 40) * 1.1)
    # Penalize precipitation/thunderstorms
    if weather_code is not None and int(weather_code) >= 80:
        score -= 22
    elif weather_code is not None and int(weather_code) >= 51:
        score -= 10

    score = max(10, min(100, score))

    if score >= 80:
        return {
            "score": score,
            "rating": "Ideal",
            "tone": "optimal",
            "summary": "Calm seas and comfortable breeze for open-water cruising.",
        }
    if score >= 58:
        return {
            "score": score,
            "rating": "Moderate",
            "tone": "moderate",
            "summary": "Light-to-moderate swell; enjoyable passage with standard watchkeeping.",
        }
    if score >= 35:
        return {
            "score": score,
            "rating": "Rough",
            "tone": "caution",
            "summary": "Elevated waves or brisk gusts; sheltered coastal routes advised.",
        }
    return {
        "score": score,
        "rating": "Advisory",
        "tone": "advisory",
        "summary": "Challenging marine conditions; skipper review required prior to departure.",
    }


def _fetch_json(url: str, params: dict[str, Any], timeout: float) -> dict[str, Any]:
    """Perform an HTTP GET request against an Open-Meteo endpoint."""
    response = requests.get(url, params=params, timeout=timeout)
    response.raise_for_status()
    return response.json()


def _build_hourly_series(
    marine_hourly: dict[str, Any],
    weather_hourly: dict[str, Any],
    limit: int = 72,
    start_time: datetime | None = None,
) -> list[dict[str, Any]]:
    """Merge marine and atmospheric hourly arrays into aligned timeline points."""
    times = weather_hourly.get("time") or marine_hourly.get("time") or []
    wave_heights = marine_hourly.get("wave_height") or []
    swell_heights = marine_hourly.get("swell_wave_height") or []
    sea_temps = marine_hourly.get("sea_surface_temperature") or []
    air_temps = weather_hourly.get("temperature_2m") or []
    wind_speeds = weather_hourly.get("wind_speed_10m") or []

    series: list[dict[str, Any]] = []
    start_local = start_time.replace(tzinfo=None) if start_time else None
    for idx, timestamp in enumerate(times):
        if start_local:
            try:
                point_local = datetime.fromisoformat(timestamp).replace(tzinfo=None)
            except (TypeError, ValueError):
                continue
            if point_local < start_local:
                continue

        series.append(
            {
                "time": timestamp,
                "waveHeightM": wave_heights[idx] if idx < len(wave_heights) else None,
                "swellHeightM": swell_heights[idx] if idx < len(swell_heights) else None,
                "seaTemperatureC": sea_temps[idx] if idx < len(sea_temps) else None,
                "airTemperatureC": air_temps[idx] if idx < len(air_temps) else None,
                "windSpeedKmh": wind_speeds[idx] if idx < len(wind_speeds) else None,
            }
        )
        if len(series) >= limit:
            break
    return series


def fetch_open_meteo_conditions(
    yacht: dict[str, Any],
    force_refresh: bool = False,
    store: Optional[RedisCharterStore] = None,
) -> dict[str, Any]:
    """
    Fetch merged Open-Meteo Marine + Forecast telemetry for a yacht's location.

    Uses Redis TTL caching to stay fast and resilient against upstream rate limits.
    """
    repo = store or get_store()
    slug = yacht["slug"]

    if not force_refresh:
        cached = repo.get_cached_telemetry(slug)
        if cached is not None:
            cached["cacheStatus"] = "redis-hit"
            return cached

    lat = yacht["coordinates"]["latitude"]
    lon = yacht["coordinates"]["longitude"]
    timeout = settings.OPEN_METEO_TIMEOUT_SECONDS

    marine_params = {
        "latitude": lat,
        "longitude": lon,
        "current": (
            "wave_height,wave_direction,wave_period,"
            "swell_wave_height,sea_surface_temperature,ocean_current_velocity"
        ),
        "hourly": "wave_height,swell_wave_height,sea_surface_temperature",
        "forecast_days": 4,
        "timezone": "auto",
    }
    weather_params = {
        "latitude": lat,
        "longitude": lon,
        "current": (
            "temperature_2m,apparent_temperature,relative_humidity_2m,"
            "wind_speed_10m,wind_direction_10m,wind_gusts_10m,"
            "weather_code,cloud_cover,precipitation"
        ),
        "hourly": "temperature_2m,wind_speed_10m",
        "forecast_days": 4,
        "timezone": "auto",
    }

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            marine_future = executor.submit(
                _fetch_json, settings.OPEN_METEO_MARINE_URL, marine_params, timeout
            )
            weather_future = executor.submit(
                _fetch_json, settings.OPEN_METEO_WEATHER_URL, weather_params, timeout
            )
            marine_data = marine_future.result()
            weather_data = weather_future.result()
    except requests.RequestException as exc:
        logger.warning("Open-Meteo upstream error for %s: %s", slug, exc)
        return {
            "yachtSlug": slug,
            "coordinates": yacht["coordinates"],
            "timezone": "UTC",
            "fetchedAt": datetime.now(timezone.utc).isoformat(),
            "source": "unavailable",
            "cacheStatus": "upstream-error",
            "error": "Live Open-Meteo telemetry temporarily unreachable.",
            "marine": None,
            "weather": None,
            "suitability": compute_sailing_suitability(None, None, None, None),
            "hourly": [],
        }

    marine_cur = marine_data.get("current", {})
    weather_cur = weather_data.get("current", {})
    try:
        forecast_timezone = ZoneInfo(weather_data.get("timezone", "UTC"))
    except (TypeError, ValueError, ZoneInfoNotFoundError):
        forecast_timezone = timezone.utc
    forecast_start = datetime.now(forecast_timezone).replace(
        minute=0, second=0, microsecond=0
    )

    wave_height = marine_cur.get("wave_height")
    wave_dir = marine_cur.get("wave_direction")
    wind_speed = weather_cur.get("wind_speed_10m")
    wind_dir = weather_cur.get("wind_direction_10m")
    wind_gusts = weather_cur.get("wind_gusts_10m")
    weather_code = weather_cur.get("weather_code")

    payload: dict[str, Any] = {
        "yachtSlug": slug,
        "coordinates": {
            "latitude": marine_data.get("latitude", lat),
            "longitude": marine_data.get("longitude", lon),
        },
        "timezone": weather_data.get("timezone", "UTC"),
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "source": "open-meteo-live",
        "cacheStatus": "redis-miss",
        "marine": {
            "waveHeightM": wave_height,
            "waveDirectionDeg": wave_dir,
            "waveCardinal": degrees_to_cardinal(wave_dir),
            "wavePeriodS": marine_cur.get("wave_period"),
            "swellHeightM": marine_cur.get("swell_wave_height"),
            "seaTemperatureC": marine_cur.get("sea_surface_temperature"),
            "oceanCurrentKmh": marine_cur.get("ocean_current_velocity"),
        },
        "weather": {
            "temperatureC": weather_cur.get("temperature_2m"),
            "apparentTemperatureC": weather_cur.get("apparent_temperature"),
            "humidityPercent": weather_cur.get("relative_humidity_2m"),
            "windSpeedKmh": wind_speed,
            "windSpeedKnots": round(wind_speed * 0.539957, 1) if wind_speed is not None else None,
            "windGustsKmh": wind_gusts,
            "windDirectionDeg": wind_dir,
            "windCardinal": degrees_to_cardinal(wind_dir),
            "cloudCoverPercent": weather_cur.get("cloud_cover"),
            "precipitationMm": weather_cur.get("precipitation"),
            "weatherCode": weather_code,
            "condition": describe_wmo_code(weather_code),
        },
        "suitability": compute_sailing_suitability(
            wave_height, wind_speed, wind_gusts, weather_code
        ),
        "hourly": _build_hourly_series(
            marine_data.get("hourly", {}),
            weather_data.get("hourly", {}),
            limit=72,
            start_time=forecast_start,
        ),
    }

    repo.set_cached_telemetry(slug, payload)
    return payload
