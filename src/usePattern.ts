import { useRef, useState, type PointerEvent } from 'react'

type GridEvent = PointerEvent<HTMLDivElement>
export type Drawing = { complete?: (pattern: string) => void; busy?: boolean }

export function usePattern(value: string, change: (path: string) => void, { complete, busy }: Drawing) {
  const stroke = useRef<{ id: number; path: string; start: number; x: number; y: number } | null>(null)
  const [manual, setManual] = useState(false)

  function sample(e: GridEvent) {
    const s = stroke.current
    if (!s || s.id !== e.pointerId) return
    const box = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - box.left) * 3) / box.width
    const y = ((e.clientY - box.top) * 3) / box.height
    const dx = x - s.x,
      dy = y - s.y
    const before = s.path
    // Include dots crossed between pointer events, in travel order.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 10))
    for (let i = 1; i <= steps; i++) {
      const px = s.x + (dx * i) / steps,
        py = s.y + (dy * i) / steps
      if (px < 0 || px >= 3 || py < 0 || py >= 3 || Math.hypot((px % 1) - 0.5, (py % 1) - 0.5) > 0.31)
        continue
      const id = String(1 + Math.floor(px) + 3 * Math.floor(py))
      if (!s.path.includes(id)) s.path += id
    }
    s.x = x
    s.y = y
    if (s.path !== before) change(s.path)
  }

  function cancel(e: GridEvent) {
    if (stroke.current?.id !== e.pointerId) return
    stroke.current = null
    change('')
  }

  return {
    manual: !!complete && manual && value.length >= 5,
    tap(id: string) {
      if (!busy && !value.includes(id)) {
        setManual(true)
        change(value + id)
      }
    },
    handlers: {
      onPointerDown(e: GridEvent) {
        if (busy || !e.isPrimary || e.button !== 0 || stroke.current) return
        const box = e.currentTarget.getBoundingClientRect()
        stroke.current = {
          id: e.pointerId,
          path: value,
          start: value.length,
          x: ((e.clientX - box.left) * 3) / box.width,
          y: ((e.clientY - box.top) * 3) / box.height,
        }
        e.currentTarget.setPointerCapture(e.pointerId)
        sample(e)
      },
      onPointerMove: sample,
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onPointerUp(e: GridEvent) {
        const s = stroke.current
        if (!s || s.id !== e.pointerId) return
        sample(e)
        stroke.current = null
        if (!complete) return
        if (s.path.length - s.start < 2) {
          setManual(true)
          return
        }
        setManual(false)
        if (s.path.length < 5) change('')
        else complete(s.path)
      },
    },
  }
}
