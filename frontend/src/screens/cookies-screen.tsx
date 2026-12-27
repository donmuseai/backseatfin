import { useState } from 'react'

export function CookiesScreen() {
  const [msg, setMsg] = useState('')
  return (
    <main style={{ padding: 24, color: 'var(--foreground)' }}>
      <h1>YouTube cookies</h1>
      <p>Upload cookies.txt for the server.</p>
      <input type="file" aria-label="cookies file" onChange={async (e) => {
        const f = e.target.files?.[0]
        if (!f) return
        const r = await fetch('/api/tube/cookies', { method: 'PUT', body: await f.arrayBuffer() })
        setMsg(`${r.status} ${await r.text()}`)
      }} />
      <p>{msg}</p>
    </main>
  )
}
