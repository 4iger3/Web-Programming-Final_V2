"""Redis NoSQL repository for yacht documents, bookings, shortlist, and telemetry cache."""
from __future__ import annotations

import json
import logging
from typing import Any, Optional

from django.conf import settings
import redis

logger = logging.getLogger("azure_helm.redis")


class RedisUnavailableError(RuntimeError):
    """Raised when the Redis NoSQL backend cannot be reached."""


class RedisCharterStore:
    """NoSQL persistence layer backed by Redis key-value and set structures."""

    YACHT_INDEX_KEY = "yachts:index"
    BOOKING_INDEX_KEY = "bookings:index"

    def __init__(self, client: Optional[redis.Redis] = None) -> None:
        self._client = client

    @property
    def client(self) -> redis.Redis:
        """Return a lazily initialized Redis client with decoded UTF-8 responses."""
        if self._client is None:
            self._client = redis.Redis(
                host=settings.REDIS_HOST,
                port=settings.REDIS_PORT,
                db=settings.REDIS_DB,
                decode_responses=True,
                socket_connect_timeout=2.0,
                socket_timeout=2.0,
            )
        return self._client

    def ping(self) -> bool:
        """Verify Redis connectivity."""
        try:
            return bool(self.client.ping())
        except redis.RedisError as exc:
            logger.warning("Redis ping failed: %s", exc)
            return False

    # ------------------------------------------------------------------
    # Yacht Documents
    # ------------------------------------------------------------------
    @staticmethod
    def _yacht_key(slug: str) -> str:
        return f"yacht:{slug}"

    def upsert_yacht(self, yacht: dict[str, Any]) -> None:
        """Insert or update a yacht JSON document and register it in the fleet index."""
        slug = yacht["slug"]
        pipe = self.client.pipeline()
        pipe.set(self._yacht_key(slug), json.dumps(yacht))
        pipe.sadd(self.YACHT_INDEX_KEY, slug)
        pipe.execute()

    def list_yachts(self) -> list[dict[str, Any]]:
        """Retrieve all yacht documents stored in Redis."""
        try:
            slugs = sorted(self.client.smembers(self.YACHT_INDEX_KEY))
            if not slugs:
                return []
            raw_docs = self.client.mget([self._yacht_key(slug) for slug in slugs])
            return [json.loads(doc) for doc in raw_docs if doc]
        except redis.RedisError as exc:
            raise RedisUnavailableError(f"Unable to read fleet from Redis: {exc}") from exc

    def get_yacht(self, slug: str) -> Optional[dict[str, Any]]:
        """Retrieve a single yacht document by slug."""
        try:
            raw = self.client.get(self._yacht_key(slug))
            return json.loads(raw) if raw else None
        except redis.RedisError as exc:
            raise RedisUnavailableError(f"Unable to read yacht {slug} from Redis: {exc}") from exc

    # ------------------------------------------------------------------
    # Marine & Weather Telemetry Cache (TTL-backed)
    # ------------------------------------------------------------------
    @staticmethod
    def _telemetry_key(slug: str) -> str:
        return f"meteo:telemetry:72h:{slug}"

    def get_cached_telemetry(self, slug: str) -> Optional[dict[str, Any]]:
        """Fetch cached Open-Meteo telemetry payload if still within TTL."""
        try:
            raw = self.client.get(self._telemetry_key(slug))
            return json.loads(raw) if raw else None
        except redis.RedisError as exc:
            logger.warning("Redis telemetry cache read failed for %s: %s", slug, exc)
            return None

    def set_cached_telemetry(
        self,
        slug: str,
        payload: dict[str, Any],
        ttl_seconds: Optional[int] = None,
    ) -> None:
        """Cache aggregated Open-Meteo telemetry in Redis with expiration TTL."""
        ttl = ttl_seconds or settings.REDIS_CACHE_TTL_SECONDS
        try:
            self.client.setex(self._telemetry_key(slug), ttl, json.dumps(payload))
        except redis.RedisError as exc:
            logger.warning("Redis telemetry cache write failed for %s: %s", slug, exc)

    # ------------------------------------------------------------------
    # Charter Bookings (NoSQL Document + Secondary Yacht Index)
    # ------------------------------------------------------------------
    @staticmethod
    def _booking_key(booking_id: str) -> str:
        return f"booking:{booking_id}"

    @staticmethod
    def _yacht_bookings_key(slug: str) -> str:
        return f"bookings:yacht:{slug}"

    def create_booking(self, booking: dict[str, Any]) -> dict[str, Any]:
        """Persist a new booking document and update global and per-yacht indexes."""
        booking_id = booking["id"]
        yacht_slug = booking["yachtSlug"]
        pipe = self.client.pipeline()
        pipe.set(self._booking_key(booking_id), json.dumps(booking))
        pipe.sadd(self.BOOKING_INDEX_KEY, booking_id)
        pipe.sadd(self._yacht_bookings_key(yacht_slug), booking_id)
        pipe.execute()
        return booking

    def list_bookings(self, yacht_slug: Optional[str] = None) -> list[dict[str, Any]]:
        """Return all bookings or bookings filtered to a specific yacht."""
        index_key = (
            self._yacht_bookings_key(yacht_slug)
            if yacht_slug
            else self.BOOKING_INDEX_KEY
        )
        booking_ids = sorted(self.client.smembers(index_key))
        if not booking_ids:
            return []
        raw_docs = self.client.mget([self._booking_key(bid) for bid in booking_ids])
        bookings = [json.loads(doc) for doc in raw_docs if doc]
        bookings.sort(key=lambda item: item.get("createdAt", ""), reverse=True)
        return bookings

    def get_booking(self, booking_id: str) -> Optional[dict[str, Any]]:
        """Retrieve a single booking document by ID."""
        raw = self.client.get(self._booking_key(booking_id))
        return json.loads(raw) if raw else None

    def delete_booking(self, booking_id: str) -> bool:
        """Delete a booking document and remove it from all secondary indexes."""
        existing = self.get_booking(booking_id)
        if not existing:
            return False
        pipe = self.client.pipeline()
        pipe.delete(self._booking_key(booking_id))
        pipe.srem(self.BOOKING_INDEX_KEY, booking_id)
        pipe.srem(self._yacht_bookings_key(existing["yachtSlug"]), booking_id)
        pipe.execute()
        return True

    # ------------------------------------------------------------------
    # Favorites / Charter Shortlist
    # ------------------------------------------------------------------
    @staticmethod
    def _favorites_key(client_id: str) -> str:
        return f"favorites:{client_id}"

    def list_favorites(self, client_id: str) -> list[str]:
        """List yacht slugs saved in a client's shortlist."""
        return sorted(self.client.smembers(self._favorites_key(client_id)))

    def toggle_favorite(self, client_id: str, yacht_slug: str) -> tuple[bool, list[str]]:
        """Toggle a yacht slug inside the client's Redis shortlist set."""
        key = self._favorites_key(client_id)
        if self.client.sismember(key, yacht_slug):
            self.client.srem(key, yacht_slug)
            is_favorite = False
        else:
            self.client.sadd(key, yacht_slug)
            is_favorite = True
        return is_favorite, sorted(self.client.smembers(key))


_store_instance: Optional[RedisCharterStore] = None


def get_store() -> RedisCharterStore:
    """Return the singleton RedisCharterStore instance."""
    global _store_instance
    if _store_instance is None:
        _store_instance = RedisCharterStore()
    return _store_instance
