"""Management command to seed the 5 real yachts into Redis NoSQL storage."""
from django.core.management.base import BaseCommand

from core.repositories import get_store
from yachts.data import SEED_YACHTS


class Command(BaseCommand):
    """Populate Redis with the 5 canonical test yachts for the charter catalog."""

    help = "Seed the 5 real yachts with specs and coastal coordinates into Redis."

    def handle(self, *args, **options) -> None:
        store = get_store()
        if not store.ping():
            self.stderr.write(
                self.style.ERROR("Redis is not reachable. Start Redis with scripts/start-redis.sh.")
            )
            return

        for yacht in SEED_YACHTS:
            store.upsert_yacht(yacht)

        self.stdout.write(
            self.style.SUCCESS(f"Seeded {len(SEED_YACHTS)} yachts into Redis NoSQL.")
        )
