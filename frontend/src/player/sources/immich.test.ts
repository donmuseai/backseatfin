import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { CarVideoElement } from '../car-video'
import { createFileEngine, inspectFile } from '../engines/file-engine'
import type { EngineCallbacks, StreamEngine } from '../engines/types'
import { startImmich } from './immich'

vi.mock('../engines/file-engine', () => ({ createFileEngine: vi.fn(), inspectFile: vi.fn() }))

const ID = '11111111-2222-3333-4444-555555555555'
const FILE = `${location.origin}/api/assets/${ID}/video/playback`
const callbacks: EngineCallbacks[] = []

beforeEach(() => {
  callbacks.length = 0
  vi.mocked(inspectFile).mockResolvedValue({ duration: 60, width: 1920, height: 1080, kbps: 8000 })
  vi.mocked(createFileEngine).mockImplementation((_canvas, _url, cb) => {
    callbacks.push(cb)
    return { elapsed: () => 0, lastFrameAt: () => 0, unlockAudio() {}, setVolume() {}, stats: () => ({}), destroy() {} } as unknown as StreamEngine
  })
})
afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

const message = () => document.querySelector('.cm-message p')?.textContent

it("refuses what isn't an Immich item, asking the server nothing", async () => {
  await startImmich(new URLSearchParams({ immich: '../users/me' }))
  expect(message()).toBeTruthy()
  expect(inspectFile).not.toHaveBeenCalled()
})

it("plays Immich's own file with the source's engine, from the position", async () => {
  const shared = vi.spyOn(CarVideoElement, 'engineFactory')
  await startImmich(new URLSearchParams({ immich: ID, t: '12.5' }))
  await vi.waitFor(() => expect(createFileEngine).toHaveBeenCalled())
  expect(vi.mocked(createFileEngine).mock.calls[0][1]).toBe(`${FILE}#t=12.5`)
  expect(shared).not.toHaveBeenCalled()
})

it('offers no quality levels (nothing transcodes), and keeps the car media buttons switch', async () => {
  await startImmich(new URLSearchParams({ immich: ID }))
  document.querySelector<HTMLButtonElement>('button[aria-label="Quality, audio and subtitles"]')!.click()
  const text = document.body.textContent ?? ''
  expect(text).toContain('Car media buttons')
  expect(text).not.toContain('Standard')
  expect(text).not.toMatch(/GB\/h/)
})

it("says why a file can't be played", async () => {
  vi.mocked(inspectFile).mockRejectedValue(new Error('Immich video request returned HTTP 404'))
  await startImmich(new URLSearchParams({ immich: ID }))
  expect(message()).toContain('HTTP 404')
  expect(document.querySelector('.cm-message a')?.getAttribute('href')).toBe('/')
})
