"""Unit and integration tests for Azure Helm Django REST API, Redis store, and Open-Meteo."""
from __future__ import annotations

from datetime import date, datetime, timedelta
import json
from typing import Any
from unittest.mock import patch
from zoneinfo import ZoneInfo

import pytest
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from core.repositories.redis_store import RedisCharterStore
from telemetry.services.open_meteo import (
    _build_hourly_series,
    compute_sailing_suitability,
    degrees_to_cardinal,
    fetch_open_meteo_conditions,
)
from yachts.data import SEED_YACHTS
from notifications.models import AvailabilitySubscription, UserNotification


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
    next_hour = datetime.now(ZoneInfo("Europe/Monaco")).replace(
        minute=0, second=0, microsecond=0
    )
    forecast_times = [
        (next_hour + timedelta(hours=offset)).strftime("%Y-%m-%dT%H:%M")
        for offset in range(2)
    ]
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
                "time": forecast_times,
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
            "time": forecast_times,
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
        assert all(call.args[1]["forecast_days"] == 4 for call in mock_get.call_args_list)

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
        assert body["count"] == 3
        assert {item["slug"] for item in body["results"]} == {
            "lagoon-620-aegean",
            "bali-48-open-space",
            "fountaine-pajot-allegra-67",
        }
        lagoon = next(item for item in body["results"] if item["slug"] == "lagoon-620-aegean")
        assert lagoon["conditions"]["marine"]["waveHeightM"] == 0.45

        detail_resp = client.get("/api/v1/yachts/lagoon-620-aegean/")
        assert detail_resp.status_code == 200
        detail = json.loads(detail_resp.content)
        assert detail["yacht"]["name"] == "Lagoon 620"
        assert len(detail["conditions"]["hourly"]) == 2


def test_build_hourly_series_returns_next_72_hours() -> None:
    start = datetime(2026, 12, 4, 10)
    timestamps = [
        (start + timedelta(hours=offset)).strftime("%Y-%m-%dT%H:%M")
        for offset in range(-4, 80)
    ]
    hourly = {
        "time": timestamps,
        "wave_height": [0.5] * len(timestamps),
    }

    series = _build_hourly_series(
        hourly,
        {"time": timestamps, "wind_speed_10m": [18.0] * len(timestamps)},
        limit=72,
        start_time=start,
    )

    assert len(series) == 72
    assert series[0]["time"] == start.strftime("%Y-%m-%dT%H:%M")
    assert series[-1]["time"] == (start + timedelta(hours=71)).strftime("%Y-%m-%dT%H:%M")
    assert series[0]["waveHeightM"] == 0.5
    assert series[0]["windSpeedKmh"] == 18.0


@pytest.mark.django_db
def test_rest_booking_creation_and_conflict_detection(fake_store: RedisCharterStore) -> None:
    client = APIClient()
    start = (date.today() + timedelta(days=5)).isoformat()
    end = (date.today() + timedelta(days=8)).isoformat()

    payload = {
        "yachtSlug": "beneteau-oceanis-43-sailfin",
        "guestName": "Janis Berzins",
        "guestEmail": "janis@example.lv",
        "guestPhone": "+37120000000",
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
        assert created_data["guestPhone"] == "+37120000000"
        assert created_data["chefRequired"] is True
        assert created_data["pricing"]["chefFeeEur"] == 200 * 3
        assert created_data["pricing"]["totalEur"] == (1450 * 3) + (350 * 3) + (200 * 3)

        conflict = client.post("/api/v1/bookings/", data=payload, format="json")
        assert conflict.status_code == 409

        deleted = client.delete(f"/api/v1/bookings/{created_data['id']}/")
        assert deleted.status_code == 200


@pytest.mark.django_db
def test_anonymous_session_persists_favorites_per_browser(
    fake_store: RedisCharterStore,
) -> None:
    client = APIClient()
    other_client = APIClient()
    with patch("yachts.views.get_store", return_value=fake_store):
        session_resp = client.get("/api/v1/session/")
        assert session_resp.status_code == 200
        assert json.loads(session_resp.content) == {
            "authenticated": False,
            "sessionType": "anonymous",
        }
        session_cookie = session_resp.cookies["sessionid"]
        assert session_cookie["httponly"] is True
        assert session_cookie["samesite"] == "Lax"

        add_resp = client.post(
            "/api/v1/favorites/toggle/",
            data={"yachtSlug": "sunseeker-130-solaris"},
            format="json",
        )
        assert add_resp.status_code == 200
        assert json.loads(add_resp.content)["isFavorite"] is True

        favorites_resp = client.get("/api/v1/favorites/")
        assert json.loads(favorites_resp.content)["favorites"] == ["sunseeker-130-solaris"]
        other_favorites_resp = other_client.get("/api/v1/favorites/")
        assert json.loads(other_favorites_resp.content)["favorites"] == []

        remove_resp = client.post(
            "/api/v1/favorites/toggle/",
            data={"yachtSlug": "sunseeker-130-solaris"},
            format="json",
        )
        assert remove_resp.status_code == 200
        assert json.loads(remove_resp.content)["isFavorite"] is False


@pytest.mark.django_db
def test_account_registration_login_and_logout() -> None:
    client = APIClient()
    password = "Strong!YachtPass2026"
    csrf_resp = client.get("/api/v1/auth/csrf/")
    assert csrf_resp.status_code == 200

    registered = client.post(
        "/api/v1/auth/register/",
        data={"username": "charter_guest", "email": "guest@example.com", "password": password},
        format="json",
    )
    assert registered.status_code == 201
    assert registered.cookies.get("sessionid")
    assert client.get("/api/v1/auth/me/").data["user"]["email"] == "guest@example.com"
    assert client.get("/api/v1/session/").data == {
        "authenticated": True,
        "sessionType": "account",
    }

    assert client.post("/api/v1/auth/logout/").status_code == 204
    assert client.get("/api/v1/auth/me/").data == {
        "authenticated": False,
        "user": None,
    }

    logged_in = client.post(
        "/api/v1/auth/login/",
        data={"email": "guest@example.com", "password": password},
        format="json",
    )
    assert logged_in.status_code == 200
    assert logged_in.data["user"]["username"] == "charter_guest"
    assert get_user_model().objects.filter(email="guest@example.com").exists()


@pytest.mark.django_db
def test_logout_accepts_csrf_from_configured_frontend_origin() -> None:
    client = APIClient(enforce_csrf_checks=True)
    user = get_user_model().objects.create_user(
        username="csrf_guest",
        email="csrf-guest@example.com",
        password="Strong!YachtPass2026",
    )
    origin = settings.CORS_ALLOWED_ORIGINS[0]

    csrf_token = client.get("/api/v1/auth/csrf/").data["csrfToken"]
    login_response = client.post(
        "/api/v1/auth/login/",
        data={"email": user.email, "password": "Strong!YachtPass2026"},
        format="json",
        HTTP_ORIGIN=origin,
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert login_response.status_code == 200

    csrf_token = client.get("/api/v1/auth/csrf/").data["csrfToken"]
    logout_response = client.post(
        "/api/v1/auth/logout/",
        HTTP_ORIGIN=origin,
        HTTP_X_CSRFTOKEN=csrf_token,
    )
    assert logout_response.status_code == 204


@pytest.mark.django_db
def test_anonymous_user_cannot_subscribe_to_availability() -> None:
    response = APIClient().post(
        "/api/v1/notifications/subscriptions/",
        data={"yachtSlug": "sunseeker-130-solaris"},
        format="json",
    )
    assert response.status_code in (401, 403)


@pytest.mark.django_db
def test_registered_user_subscription_schedules_reminder_and_availability(
    fake_store: RedisCharterStore,
) -> None:
    client = APIClient()
    password = "Strong!YachtPass2026"
    client.get("/api/v1/auth/csrf/")
    client.post(
        "/api/v1/auth/register/",
        data={"username": "alert_guest", "email": "alert@example.com", "password": password},
        format="json",
    )
    release_date = date.today() + timedelta(days=8)
    fake_store.create_booking(
        {
            "id": "AH-CURRENT1",
            "yachtSlug": "sunseeker-130-solaris",
            "startDate": (date.today() - timedelta(days=2)).isoformat(),
            "endDate": release_date.isoformat(),
            "status": "confirmed",
            "createdAt": timezone.now().isoformat(),
        }
    )

    with patch("notifications.views.get_store", return_value=fake_store):
        response = client.post(
            "/api/v1/notifications/subscriptions/",
            data={"yachtSlug": "sunseeker-130-solaris"},
            format="json",
        )
    assert response.status_code == 201
    assert response.data["releaseDate"] == release_date.isoformat()

    subscription = AvailabilitySubscription.objects.get()
    notifications = list(subscription.notifications.order_by("kind"))
    assert len(notifications) == 2
    assert {item.kind for item in notifications} == {
        UserNotification.Kind.THREE_DAY_REMINDER,
        UserNotification.Kind.AVAILABLE,
    }
    reminder = next(
        item for item in notifications if item.kind == UserNotification.Kind.THREE_DAY_REMINDER
    )
    available = next(
        item for item in notifications if item.kind == UserNotification.Kind.AVAILABLE
    )
    assert reminder.scheduled_for.date() == release_date - timedelta(days=3)
    assert available.scheduled_for.date() == release_date

    with patch("bookings.views.get_store", return_value=fake_store):
        cancelled = client.delete("/api/v1/bookings/AH-CURRENT1/")
    assert cancelled.status_code == 200
    subscription.refresh_from_db()
    assert subscription.release_date == date.today()
    availability_notice = subscription.notifications.get(kind=UserNotification.Kind.AVAILABLE)
    assert availability_notice.scheduled_for <= timezone.now()
    assert not subscription.notifications.filter(
        kind=UserNotification.Kind.THREE_DAY_REMINDER
    ).exists()


@pytest.mark.django_db
def test_due_notification_email_command() -> None:
    user = get_user_model().objects.create_user(
        username="mail_guest",
        email="mail@example.com",
        password="Strong!YachtPass2026",
    )
    subscription = AvailabilitySubscription.objects.create(
        user=user,
        yacht_slug="lagoon-620-aegean",
        yacht_name="Lagoon 620",
        release_date=date.today(),
    )
    notification = UserNotification.objects.create(
        user=user,
        subscription=subscription,
        kind=UserNotification.Kind.AVAILABLE,
        scheduled_for=timezone.now() - timedelta(minutes=1),
        title="Lagoon 620 is expected to be available today",
        message="The yacht is expected to be available today.",
    )

    with override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend"):
        call_command("send_due_notifications")

    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == ["mail@example.com"]
    notification.refresh_from_db()
    assert notification.email_sent_at is not None
