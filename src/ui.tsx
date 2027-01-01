import { useState, useEffect, useId, type ComponentProps, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, RefreshCw } from 'lucide-react'
import { api } from './api'

type SecretProps = Omit<ComponentProps<'input'>, 'type' | 'id'> & { label: string }

export function SecretField({ label, ...input }: SecretProps) {
  const id = useId()
  const [visible, reveal] = useState(false)
  const action = (visible ? 'Hide ' : 'Show ') + label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())
  return (
    <div
      className="secret-field"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) reveal(false)
      }}
    >
      <label htmlFor={id}>{label}</label>
      <div>
        <input
          {...input}
          id={id}
          type={visible ? 'text' : 'password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') reveal(false)
          }}
        />
        <button
          type="button"
          aria-label={action}
          title={action}
          aria-controls={id}
          onMouseDown={(event) => {
            if (document.activeElement === document.getElementById(id)) event.preventDefault()
          }}
          onClick={() => reveal((show) => !show)}
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      </div>
    </div>
  )
}

export function Load<T>({ path, children }: { path: string; children: (v: T) => ReactNode }) {
  const [pass, run] = useState(0)
  const [state, set] = useState<{ path: string; value?: T; error?: string }>()
  useEffect(() => {
    const c = new AbortController()
    set({ path })
    api<T>(path, undefined, c.signal).then(
      (value) => {
        if (!c.signal.aborted) set({ path, value })
      },
      (e) => {
        if (!c.signal.aborted) set({ path, error: e.message })
      },
    )
    return () => c.abort()
  }, [path, pass])
  if (state?.path === path && state.error)
    return (
      <div className="empty" role="alert">
        {state.error}
        <button onClick={() => run(pass + 1)}>
          <RefreshCw /> Retry
        </button>
      </div>
    )
  if (!state || state.path !== path || state.value === undefined)
    return (
      <div className="empty" role="status">
        <i className="spinner" />
        Loading…
      </div>
    )
  return children(state.value)
}
export function Pager({
  page,
  limit,
  total,
  set,
}: {
  page: number
  limit: number
  total: number
  set: (p: number) => void
}) {
  if (total <= limit) return null
  return (
    <div className="pager">
      <button
        type="button"
        aria-label="Previous page"
        disabled={page === 1}
        onClick={() => set(page - 1)}
      >
        <ArrowLeft />
      </button>
      <span>
        {page} / {Math.ceil(total / limit)}
      </span>
      <button
        type="button"
        aria-label="Next page"
        disabled={page * limit >= total}
        onClick={() => set(page + 1)}
      >
        <ArrowRight />
      </button>
    </div>
  )
}
export function Brand() {
  return (
    <div className="brand">
      <img alt="" src="/favicon.svg" />
      Aurel <span>Admin</span>
    </div>
  )
}
export function Initial({ name }: { name: string }) {
  return <span className="initial">{name.trim().slice(0, 1).toUpperCase()}</span>
}
