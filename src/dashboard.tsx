import { useCallback, useState, useEffect, useRef, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Moon,
  ChevronRight,
  Eye,
  History,
  Inbox,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  Sun,
  PanelLeft,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { Brand, Initial, Load } from './ui'
import { DirectoryPage, navigate } from './directory'
import { type Profile, type Session } from './api'
import { UserDetail } from './profile'
import { Mailbox, useUnread } from './inbox'
import { Security } from './security'
import './dashboard.css'

const modeKey = 'aurel-admin-theme'
function initialMode() {
  try {
    const saved = localStorage.getItem(modeKey)
    if (
      saved === 'light' ||
      saved === 'daylight' ||
      (saved === 'system' && matchMedia('(prefers-color-scheme: light)').matches)
    )
      return 'light'
  } catch {
    // Storage is optional.
  }
  return 'dark'
}
document.documentElement.dataset.admin = initialMode()
export function ModeToggle() {
  const [mode, setMode] = useState(document.documentElement.dataset.admin)
  const light = mode === 'light'
  const next = light ? 'dark' : 'light'
  const label = 'Switch to ' + next + ' mode'
  function change() {
    setMode(next)
    document.documentElement.dataset.admin = next
    try {
      localStorage.setItem(modeKey, next)
    } catch {
      // Keep the choice for this visit.
    }
  }
  return (
    <button className="mode-toggle" type="button" title={label} aria-label={label} onClick={change}>
      {light ? <Moon /> : <Sun />}
      <span>{light ? 'Dark' : 'Light'} mode</span>
    </button>
  )
}

function AccountPanel({ uid, close }: { uid: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      className="account-panel"
      ref={ref}
      aria-label="Account details"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section>
        <button className="panel-close" aria-label="Dismiss details" onClick={close}>
          <X />
        </button>
        <UserDetail uid={uid} />
      </section>
    </dialog>
  )
}
function Space({ uid, lock }: { uid: string; lock: () => void }) {
  const [details, open] = useState(false)
  const ref = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    const receive = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow || e.origin !== location.origin) return
      if (e.data === 'aurel-profile') open(true)
      if (e.data === 'aurel-session-ended') window.dispatchEvent(new Event('admin-expired'))
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])
  return (
    <section className="workspace">
      <div className="space-bar">
        <button onClick={() => navigate('users')} aria-label="Back to users">
          <ArrowLeft />
          <span>Users</span>
        </button>
        <span className="readonly">
          <Eye />
          Read only
        </span>
        <Load<Profile> path={'users/' + uid}>{(u) => <strong title={u.email}>{u.name}</strong>}</Load>
        <button aria-label="Account details" onClick={() => open(true)}>
          <UserRound />
          <span>Account details</span>
        </button>
        <button aria-label="Lock now" onClick={lock}>
          <LockKeyhole />
        </button>
      </div>
      <iframe
        title="User workspace"
        ref={ref}
        src={'/space/index.html?user=' + uid}
        referrerPolicy="no-referrer"
      />
      {details && <AccountPanel uid={uid} close={() => open(false)} />}
    </section>
  )
}
const pages = [
  ['overview', 'Overview', LayoutDashboard],
  ['users', 'Users', Users],
  ['inbox', 'Inbox', Inbox],
  ['activity', 'Admin activity', History],
  ['security', 'Security', ShieldCheck],
] as const
const route = () => location.hash.replace(/^#\//, '') || 'overview'
type Props = {
  session: Session
  done: (s: Session) => void
  logout: () => void
  lock: () => void
  message: string
  activity: ReactNode
}
export function Dashboard({ session, done, logout, lock, message, activity }: Props) {
  const [path, go] = useState(route),
    [drawer, open] = useState(false),
    [compact, collapse] = useState(false),
    [revision, refresh] = useState(0)
  const refreshInbox = useCallback(() => refresh((v) => v + 1), [])
  const unread = useUnread(revision)
  useEffect(() => {
    const wide = matchMedia('(min-width:881px)')
    const reset = () => open(false)
    wide.addEventListener('change', reset)
    const change = () => {
      go(route())
      open(false)
      window.scrollTo(0, 0)
    }
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') open(false)
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('keydown', close)
    return () => {
      wide.removeEventListener('change', reset)
      window.removeEventListener('hashchange', change)
      window.removeEventListener('keydown', close)
    }
  }, [])
  if (/^users\/[a-f0-9]{24}$/.test(path)) return <Space key={path} uid={path.slice(6)} lock={lock} />
  const [active, label] = pages.find(([id]) => id === path) || pages[0]
  const link = (id: string) => {
    open(false)
    navigate(id)
  }
  return (
    <div className={'console' + (drawer ? ' opened' : '') + (compact ? ' compact' : '')}>
      {drawer && <button aria-label="Dismiss menu" className="scrim" onClick={() => open(false)} />}
      <aside className="rail">
        <div className="flex">
          <Brand />
          <button className="mobile" onClick={() => open(false)} aria-label="Close menu">
            <X />
          </button>
        </div>
        <nav>
          {pages.map(([id, name, Icon], i) => (
            <div key={id}>
              {i === 0 && <small>Management</small>}
              {i === 4 && <small>Account</small>}
              <button
                title={name}
                aria-label={name}
                onClick={() => link(id)}
                aria-pressed={active === id}
              >
                <Icon />
                <span>{name}</span>
                {id === 'inbox' && unread > 0 && <b className="inbox-badge">{unread}</b>}
              </button>
            </div>
          ))}
        </nav>
        <div className="admin-account">
          <div>
            <Initial name={session.name} />
            <div>
              <b>{session.name}</b>
              <small>{session.email}</small>
            </div>
          </div>
          <button title="Sign out" aria-label="Sign out" onClick={logout}>
            <LogOut />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
      <div className="stage" inert={drawer || undefined}>
        <div className="admin-bar">
          <button className="mobile" onClick={() => open(true)} aria-label="Open menu">
            <Menu />
          </button>
          <button
            className="desktop"
            onClick={() => collapse(!compact)}
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <PanelLeft />
          </button>
          <span>Admin</span>
          <ChevronRight />
          <b>{label}</b>
          <div className="bar-tools">
            {active !== 'security' && (
              <button title="Refresh" aria-label="Refresh" onClick={() => refresh(revision + 1)}>
                <RefreshCw />
              </button>
            )}
            <ModeToggle />
            <button title="Lock now" aria-label="Lock now" onClick={lock}>
              <LockKeyhole />
            </button>
          </div>
        </div>
        <main key={active}>
          {message && <p role="alert">{message}</p>}
          {session.temporaryPassword && active !== 'security' && (
            <div className="reminder panel">
              <ShieldCheck />
              <span>You’re using a temporary password.</span>
              <button onClick={() => link('security')}>
                Change password
                <ArrowRight />
              </button>
            </div>
          )}
          {active === 'security' ? (
            <Security session={session} done={done} />
          ) : active === 'inbox' ? (
            <Mailbox revision={revision} refresh={refreshInbox} />
          ) : active === 'activity' ? (
            <div key={revision}>{activity}</div>
          ) : (
            <DirectoryPage dashboard={active === 'overview'} revision={revision} />
          )}
        </main>
      </div>
    </div>
  )
}
