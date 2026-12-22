"""PO tokens (YTDLP_POT_URL): off means the plugin is never even loaded, on means every
yt-dlp call knows the token server and the web apps are tried after a bot check."""

import asyncio
import json
import os
import subprocess
import sys
from dataclasses import replace

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.tube.adapter import YtDlpTube
from app.tube.ports import MediaFormat, SearchKind, TubeBlockedError
from app.tube.service import TubeService
from app.tube.video_loader import ATTEMPT_CLIENTS, POT_ATTEMPT_CLIENTS
from tests.test_tube_adapter import _yt_dlp
from tests.test_tube_service import VID, FakeSource, FakeWeb

URL = "http://bgutil:4416"
POT_ARGS = {"youtubepot-bgutilhttp": {"base_url": [URL]}}
INFO = {"id": "aaaaaaaaaaa", "title": "A video"}


def _every_call(tube: YtDlpTube) -> int:
    for kind in SearchKind:
        tube.search("blender", kind, 5)
    tube.channel("@blender", 5)
    tube.playlist("PL123", 5)
    tube.video("aaaaaaaaaaa")
    return len(SearchKind) + 3


def test_every_call_gets_the_token_server(monkeypatch):
    seen = _yt_dlp(monkeypatch, INFO)
    tube = YtDlpTube(URL)
    assert _every_call(tube) == len(seen)
    assert all(opts["extractor_args"] == POT_ARGS for opts in seen)
    tube.video("aaaaaaaaaaa", ("web_safari", "mweb"))
    assert seen[-1]["extractor_args"] == {"youtube": {"player_client": ["web_safari", "mweb"]}, **POT_ARGS}


def test_unset_no_call_mentions_tokens(monkeypatch):
    seen = _yt_dlp(monkeypatch, INFO)
    assert _every_call(YtDlpTube()) == len(seen)
    assert not any("extractor_args" in opts for opts in seen)


def _in_a_fresh_process(pot_url: str) -> dict:
    """What the real yt-dlp has loaded once the adapter has made one: plugins load once per
    process, so each case needs its own."""
    code = f"""
import json, sys
from app.tube.adapter import YtDlpTube
import yt_dlp
from yt_dlp.extractor.youtube.pot._registry import _pot_providers
YtDlpTube({pot_url!r})
yt_dlp.YoutubeDL({{"quiet": True}}).close()
print(json.dumps({{"providers": [p.PROVIDER_NAME for p in _pot_providers.value.values()],
                   "modules": [m for m in sys.modules if "bgutil" in m]}}))
"""
    env = {k: v for k, v in os.environ.items() if k != "YTDLP_NO_PLUGINS"}
    out = subprocess.run([sys.executable, "-c", code], env=env, capture_output=True, text=True, timeout=60, check=True)
    return json.loads(out.stdout)


def test_unset_the_plugin_is_never_loaded():
    # With no address the plugin tries 127.0.0.1:4416 whenever yt-dlp adds a web client by
    # itself, which it does after a bot check.
    assert _in_a_fresh_process("") == {"providers": [], "modules": []}


def test_set_the_plugin_is_loaded_by_the_installed_yt_dlp():
    assert "bgutil:http" in _in_a_fresh_process(URL)["providers"]


@pytest.mark.parametrize("kwargs, expected", [({}, ATTEMPT_CLIENTS), ({"clients": POT_ATTEMPT_CLIENTS}, POT_ATTEMPT_CLIENTS)])
def test_the_service_asks_as_the_clients_it_was_given(tmp_path, monkeypatch, kwargs, expected):
    monkeypatch.setattr("app.tube.video_loader.RETRY_DELAYS_S", (0, 0))
    src = FakeSource()
    src.fail = [TubeBlockedError("bot check") for _ in range(9)]
    with pytest.raises(TubeBlockedError):
        asyncio.run(TubeService(src, FakeWeb(), tmp_path / "images", **kwargs).video(VID))
    assert src.clients == list(expected)


def test_a_token_only_adds_apps_to_the_last_attempt():
    from yt_dlp.extractor.youtube._base import INNERTUBE_CLIENTS
    from yt_dlp.extractor.youtube.pot.utils import WEBPO_CLIENTS

    def uses_token(name: str) -> bool:
        """An app the plugin makes tokens for, whose stream URLs need one."""
        client = INNERTUBE_CLIENTS.get(name, {})  # the image's yt-dlp may not have a newer one yet
        return bool(client) and client["INNERTUBE_CONTEXT"]["client"]["clientName"] in WEBPO_CLIENTS and any(
            p.required for p in client["GVS_PO_TOKEN_POLICY"].values())

    assert len(POT_ATTEMPT_CLIENTS) == len(ATTEMPT_CLIENTS)
    assert POT_ATTEMPT_CLIENTS[:-1] == ATTEMPT_CLIENTS[:-1]
    # Today's apps stay, so a token server that's down costs no video that plays without it.
    today, added = ATTEMPT_CLIENTS[-1], POT_ATTEMPT_CLIENTS[-1][len(ATTEMPT_CLIENTS[-1]):]
    assert POT_ATTEMPT_CLIENTS[-1][:len(today)] == today
    assert added and all(uses_token(c) and not INNERTUBE_CLIENTS[c].get("REQUIRE_AUTH") for c in added)


def test_nothing_playable_after_a_bot_check_is_still_blocked(tmp_path, monkeypatch):
    # Regression: mweb got through with one format, picture and sound in one, while the
    # apps we play from were blocked: the page showed a video that couldn't start.
    monkeypatch.setattr("app.tube.video_loader.RETRY_DELAYS_S", (0, 0))
    src = FakeSource()
    src.fail = [TubeBlockedError("bot check"), TubeBlockedError("bot check")]
    original = src.video

    def video(video_id, clients=None):
        details = original(video_id, clients)
        return replace(details, formats=[MediaFormat("18", "https://v.example.com/18", "avc1.42001E", "mp4a.40.2")])

    src.video = video
    svc = TubeService(src, FakeWeb(), tmp_path / "images", clients=POT_ATTEMPT_CLIENTS)
    with pytest.raises(TubeBlockedError):
        asyncio.run(svc.video(VID))
    assert src.video_calls == 3 and svc._videos.known(VID) is None and svc._videos.backing_off(VID)


@pytest.mark.parametrize("url", ["bgutil:4416", "ftp://bgutil:4416", "http://", "http://:4416", "http://bgutil:port", "bgutil"])
def test_a_bad_address_is_refused(monkeypatch, url):
    monkeypatch.setenv("YTDLP_POT_URL", url)
    with pytest.raises(ValidationError, match="(?i)ytdlp_pot_url"):
        Settings(_env_file=None)


@pytest.mark.parametrize("url, expected", [
    ("", ""), ("http://bgutil:4416", URL), (" http://bgutil:4416/ ", URL), ("https://pot.example.com", "https://pot.example.com"),
])
def test_a_good_address_or_none_is_taken(monkeypatch, url, expected):
    monkeypatch.setenv("YTDLP_POT_URL", url)
    assert Settings(_env_file=None).ytdlp_pot_url == expected


@pytest.mark.parametrize("url, clients", [("", ATTEMPT_CLIENTS), (URL, POT_ATTEMPT_CLIENTS)])
def test_the_setting_reaches_the_adapter_and_the_client_sets(url, clients):
    code = """
from app.container import tube_service as t
print(repr((t._source._pot_args, t._videos._clients)))
"""
    out = subprocess.run([sys.executable, "-c", code], env={**os.environ, "YTDLP_POT_URL": url},
                         capture_output=True, text=True, timeout=60, check=True)
    assert out.stdout.strip() == repr((POT_ARGS if url else {}, clients))
