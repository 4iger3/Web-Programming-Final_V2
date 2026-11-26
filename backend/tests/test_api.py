"""Unit and integration tests for Azure Helm Django REST API, Redis store, and Open-Meteo."""
from __future__ import annotations

from datetime import date, timedelta
import json
from typing import Any
from unittest.mock import patch

import pytest
from rest_framework.test import APIClient

from core.repositories.redis_store import RedisCharterStore
from telemetry.services.open_meteo import (
    compute_sailing_suitability,
    degrees_to_cardinal,
    fetch_open_meteo_conditions,
)
from yachts.data import SEED_YACHTS


class InMemoryFakeRedis:
    """Lightweight Redis-compatible fake for deterministic isolated unit tests."""

    def __init__(self) -> None:
        self.kv: dict[str, str] = {}
        self.sets: dict[str, set[str]] = {}

    def ping(self) -> bool:
        return True

    def get(self, key: str):
        return self.kv.get(key)

    def mget(self, keys: list[str]):
        return [self.kv.get(k) for k in keys]

    def set(self, key: str, value: str) -> None:
        self.kv[key] = value

    def setex(self, key: str, _ttl: int, value: str) -> None:
        self.kv[key] = value

    def delete(self, key: str) -> None:
        self.kv.pop(key, None)

    def sadd(self, key: str, value: str) -> None:
        self.sets.setdefault(key, set()).add(value)

    def srem(self, key: str, value: str) -> None:
        self.sets.get(key, set()).discard(value)

    def smembers(self, key: str) -> set[str]:
        return set(self.sets.get(key, set()))

    def sismember(self, key: str, value: str) -> bool:
        return value in self.sets.get(key, set())

    def pipeline(self):
        return _FakePipeline(self)


class _FakePipeline:
    def __init__(self, backend: InMemoryFakeRedis) -> None:
        self._backend = backend
        self._ops: list[Any] = []

    def set(self, key: str, value: str) -> None:
        self._ops.append(lambda: self._backend.set(key, value))

    def delete(self, key: str) -> None:
        self._ops.append(lambda: self._backend.delete(key))

    def sadd(self, key: str, value: str) -> None:
        self._ops.append(lambda: self._backend.sadd(key, value))

    def srem(self, key: str, value: str) -> None:
        self._ops.append(lambda: self._backend.srem(key, value))

    def execute(self) -> None:
        for op in self._ops:
            op()


@pytest.fixture()
def fake_store() -> RedisCharterStore:
    """Provide a seeded RedisCharterStore backed by InMemoryFakeRedis."""
    store = RedisCharterStore(client=InMemoryFakeRedis())  # type: ignore[arg-type]
    for yacht in SEED_YACHTS:
        store.upsert_yacht(yacht)
    return store


def _mock_open_meteo_response(url: str, params: dict[str, Any], timeout: float) -> dict[str, Any]:
    if "marine" in url:
        return {
            "latitude": params["latitude"],
            "longitude": params["longitude"],
            "current": {
                "wave_height": 0.45,
                "wave_direction": 180,
                "wave_period": 4.2,
                "swell_wave_height": 0.3,
                "sea_surface_temperature": 21.4,
                "ocean_current_velocity": 0.6,
            },
            "hourly": {
                "time": ["2026-11-25T00:00", "2026-11-25T01:00"],
                "wave_height": [0.45, 0.5],
                "swell_wave_height": [0.3, 0.32],
                "sea_surface_temperature": [21.4, 21.3],
            },
        }
    return {
        "latitude": params["latitude"],
        "longitude": params["longitude"],
        "timezone": "Europe/Monaco",
        "current": {
            "temperature_2m": 19.5,
            "apparent_temperature": 19.0,
            "relative_humidity_2m": 64,
            "wind_speed_10m": 14.0,
            "wind_direction_10m": 135,
            "wind_gusts_10m": 18.0,
            "weather_code": 1,
            "cloud_cover": 15,
            "precipitation": 0.0,
        },
        "hourly": {
            "time": ["2026-11-25T00:00", "2026-11-25T01:00"],
            "temperature_2m": [19.5, 19.2],
            "wind_speed_10m": [14.0, 15.0],
        },
    }


def test_degrees_to_cardinal_conversion() -> None:
    assert degrees_to_cardinal(0) == "N"
    assert degrees_to_cardinal(90) == "E"
    assert degrees_to_cardinal(225) == "SW"
    assert degrees_to_cardinal(None) is None


def test_sailing_suitability_scoring() -> None:
    optimal = compute_sailing_suitability(0.3, 14.0, 18.0, 0)
    assert optimal["rating"] == "Ideal"
    assert optimal["score"] >= 80

    rough = compute_sailing_suitability(2.4, 48.0, 62.0, 95)
    assert rough["rating"] in ("Rough", "Advisory")
    assert rough["score"] < 55


def test_open_meteo_aggregation_and_redis_cache(fake_store: RedisCharterStore) -> None:
    yacht = fake_store.get_yacht("azimut-98-enigma")
    assert yacht is not None

    with patch("telemetry.services.open_meteo._fetch_json", side_effect=_mock_open_meteo_response) as mock_get:
        first = fetch_open_meteo_conditions(yacht, store=fake_store)
        assert first["source"] == "open-meteo-live"
        assert first["cacheStatus"] == "redis-miss"
        assert first["marine"]["seaTemperatureC"] == 21.4
        assert first["weather"]["windCardinal"] == "SE"
        assert mock_get.call_count == 2

        second = fetch_open_meteo_conditions(yacht, store=fake_store)
        assert second["cacheStatus"] == "redis-hit"
        assert mock_get.call_count == 2  # Served from Redis cache without HTTP call


def test_rest_yachts_list_and_detail(fake_store: RedisCharterStore) -> None:
    client = APIClient()
    with (
        patch("yachts.views.get_store", return_value=fake_store),
        patch("telemetry.services.open_meteo._fetch_json", side_effect=_mock_open_meteo_response),
    ):
        resp = client.get("/api/v1/yachts/?category=Catamaran")
        assert resp.status_code == 200
        body = json.loads(resp.content)
        assert body["count"] == 1
        assert body["results"][0]["slug"] == "lagoon-620-aegean"
        assert body["results"][0]["conditions"]["marine"]["waveHeightM"] == 0.45

        detail_resp = client.get("/api/v1/yachts/lagoon-620-aegean/")
        assert detail_resp.status_code == 200
        detail = json.loads(detail_resp.content)
        assert detail["yacht"]["name"] == "Lagoon 620 'Aegean Horizon'"
        assert len(detail["conditions"]["hourly"]) == 2


def test_rest_booking_creation_and_conflict_detection(fake_store: RedisCharterStore) -> None:
    client = APIClient()
    start = (date.today() + timedelta(days=5)).isoformat()
    end = (date.today() + timedelta(days=8)).isoformat()

    payload = {
        "yachtSlug": "beneteau-oceanis-43-sailfin",
        "guestName": "Janis Berzins",
        "guestEmail": "janis@example.lv",
        "guestsCount": 6,
        "startDate": start,
        "endDate": end,
        "skipperRequired": True,
        "chefRequired": True,
        "notes": "Dalmatian Islands route",
    }

    with patch("bookings.views.get_store", return_value=fake_store):
        created = client.post("/api/v1/bookings/", data=payload, format="json")
        assert created.status_code == 201
        created_data = json.loads(created.content)
        assert created_data["days"] == 3
        assert created_data["chefRequired"] is True
        assert created_data["pricing"]["chefFeeEur"] == 200 * 3
        assert created_data["pricing"]["totalEur"] == (1450 * 3) + (350 * 3) + (200 * 3)

        conflict = client.post("/api/v1/bookings/", data=payload, format="json")
        assert conflict.status_code == 409

        deleted = client.delete(f"/api/v1/bookings/{created_data['id']}/")
        assert deleted.status_code == 200


def test_rest_favorites_toggle(fake_store: RedisCharterStore) -> None:
    client = APIClient()
    with patch("yachts.views.get_store", return_value=fake_store):
        add_resp = client.post(
            "/api/v1/favorites/toggle/",
            data={"yachtSlug": "sunseeker-130-solaris", "clientId": "test-user"},
            format="json",
        )
        assert add_resp.status_code == 200
        assert json.loads(add_resp.content)["isFavorite"] is True

        remove_resp = client.post(
            "/api/v1/favorites/toggle/",
            data={"yachtSlug": "sunseeker-130-solaris", "clientId": "test-user"},
            format="json",
        )
        assert remove_resp.status_code == 200
        assert json.loads(remove_resp.content)["isFavorite"] is False
