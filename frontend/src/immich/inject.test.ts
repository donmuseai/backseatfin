import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { CLOSE_MESSAGE } from '@/player/params'

const ID = '11111111-2222-3333-4444-555555555555'
const KEY = 'backseatfin:immich-car'

/** The script watches the document for good: each test's listeners are taken off after it. */
let listeners: [EventTarget, Parameters<EventTarget['addEventListener']>][] = []

beforeEach(() => {
  localStorage.clear()
  vi.resetModules()
  listeners = []
  for (const target of [document, window]) {
    const add = target.addEventListener.bind(target) as EventTarget['addEventListener']
    vi.spyOn(target, 'addEventListener').mockImplementation(((...args: Parameters<EventTarget['addEventListener']>) => {
      listeners.push([target, args])
      add(...args)
    }) as never)
  }
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})
afterEach(() => {
  for (const [target, args] of listeners) target.removeEventListener(...args)
  vi.restoreAllMocks()
  document.head.replaceChildren()
  document.body.replaceChildren()
})

/** Immich's page at `path`, with its viewer showing `src`; `proxy`: the car host's data-car. */
async function open(path: string, src = `/api/assets/${ID}/video/playback`, proxy?: string) {
  history.replaceState(null, '', path)
  if (proxy != null) {
    const script = document.createElement('script')
    script.setAttribute('src', '/_backseatfin/immich-inject.js')
    script.type = 'text/plain' // jsdom: nothing to load
    script.dataset.car = proxy
    document.head.append(script)
  }
  document.body.innerHTML = `<media-controller><video slot="media" src="${src}"></video><media-play-button tabindex="0"></media-play-button></media-controller>`
  await import('./inject')
}
/** Taps Play; true when Immich's own player gets the tap. */
const play = () => document.querySelector('media-play-button')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true }))
const layer = () => document.querySelector('iframe')

it('does nothing in a browser nobody chose', async () => {
  await open('/photos')
  expect(play()).toBe(true)
  expect(layer()).toBeNull()
})

it('?backseatfin=on switches this browser on and leaves the address clean; off switches it off', async () => {
  await open('/photos?backseatfin=on&x=1')
  expect(localStorage.getItem(KEY)).toBe('1')
  expect(location.search).toBe('?x=1')
  expect(play()).toBe(false)
  expect(layer()).not.toBeNull()

  vi.resetModules()
  await open('/photos?backseatfin=off')
  expect(localStorage.getItem(KEY)).toBeNull()
})

it("the car host's own choice wins over the browser's", async () => {
  await open('/photos', undefined, 'on')
  expect(play()).toBe(false)
  expect(layer()).not.toBeNull()
})

it('opens the player over the page at the position, once, and closes on its message', async () => {
  localStorage.setItem(KEY, '1')
  // Immich's HLS viewer: handed over as the same item.
  await open('/photos', `/api/assets/${ID}/video/stream/main.m3u8`)
  document.querySelector('video')!.currentTime = 12
  play()
  play()
  expect(document.querySelectorAll('iframe')).toHaveLength(1)
  const url = new URL(layer()!.src)
  expect(url.pathname).toBe('/_backseatfin/play.html')
  expect(Object.fromEntries(url.searchParams)).toEqual({ immich: ID, t: '12' })

  const close = (init: MessageEventInit) => window.dispatchEvent(new MessageEvent('message', { data: { type: CLOSE_MESSAGE }, ...init }))
  close({ origin: 'https://evil.example.com', source: layer()!.contentWindow })
  close({ origin: location.origin, source: window })
  expect(layer()).not.toBeNull()
  close({ origin: location.origin, source: layer()!.contentWindow })
  expect(layer()).toBeNull()
})

it('leaves share links and other videos to Immich', async () => {
  localStorage.setItem(KEY, '1')
  await open('/share/abc')
  expect(play()).toBe(true)
  history.replaceState(null, '', '/photos')
  document.querySelector('video')!.setAttribute('src', `https://other.example.com/api/assets/${ID}/video/playback`)
  expect(play()).toBe(true)
  expect(layer()).toBeNull()
})
