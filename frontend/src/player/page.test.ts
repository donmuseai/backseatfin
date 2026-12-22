import { afterEach, expect, it, vi } from 'vitest'

import { showMessage } from './page'

afterEach(() => document.body.replaceChildren())

const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))

it('a message page can offer Retry and its own way back, each doing its own thing', () => {
  const retry = vi.fn()
  const back = vi.fn()
  const main = showMessage('noItem', 'Immich', {}, '/', retry, back)
  click(main.querySelector('button')!)
  expect([retry.mock.calls.length, back.mock.calls.length]).toEqual([1, 0])
  expect(click(main.querySelector('a')!)).toBe(false) // doesn't also go to `home`
  expect([retry.mock.calls.length, back.mock.calls.length]).toEqual([1, 1])
})

it('without them it is a plain link home', () => {
  const main = showMessage('noItem', 'Emby')
  expect(main.querySelector('button')).toBeNull()
  expect(main.querySelector('a')!.getAttribute('href')).toBe('/web/')
})
