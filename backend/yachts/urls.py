"""URL routes for yacht fleet and shortlist endpoints."""
from django.urls import path

from yachts.views import (
    AnonymousSessionView,
    FavoriteListView,
    FavoriteToggleView,
    YachtDetailView,
    YachtListView,
)

urlpatterns = [
    path("session/", AnonymousSessionView.as_view(), name="anonymous-session"),
    path("yachts/", YachtListView.as_view(), name="yacht-list"),
    path("yachts/<slug:slug>/", YachtDetailView.as_view(), name="yacht-detail"),
    path("favorites/", FavoriteListView.as_view(), name="favorite-list"),
    path("favorites/toggle/", FavoriteToggleView.as_view(), name="favorite-toggle"),
]
