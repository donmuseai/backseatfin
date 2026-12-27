"""Keep the YouTube session alive: periodically extract with cookies so YouTube
rotates/refreshes them in the cookie file (yt-dlp writes rotated cookies back).
Runs forever; failures are logged and retried next cycle."""
import os
import time

import yt_dlp

COOKIES = os.environ.get("YT_COOKIES_FILE", "/app/data/cookies.txt")
INTERVAL = int(os.environ.get("COOKIE_KEEPALIVE_SECONDS", "21600"))  # 6h

while True:
    if os.path.exists(COOKIES):
        try:
            with yt_dlp.YoutubeDL({"skip_download": True, "quiet": True, "no_warnings": True,
                                   "cookiefile": COOKIES, "extract_flat": True}) as ydl:
                ydl.extract_info("ytsearch1:kazem", download=False)
            print("cookie keepalive ok", flush=True)
        except Exception as e:  # noqa: BLE001
            print(f"cookie keepalive failed: {e}", flush=True)
    time.sleep(INTERVAL)
