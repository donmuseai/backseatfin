// Gigaplay-style YouTube: smart-TV OAuth device sign-in (google.com/device),
// token stored on the volume and auto-refreshed by youtubei.js. Streams come
// from the TV client (HLS manifest), signed with the account — no cookies,
// no bot check. HTTP API on 127.0.0.1:4417 for the Python backend.
import { Innertube } from 'youtubei.js';
import http from 'node:http';
import fs from 'node:fs';

const CRED = process.env.YT_OAUTH_FILE || '/app/data/yt-oauth.json';
let yt = null;
let pending = null; // {code, url}

async function init() {
  yt = await Innertube.create({ client_type: 'TV' });
  yt.session.on('auth-pending', (d) => { pending = { code: d.user_code, url: d.verification_url }; });
  yt.session.on('auth', ({ credentials }) => { fs.writeFileSync(CRED, JSON.stringify(credentials)); pending = null; });
  yt.session.on('update-credentials', ({ credentials }) => { fs.writeFileSync(CRED, JSON.stringify(credentials)); });
  if (fs.existsSync(CRED)) {
    try { await yt.session.signIn(JSON.parse(fs.readFileSync(CRED, 'utf8'))); } catch { /* re-sign-in needed */ }
  }
}
await init();

const server = http.createServer(async (req, res) => {
  const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
  try {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/status') return send(200, { signed_in: yt.session.logged_in, pending });
    if (u.pathname === '/signin' && req.method === 'POST') {
      if (!yt.session.logged_in) yt.session.signIn().catch(() => {});
      await new Promise(r => setTimeout(r, 1500));
      return send(200, { signed_in: yt.session.logged_in, pending });
    }
    if (u.pathname === '/manifest') {
      const id = u.searchParams.get('id');
      const info = await yt.getBasicInfo(id, { client: u.searchParams.get('client') || 'TV' });
      const hls = info.streaming_data?.hls_manifest_url;
      if (!hls) return send(502, { error: 'no hls manifest', formats: info.streaming_data?.formats?.length ?? 0, adaptive: info.streaming_data?.adaptive_formats?.length ?? 0, playability: info.playability_status });
      return send(200, { hls, title: info.basic_info.title, duration: info.basic_info.duration });
    }
    send(404, {});
  } catch (e) { send(500, { error: String(e).slice(0, 300) }); }
});
server.listen(4417, '127.0.0.1');
