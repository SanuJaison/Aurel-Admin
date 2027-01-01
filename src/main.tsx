import { useEffect, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, ShieldCheck, FileImage, Users, Eye, LayoutDashboard, ShieldAlert } from 'lucide-react'
import { api, date, type Pending, type Auth, type Log, type List } from './api'
import { Brand, Load, Pager, SecretField } from './ui'
import { LockForm } from './security'
import './style.css'
import { Dashboard, ModeToggle } from './dashboard'

function SignIn({ enter, error }: { enter: (s: Pending) => void; error?: string }) {
  const [message, set] = useState(error)
  const [busy, wait] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const data = Object.fromEntries(new FormData(e.currentTarget))
    wait(true)
    set('')
    try {
      enter(await api<Pending>('login', data))
    } catch (err) {
      set((err as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <main className="access">
      <ModeToggle />
      <form onSubmit={submit}>
        <Brand />
        <h1>Administrator sign in</h1>
        <p>Enter your admin email and password. Your app lock comes next.</p>
        <label>
          Email
          <input type="email" required autoComplete="username" name="email" />
        </label>
        <SecretField label="Password" required autoComplete="current-password" name="password" />
        {message && <p role="alert">{message}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Checking…' : 'Sign in'} <ArrowRight />
        </button>
        <small className="signed">
          <ShieldCheck /> Admin actions are recorded · 30-minute session
        </small>
      </form>
    </main>
  )
}

const actionLabels: Record<string, string> = {
  'Viewed overview': 'Viewed the dashboard',
  'Viewed directory': 'Viewed the users list',
  'Opened workspace': 'Opened a read-only workspace',
  'Viewed profile': 'Viewed account details',
  'Viewed items': 'Viewed bucket list items',
  'Viewed media': 'Viewed the media gallery',
  'Opened file': 'Opened a file',
  'Banned account': 'Banned a user',
  'Unbanned account': 'Restored access',
  'Started account deletion': 'Started deleting an account',
  'Account deletion interrupted': 'Couldn’t finish deleting an account',
  'Deleted account': 'Deleted an account',
  'Changed password': 'Changed the admin password',
  'Set up app lock': 'Set up the admin app lock',
  'Changed app lock': 'Changed the admin app lock',
}
// Collapse consecutive refreshes on the current page. Keep the actual events intact.
function activityRows(events: Log[]) {
  const rows: (Log & { count: number })[] = []
  for (const e of events) {
    const last = rows.at(-1)
    if (
      last &&
      last.action === e.action &&
      last.target === e.target &&
      last.asset === e.asset &&
      Date.parse(last.at) - Date.parse(e.at) < 300000
    ) {
      last.count++
    } else rows.push({ ...e, count: 1 })
  }
  return rows
}
function Activity() {
  const [page, set] = useState(1)
  return (
    <>
      <div className="heading">
        <h1>Admin activity</h1>
        <p>Last 90 days</p>
      </div>
      <Load<List<Log>> path={'activity?page=' + page}>
        {(data) => (
          <section className="panel activity-feed">
            {activityRows(data.rows).map((e) => {
              const moderation = /account|banned/i.test(e.action)
              const Icon = moderation
                ? ShieldAlert
                : e.asset
                  ? FileImage
                  : e.target
                    ? Eye
                    : e.action === 'Viewed directory'
                      ? Users
                      : e.action === 'Viewed overview'
                        ? LayoutDashboard
                        : ShieldCheck
              const user = e.userName || e.userEmail || 'Deleted user'
              return (
                <article key={e._id} className={moderation ? 'moderation' : ''}>
                  <span className="activity-icon">
                    <Icon />
                  </span>
                  <div>
                    <b>{actionLabels[e.action] || e.action}</b>
                    {e.count > 1 && <span className="repeats">{e.count} times</span>}
                    {e.target && (
                      <small>
                        {user}
                        {e.userName && e.userEmail && ' · ' + e.userEmail}
                        {e.asset && ' · ' + (e.fileName || 'Removed file')}
                      </small>
                    )}
                  </div>
                  <time dateTime={e.at}>{date(e.at)}</time>
                </article>
              )
            })}
            {!data.rows.length && <p className="empty">No admin activity in the last 90 days</p>}
            <Pager page={page} limit={data.limit} total={data.total} set={set} />
          </section>
        )}
      </Load>
    </>
  )
}
// A second tab shares this browser's session cookie. Hide previously displayed
// information there too when the cookie changes, without sending any secrets.
const tabs = 'BroadcastChannel' in window ? new BroadcastChannel('aurel-admin-session') : null
async function relock() {
  const pending = await api<Pending>('lock', {})
  tabs?.postMessage('locked')
  return pending
}
// Coordinate open windows without writing an unlock flag or credentials to storage.
// Only the server decides whether the cookie is verified and still valid.
const openTab = (expires: string) => 'aurel-admin-active-' + expires
async function hasOpenTab(expires: string) {
  try {
    const state = await navigator.locks.query()
    return state.held?.some((lock) => lock.name === openTab(expires))
  } catch {
    return false
  }
}
function isRefresh() {
  return (
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type ===
    'reload'
  )
}
function App() {
  const [session, enter] = useState<Auth | null>()
  const [message, set] = useState('')
  useEffect(() => {
    api<Auth | null>('me')
      .then(async (s) => {
        if (!s || s.locked || isRefresh() || (await hasOpenTab(s.expires))) return s
        return relock()
      })
      .then(enter)
      .catch((e) => {
        set(e.message)
        enter(null)
      })
    const expire = () => {
      enter(null)
      set('Session expired. Sign in again.')
    }
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload()
    }
    const hide = () => {
      enter(null)
      set('Admin access changed in another tab. Sign in again.')
    }
    tabs?.addEventListener('message', hide)
    window.addEventListener('admin-expired', expire)
    window.addEventListener('pageshow', restored)
    return () => {
      tabs?.removeEventListener('message', hide)
      window.removeEventListener('admin-expired', expire)
      window.removeEventListener('pageshow', restored)
    }
  }, [])
  useEffect(() => {
    if (!session) return
    const deadline = Date.parse(session.expires)
    const checkExpiry = () => {
      if (Date.now() >= deadline) window.dispatchEvent(new Event('admin-expired'))
    }
    const id = setTimeout(checkExpiry, Math.max(0, deadline - Date.now()))
    document.addEventListener('visibilitychange', checkExpiry)
    let release: (() => void) | undefined
    if (!session.locked && navigator.locks) {
      const untilClosed = new Promise<void>((resolve) => {
        release = resolve
      })
      void navigator.locks
        .request(openTab(session.expires), { mode: 'shared' }, () => untilClosed)
        .catch(() => {})
    }
    return () => {
      release?.()
      document.removeEventListener('visibilitychange', checkExpiry)
      clearTimeout(id)
    }
  }, [session])
  async function logout() {
    try {
      await api('logout', {})
      tabs?.postMessage('logout')
      set('')
      enter(null)
    } catch {
      set('Sign out failed. Check your connection and try again.')
    }
  }
  async function lock() {
    enter(undefined)
    try {
      enter(await relock())
      set('')
    } catch {
      enter(null)
      set('Unable to confirm the lock. Sign in again.')
    }
  }
  if (session === undefined)
    return (
      <div className="empty">
        <i className="spinner" />
        Checking access…
      </div>
    )
  if (!session)
    return (
      <SignIn
        enter={(s) => {
          set('')
          history.replaceState(null, '', location.pathname)
          enter(s)
        }}
        error={message}
      />
    )
  if (session.locked)
    return (
      <main className="access">
        <ModeToggle />
        <LockForm
          session={session}
          done={(s) => {
            set('')
            enter(s)
          }}
          logout={logout}
          error={message}
        />
      </main>
    )
  return (
    <Dashboard
      session={session}
      done={enter}
      logout={logout}
      lock={lock}
      message={message}
      activity={<Activity />}
    />
  )
}
createRoot(document.getElementById('root')!).render(<App />)
