from django.urls import path
from . import views

urlpatterns = [
    path("health/", views.health),
    path("books/", views.books),
    path("recommendations/", views.recommendations),
    path("recommendations/spin/", views.spin_recommendation),
    path("catalog/import/", views.import_catalog),
    path("me/shelf/", views.shelf),
    path("me/preferences/", views.reader_preferences),
    path("me/profile/", views.reader_profile),
    path("books/<str:external_id>/comments/", views.book_comments),
    path("community/comments/<int:comment_id>/", views.delete_comment),
]
