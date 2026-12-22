from functools import lru_cache
from urllib.parse import urlsplit

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Optional key for scripts (X-API-Key header); a browser may also sign in with it
    # once. Browsers normally sign in with a one-time setup code (first start's log, or
    # `backseatfin-code`) or by pairing.
    api_key: str = ""

    database_path: str = "/app/data/backseatfin.db"

    # How often followed YouTube channels are re-read for the home feed.
    feed_refresh_interval_seconds: int = 1800

    # Optional PO token server (bgutil-ytdlp-pot-provider, compose profile `pot`): yt-dlp
    # gets the proof-of-origin tokens of YouTube's web apps from it, for fewer bot checks.
    # No account, no cookies. Empty = off.
    ytdlp_pot_url: str = ""

    @field_validator("ytdlp_pot_url")
    @classmethod
    def _http_url(cls, value: str) -> str:
        value = value.strip().rstrip("/")
        if value:
            url = urlsplit(value)
            if url.scheme not in ("http", "https") or not url.hostname or url.port == 0:
                raise ValueError("YTDLP_POT_URL must be an http(s) address, e.g. http://bgutil:4416")
        return value

    # Each car stream is one live ffmpeg encode.
    max_concurrent_streams: int = 2
    # Emby user ids (comma-separated) whose player sessions get a stream slot like the
    # owner's profile (stream/slots.py); everyone else's Emby playback is a friend's.
    priority_emby_users: str = ""

    @property
    def priority_emby_user_ids(self) -> frozenset[str]:
        return frozenset(u.strip() for u in self.priority_emby_users.split(",") if u.strip())

    # HDR / Dolby Vision tone mapping (see stream.adapter.ToneMapping). Either missing
    # (e.g. a dev machine) degrades gracefully: no GPU → CPU tone mapping at ≤720p; no
    # jellyfin-ffmpeg → HDR plays with its colours untouched.
    hdr_ffmpeg_path: str = "/usr/lib/jellyfin-ffmpeg/ffmpeg"
    gpu_render_device: str = "/dev/dri/renderD128"

    # Emby, reached directly (not through the reverse proxy). Optional: without Emby,
    # only YouTube is offered. The API key is what the server uses for Emby when a
    # viewer signed in to BackseatFin (not Emby) plays something from it; optional.
    emby_url: str = "http://emby:8096"
    emby_api_key: str = ""

    # Google account per profile, to remove watched videos from the profile's own YouTube
    # playlists (docs/google.md). The official YouTube Data API with OAuth; playback and
    # yt-dlp never see it. All four set = on; otherwise hidden.
    google_client_id: str = ""
    google_client_secret: str = ""
    # https://<admin host>/api/google/callback, exactly as in the Google Cloud client.
    google_redirect_uri: str = ""
    # Encrypts the stored refresh tokens: 32 bytes, urlsafe base64 (backseatfin-keygen).
    google_token_key: str = ""

    @property
    def google_configured(self) -> bool:
        return all((self.google_client_id, self.google_client_secret, self.google_redirect_uri, self.google_token_key))


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
