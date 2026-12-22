import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const conf = readFileSync(join(import.meta.dirname, '../immich-host.conf.template'), 'utf8').replace(/^\s*#.*$/gm, '')

it("puts only the words on and off into Immich's page, never the request header itself", () => {
  const [, script] = conf.match(/sub_filter '<\/head>' '(.*)';/)
  expect(script.match(/\$\w+/g)).toEqual(['$bsf_immich_car'])

  const [before, entries] = conf.match(/^([^]*?)map \$http_x_backseatfin_immich_car \$bsf_immich_car \{([^}]*)\}/).slice(1)
  expect(before).not.toContain('{') // at http level: a map can't be inside server
  const map = Object.fromEntries(entries.trim().split(';').filter(Boolean).map((line) => line.trim().split(/\s+/)))
  expect(map).toEqual({ default: '""', on: 'on', off: 'off' })
})
