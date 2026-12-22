import { createFileEngine, inspectFile } from '../engines/file-engine'
import { withStart } from '../engines/hls'
import { mountPlayer, showMessage } from '../page'
import { CLOSE_MESSAGE } from '../params'

const SERVER = 'Immich'

export async function startImmich(query: URLSearchParams) {
  const item = query.get('immich')
  const embed = window.parent !== window
  const close = embed ? () => window.parent.postMessage({ type: CLOSE_MESSAGE }, location.origin) : undefined
  if (!item || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(item)) {
    showMessage('noItem', SERVER, {}, '/', undefined, close)
    return
  }
  const file = new URL(`/api/assets/${item}/video/playback`, location.origin).href
  try {
    const { duration, width, height, kbps } = await inspectFile(file)
    const offset = Number(query.get('t'))
    const t = Number.isFinite(offset) ? Math.min(Math.max(0, offset), Math.max(0, duration - 0.1)) : 0
    const level = { width, height, kbps }
    mountPlayer({
      server: SERVER,
      item: { id: item, title: SERVER, duration, audioTracks: [], subtitleTracks: [] },
      engines: ['file'],
      engineFactory: (_kind, canvas, url, callbacks) => Promise.resolve(createFileEngine(canvas, url, callbacks)),
      fixedQuality: true,
      levels: () => ({ low: level, medium: level, high: level, max: level }),
      streamUrl: (start) => withStart(file, start),
      report: () => {},
    }, { item, t, back: '/', embed })
  } catch (error) {
    showMessage('loadFailed', SERVER, { detail: error instanceof Error ? error.message : String(error) }, '/', undefined, close)
  }
}
