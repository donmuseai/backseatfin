#!/bin/sh
# Runs the server as PUID:PGID (default 1000:1000), which owns /app/data.
set -e
PUID="${PUID:-1000}"
PGID="${PGID:-1000}"

# With its "default" extra and dependencies, not --no-deps: each release needs one exact
# yt-dlp-ejs (the solver for YouTube's JS challenges) and without it formats go missing.
# Two steps: only the download can hang, so only it has a timeout. Killing pip while it
# installs would leave half a yt-dlp, and the app, which imports it, couldn't start.
# The download brings every dependency's newest version (it ignores what's installed);
# only-if-needed then installs just what the new yt-dlp needs newer (2026.12: certifi).
# websockets carries our streams under uvicorn, so it stays within its installed major
# version: if yt-dlp ever needs a newer one, pip picks an older yt-dlp with its solver.
# The PO token plugin (used only with YTDLP_POT_URL) is updated along with yt-dlp, whose
# plugin interface it depends on, and stays within its major version too: it refuses a
# token server of another major, and that one is pinned in docker-compose.yml.
# Wheels only: no package's build script runs here as root, and a release without a wheel
# is passed over for the newest one that has it.
# The app logs the versions as it starts (app/tube/ytdlp_version.py).
update_ytdlp() {
  dir=$(mktemp -d) || return 0
  python -c 'from importlib.metadata import version
for name in ("websockets", "bgutil-ytdlp-pot-provider"):
    print("%s<%d" % (name, int(version(name).split(".")[0]) + 1))' > "$dir/constraints.txt" 2>/dev/null \
    || echo "websockets or the PO token plugin isn't installed: updating yt-dlp without a limit on it"
  if TMPDIR="$dir" timeout 60 pip download --quiet --no-cache-dir --disable-pip-version-check \
      --only-binary=:all: --dest "$dir/wheels" --constraint "$dir/constraints.txt" \
      "yt-dlp[default]" bgutil-ytdlp-pot-provider; then
    pip install --quiet --no-cache-dir --disable-pip-version-check --root-user-action=ignore \
      --only-binary=:all: --no-index --find-links "$dir/wheels" --constraint "$dir/constraints.txt" \
      --upgrade --upgrade-strategy only-if-needed "yt-dlp[default]" bgutil-ytdlp-pot-provider \
      || echo "WARNING: installing the yt-dlp update failed"
  else
    echo "yt-dlp update failed (offline?); keeping the installed version"
  fi
  rm -rf "$dir" || true
  if check=$(pip check --disable-pip-version-check 2>&1); then
    echo "pip check: $check"
  else
    echo "WARNING: pip check: $check"
  fi
}

if [ "$(id -u)" = "0" ]; then
  # YouTube changes its site now and then and yt-dlp catches up within days: take the
  # newest release at each start (YTDLP_AUTO_UPDATE=0 keeps the image's). Never fatal.
  if [ "${YTDLP_AUTO_UPDATE:-1}" = "1" ]; then
    update_ytdlp
  fi
  mkdir -p /app/data
  chown "$PUID:$PGID" /app/data
  # Keep the supplementary groups compose added (GPU), but not root's own group 0.
  groups=$(id -G | tr ' ' '\n' | grep -vx 0 | paste -sd, -)
  if [ -n "$groups" ]; then
    exec setpriv --reuid="$PUID" --regid="$PGID" --groups="$groups" "$@"
  fi
  exec setpriv --reuid="$PUID" --regid="$PGID" --clear-groups "$@"
fi
exec "$@"
