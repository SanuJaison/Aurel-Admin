import { useEffect, useEffectEvent, useRef } from 'react'

// Only mounted lock screens pass a method. Never auto-submit setup or edits.
export function useAutoUnlock(
  method: 'pin' | 'phrase' | 'pattern' | null,
  value: string,
  busy: boolean,
  verify: (candidate: string) => Promise<void>,
) {
  const sent = useRef<string | null>(null)
  const inFlight = useRef(false)
  const previous = useRef('')
  const deleting = useRef(false)

  async function check(candidate: string) {
    if (!method || busy || inFlight.current) return
    if (method === 'pattern' ? candidate.length < 5 : candidate.trim().length < 6) return
    sent.current = candidate
    inFlight.current = true
    try {
      await verify(candidate)
    } finally {
      inFlight.current = false
    }
  }

  const afterPause = useEffectEvent((candidate: string) => {
    if (value === candidate && sent.current !== candidate) void check(candidate)
  })
  useEffect(() => {
    if (previous.current !== value) {
      deleting.current = previous.current.startsWith(value)
      previous.current = value
      sent.current = null
    }
    if (!method || method === 'pattern' || busy || deleting.current || value.trim().length < 6) return
    if (sent.current === value) return
    const delay = method === 'phrase' ? 950 : value.length === 12 ? 0 : 500
    const timer = setTimeout(() => afterPause(value), delay)
    return () => clearTimeout(timer)
  }, [method, value, busy])

  return check
}
