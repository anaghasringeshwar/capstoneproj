import json
import os
from types import SimpleNamespace
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed


class SupabaseAuthentication(BaseAuthentication):
    """Validate bearer tokens with Supabase Auth's authoritative user endpoint."""

    def authenticate(self, request):
        header = request.headers.get("Authorization", "")
        if not header:
            return None
        scheme, _, token = header.partition(" ")
        if scheme.lower() != "bearer" or not token:
            raise AuthenticationFailed("Use a valid Supabase bearer token.")
        base_url = os.getenv("SUPABASE_URL", "").rstrip("/")
        anon_key = os.getenv("SUPABASE_ANON_KEY", "")
        if not base_url or not anon_key:
            raise AuthenticationFailed("Cloud sign-in is not configured on this API.")
        req = Request(f"{base_url}/auth/v1/user", headers={"apikey": anon_key, "Authorization": f"Bearer {token}"})
        try:
            with urlopen(req, timeout=5) as response:
                user = json.loads(response.read().decode("utf-8"))
        except (HTTPError, URLError, TimeoutError, ValueError) as exc:
            raise AuthenticationFailed("Your sign-in has expired. Please sign in again.") from exc
        if not user.get("id"):
            raise AuthenticationFailed("Supabase did not return a valid user.")
        user["is_authenticated"] = True
        return (SimpleNamespace(**user), token)

    def authenticate_header(self, request):
        return "Bearer"
