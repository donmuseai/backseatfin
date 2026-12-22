const KEY = 'backseatfin:immich-car'
const CLOSE_MESSAGE = 'backseatfin:close'
const ASSET_URL = /^\/api\/assets\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/video\/(?:playback|stream\/main\.m3u8)$/i

function optedIn() {
  try {
    const url = new URL(location.href)
    const choice = url.searchParams.get('backseatfin')
    const proxy = document.querySelector<HTMLScriptElement>('script[src="/_backseatfin/immich-inject.js"]')?.dataset.car
    if (choice === 'on' || choice === 'off') {
      if (choice === 'on') localStorage.setItem(KEY, '1')
      else localStorage.removeItem(KEY)
      url.searchParams.delete('backseatfin')
      history.replaceState(history.state, '', url)
    }
    if (proxy === 'on' || proxy === 'off') return proxy === 'on'
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

function videoAsset(source: string) {
  if (!URL.canParse(source, location.href)) return
  const url = new URL(source, location.href)
  return url.origin === location.origin ? ASSET_URL.exec(url.pathname)?.[1] : undefined
}

function watchViewer() {
  let layer: HTMLIFrameElement | null = null
  let lastButton: HTMLElement | null = null

  document.addEventListener('click', (event) => {
    if (layer || location.pathname.startsWith('/share/')) return
    const button = event.composedPath().find(
      (target): target is HTMLElement => target instanceof HTMLElement && target.localName === 'media-play-button',
    )
    const media = button?.closest('media-controller')?.querySelector<HTMLVideoElement>(
      'video[slot="media"], hls-video[slot="media"]',
    )
    if (!media) return
    const item = videoAsset(media.src || media.currentSrc || '')
    if (!item) return
    event.preventDefault()
    event.stopImmediatePropagation()
    media.pause()
    lastButton = button ?? null
    const params = new URLSearchParams({ immich: item, t: String(Math.max(0, media.currentTime || 0)) })
    layer = document.createElement('iframe')
    layer.src = `/_backseatfin/play.html?${params}`
    layer.title = 'BackseatFin'
    layer.allow = 'autoplay; fullscreen; screen-wake-lock'
    layer.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483647;background:black'
    document.body.append(layer)
    layer.focus()
  }, true)

  window.addEventListener('message', (event) => {
    if (!layer || event.origin !== location.origin || event.source !== layer.contentWindow || event.data?.type !== CLOSE_MESSAGE) return
    layer.remove()
    layer = null
    lastButton?.focus()
    lastButton = null
  })
}

if (window.top === window && optedIn()) watchViewer()
