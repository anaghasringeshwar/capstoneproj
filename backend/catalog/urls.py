from django.urls import path
from . import views

urlpatterns = [
    path("health/", views.health),
    path("books/", views.books),
    path("recommendations/", views.recommendations),
    path("catalog/import/", views.import_catalog),
    path("me/shelf/", views.shelf),
    path("me/preferences/", views.reader_preferences),
]
