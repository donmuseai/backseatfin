import { fetchTubeSearch, fetchTubeVideo } from './api'
import { API_PREFIX } from './net'

/** Related videos under the player: more from the same channel (search by channel
 * name), tappable cards that start that video in this player. */
export async function showRelated(videoId: string) {
  const controller = document.querySelector('.cm-controller') as HTMLElement | null
  if (controller) controller.style.height = '52vh'
  document.documentElement.style.overflow = 'auto'
  document.body.style.overflow = 'auto'
  document.body.style.height = 'auto'

  const section = document.createElement('section')
  section.style.cssText = 'padding:10px 14px;color:var(--cm-fg);font-family:system-ui'
  section.innerHTML = '<h2 style="font-size:20px;margin:2px 0 10px">Related videos</h2><div data-related style="display:flex;gap:14px;overflow-x:auto;padding-bottom:8px"></div>'
  document.body.append(section)
  const grid = section.querySelector('[data-related]') as HTMLElement

  try {
    const page = (await fetchTubeVideo(videoId)) as unknown as { video?: { channel_name?: string; title?: string } }
    const q = page.video?.channel_name || page.video?.title || ''
    if (!q) return
    const results = await fetchTubeSearch(q)
    const token = window.localStorage.getItem('bsf_device_token')
    for (const v of results.videos.filter((x) => x.id !== videoId).slice(0, 18)) {
      const a = document.createElement('a')
      a.href = `/play?${new URLSearchParams({ yt: v.id, back: `/v/${encodeURIComponent(videoId)}` })}`
      a.style.cssText = 'color:var(--cm-fg);text-decoration:none;display:block;flex:0 0 220px'
      const img = v.thumbnail_url
        ? `<img src="${API_PREFIX}/api/tube/image?u=${encodeURIComponent(v.thumbnail_url)}${token ? `&dt=${encodeURIComponent(token)}` : ''}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px;background:var(--cm-panel)" loading="lazy">`
        : ''
      a.innerHTML = `${img}<div style="font-size:17px;line-height:1.35;margin-top:8px">${v.title.replace(/</g, '&lt;')}</div><div style="color:var(--cm-muted);font-size:15px;margin-top:2px">${(v.channel_name ?? '').replace(/</g, '&lt;')}</div>`
      grid.append(a)
    }
  } catch {
    section.remove()
  }
}
