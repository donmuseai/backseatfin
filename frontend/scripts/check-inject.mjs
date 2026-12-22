// The scripts other web apps load by a fixed URL (<dist>/inject.js for Emby and Jellyfin,
// <dist>/immich-inject.js for Immich) must each be one standalone file. A shared chunk (an
// `import` in it) means something imported src/inject/* or src/immich/* from another
// entry — copy the constant instead (see player/params.ts).
// Usage: node scripts/check-inject.mjs <file>...
import { readFileSync } from 'node:fs'

const files = process.argv.slice(2)
if (!files.length) {
  console.error('usage: check-inject.mjs <file>...')
  process.exit(1)
}
for (const file of files) {
  const code = readFileSync(file, 'utf8')
  if (/\bimport\s*[{*("'\w]/.test(code) || /\bexport\b/.test(code)) {
    console.error(`${file} is not standalone (contains import/export)`)
    process.exit(1)
  }
}
