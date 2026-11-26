"""URL routes for charter reservations."""
from django.urls import path

from bookings.views import BookingDetailView, BookingListCreateView

urlpatterns = [
    path("bookings/", BookingListCreateView.as_view(), name="booking-list-create"),
    path("bookings/<str:booking_id>/", BookingDetailView.as_view(), name="booking-detail"),
]
