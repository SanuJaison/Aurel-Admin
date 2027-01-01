import { useState, useEffect, useRef } from 'react'
import {
  Users,
  ArrowUpRight,
  Wifi,
  UserRoundX,
  Ban,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  Trash2,
  Search,
  Images,
  Layers3,
  MapPin,
  X,
  Monitor,
  Smartphone,
  Tablet,
  CircleHelp,
  RefreshCw,
} from 'lucide-react'
import { api, type Summary, type Directory, type User, network, locationLabel, date } from './api'
import { Initial, Pager } from './ui'

export function navigate(to: string) {
  location.hash = '/' + to
}
type Action = 'Ban' | 'Unban' | 'Delete'
type Selected = { user: User; action: Action }
function Confirm({
  target,
  close,
  done,
}: {
  target: Selected
  close: () => void
  done: (m: string) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [email, setEmail] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  const { user, action } = target
  const remove = action === 'Delete'
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || (remove && email !== user.email)) return
    wait(true)
    fail('')
    try {
      await api('users/' + user._id + '/moderate', {
        action: action.toLowerCase(),
        email: remove ? email : user.email,
      })
      done(user.name + (remove ? ' was deleted.' : action === 'Ban' ? ' was banned.' : ' was unbanned.'))
    } catch (e) {
      fail((e as Error).message)
      wait(false)
    }
  }
  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <form onSubmit={submit}>
        <div className="flex">
          <h2 id="confirm-title">
            {action} {user.name}?
          </h2>
          <button type="button" disabled={busy} onClick={close} aria-label="Cancel action">
            <X />
          </button>
        </div>
        <b>{user.email}</b>
        <p>
          {remove
            ? 'This permanently removes the account, its list, categories and all uploaded files. This cannot be undone.'
            : action === 'Ban'
              ? 'This signs the user out on all devices and blocks sign-in. Their data is kept until you unban or delete the account.'
              : 'They will be able to sign in again with their existing credentials.'}
        </p>
        {remove && (
          <label>
            Type the email above to confirm
            <input
              required
              autoComplete="off"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="confirm-actions">
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            className={action === 'Unban' ? 'primary' : 'destructive'}
            disabled={busy || (remove && email !== user.email)}
          >
            {busy ? 'Please wait…' : action + ' account'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
function Report({ u }: { u: User }) {
  const d = u.lastDevice
  const point = u.sharedLocation
  const usage = u.usage
  const details = [
    ['Network estimate', locationLabel(u)],
    ['Estimated on', u.networkLocation && date(u.networkLocation.at)],
    ['Shared location', point ? point.latitude + '°, ' + point.longitude + '°' : 'Not shared'],
    point
      ? ['Shared on', date(point.sharedAt)]
      : ['Network sharing', u.shareNetwork === false ? 'Off' : 'On'],
    ['Time zone', d?.zone],
    ['Language', d?.language],
    ['Joined', date(u.createdAt)],
    ['Last online', u.lastSeenAt && date(u.lastSeenAt)],
  ]
  const device = [
    ['Device', d && [d.type, d.model].filter(Boolean).join(' · ')],
    ['Platform', d?.platform || d?.os],
    ['Platform version', d?.osVersion],
    ['Browser', d && [d.browser, d.browserVersion].filter(Boolean).join(' ')],
    ['Screen', d?.display],
    ['Touch input', d?.touch === undefined ? null : d.touch ? 'Yes' : 'No'],
    ['App', d?.app],
    ['Reported', d?.at && date(d.at)],
  ]
  function facts(rows: (string | null | undefined)[][]) {
    return (
      <dl>
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
    )
  }
  return (
    <section id={'report-' + u._id} className="report" aria-label={'Details for ' + u.name}>
      <div className={!d ? 'pending-report' : undefined}>
        <h3>
          <MapPin /> {d ? 'Location and activity' : 'Location and device'}
        </h3>
        {facts(
          !d
            ? [
                ['Joined', date(u.createdAt)],
                ['Network estimate', locationLabel(u)],
                [
                  'Shared location',
                  point ? point.latitude + '°, ' + point.longitude + '°' : 'Not shared',
                ],
                ['Device details', u.shareDevice === false ? 'Sharing off' : 'Awaiting first report'],
              ]
            : details,
        )}
        {!d && (
          <p>
            Device and location details update when the user unlocks Aurel, according to their sharing
            settings.
          </p>
        )}
        {d && !u.networkLocation && !point && u.shareNetwork !== false && (
          <p>
            {u.lastSeenAt
              ? 'The network did not provide a location.'
              : 'The user needs to open and unlock Aurel to send an estimate.'}
          </p>
        )}
      </div>
      {d && (
        <div>
          <h3>
            <Monitor /> Last device
          </h3>
          {facts(device)}
          {u.shareDevice === false && <p>Additional device sharing is off.</p>}
        </div>
      )}
      {usage && (
        <div className="usage">
          {facts([
            ['List items', usage.items.toLocaleString()],
            ['Completed', usage.completed.toLocaleString()],
            ['Uploads', usage.uploads.toLocaleString()],
            ['Storage used', formatBytes(usage.bytes)],
          ])}
        </div>
      )}
    </section>
  )
}
function formatBytes(bytes: number) {
  const unit = Math.min(4, Math.floor(Math.log(Math.max(1, bytes)) / Math.log(1024)))
  return (
    (bytes / 1024 ** unit).toLocaleString(undefined, { maximumFractionDigits: 1 }) +
    ' ' +
    ['B', 'KiB', 'MiB', 'GiB', 'TiB'][unit]
  )
}
function Row({ u, choose, single }: { u: User; choose?: (target: Selected) => void; single: boolean }) {
  const [expanded, expand] = useState<boolean>()
  const visible = expanded ?? single
  const device = u.lastDevice
  const Icon = device?.type === 'Phone' ? Smartphone : device?.type === 'Tablet' ? Tablet : Monitor
  const shared = u.sharedLocation
  const town = network(u)
  const action = u.bannedAt ? 'Unban' : 'Ban'
  const open = () => navigate('users/' + u._id)
  return (
    <>
      <div className="user-row" onClick={open}>
        <button className="person" aria-label={'Open ' + u.name + '’s space'}>
          <Initial name={u.name} />
          <span>
            <b title={u.name}>{u.name}</b>
            <small title={u.email}>{u.email}</small>
          </span>
        </button>
        <div className="location">
          <MapPin />
          <div>
            <span>
              {town || (shared ? shared.latitude + '°, ' + shared.longitude + '°' : locationLabel(u))}
            </span>
            {town && <small>Network estimate</small>}
            {shared && !town && <small>Shared by user</small>}
          </div>
        </div>
        <button
          type="button"
          className="device-toggle"
          aria-expanded={visible}
          aria-controls={visible ? 'report-' + u._id : undefined}
          aria-label={(visible ? 'Hide' : 'Show') + ' device and location for ' + u.name}
          onClick={(e) => {
            e.stopPropagation()
            expand(!visible)
          }}
        >
          <Icon />
          <span>
            {device ? device.model || device.os : 'Awaiting report'}
            <small>
              {device
                ? [device.type, device.browser].join(' · ')
                : u.shareDevice === false
                  ? 'Sharing off'
                  : 'Device details'}
            </small>
          </span>
          <ChevronDown />
        </button>
        <div className="row-status">
          <span className={'badge ' + (u.bannedAt ? 'bad' : u.online ? 'on' : 'off')}>
            <i />
            {u.deletingAt ? 'Cleanup pending' : u.bannedAt ? 'Banned' : u.online ? 'Online' : 'Offline'}
          </span>
          {!u.online && u.lastSeenAt && !u.bannedAt && <small>Last seen {date(u.lastSeenAt)}</small>}
        </div>
        {choose ? (
          <div className="moderate" onClick={(e) => e.stopPropagation()}>
            {!u.deletingAt && (
              <button className={u.bannedAt ? 'restore' : ''} onClick={() => choose({ user: u, action })}>
                {u.bannedAt ? <ShieldCheck /> : <Ban />}
                {action}
              </button>
            )}
            <button className="remove" onClick={() => choose({ user: u, action: 'Delete' })}>
              <Trash2 />
              {u.deletingAt ? 'Retry deletion' : 'Delete'}
            </button>
          </div>
        ) : (
          <small className="joined">{date(u.createdAt)}</small>
        )}
        <button className="chev" aria-label={'View space for ' + u.email} title="View space">
          <ChevronRight />
        </button>
      </div>
      {visible && <Report u={u} />}
    </>
  )
}
function Charts({ data }: { data: Summary }) {
  const total = data.trend.reduce((n, r) => n + r.n, 0)
  const peak = Math.max(1, ...data.trend.map((d) => d.n))
  const groups = [
    ['Desktop', Monitor],
    ['Phone', Smartphone],
    ['Tablet', Tablet],
    ['Unknown', CircleHelp],
  ] as const
  let progress = 0
  const parts = groups.map(([name, Icon], i) => {
    const count = data.devices.find((d) => d._id === name)?.n || 0
    const length = (count * 100) / (data.users || 1)
    const part = {
      name,
      Icon,
      count,
      length,
      from: progress,
      color: ['var(--accent)', 'var(--green)', 'var(--gold)', 'var(--low)'][i],
    }
    progress += length
    return part
  })
  return (
    <div className="charts">
      <div className="panel trend">
        <div className="flex">
          <h3>New users</h3>
          <small>Last 14 days · UTC</small>
        </div>
        <strong>{total}</strong>
        <div className="bars">
          {data.trend.map(({ day, n }) => (
            <div
              key={day}
              title={day + ' · ' + n + ' new users'}
              aria-label={day + ' · ' + n + ' new users'}
            >
              <span style={{ height: (n * 100) / peak + '%' }} className={n ? 'raised' : ''} />
              <small>{day.slice(-2)}</small>
            </div>
          ))}
        </div>
      </div>
      <div className="panel devices">
        <div className="flex">
          <h3>Devices</h3>
          <small>Last used</small>
        </div>
        <div>
          <div className="donut">
            <svg viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="51" stroke="var(--rim)" />
              {parts.map(
                (p) =>
                  p.count > 0 && (
                    <circle
                      key={p.name}
                      cx="60"
                      cy="60"
                      r="51"
                      pathLength="100"
                      stroke={p.color}
                      strokeDasharray={p.length + ' 100'}
                      strokeDashoffset={-p.from}
                    />
                  ),
              )}
            </svg>
            <b>
              {data.users}
              <small>Users</small>
            </b>
          </div>
          <div>
            {parts.map(({ name, Icon, count, color }) => (
              <div className="device-line" key={name}>
                <Icon style={{ color }} />
                {name}
                <b>{count}</b>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
function Dashboard({ data }: { data: Summary }) {
  const values = [
    ['Total users', data.users, Users],
    ['Online now', data.online, Wifi],
    ['Bucket list items', data.items, Layers3],
    ['Uploads', data.media, Images],
    ['Banned', data.banned, UserRoundX],
  ] as const
  return (
    <>
      <section className="metrics">
        {values.map(([label, n, Icon]) => (
          <div className="panel" key={label}>
            <span>
              <Icon />
            </span>
            <small>{label}</small>
            <strong>{n.toLocaleString()}</strong>
          </div>
        ))}
      </section>
      <Charts data={data} />
      <section className="panel records recent">
        <div className="flex records-title">
          <h3>Recently joined</h3>
          <button onClick={() => navigate('users')}>
            View all <ArrowUpRight />
          </button>
        </div>
        <Rows users={data.rows} />
      </section>
    </>
  )
}
function Rows({ users, choose }: { users: User[]; choose?: (s: Selected) => void }) {
  return (
    <>
      <div className="user-row column-labels">
        <span>User</span>
        <span>Location</span>
        <span>Device</span>
        <span>Status</span>
        <span>{choose ? 'Actions' : 'Joined'}</span>
        <span />
      </div>
      {users.map((u) => (
        <Row key={u._id} u={u} choose={choose} single={!!choose && users.length === 1} />
      ))}
      {!users.length && (
        <div className="empty">
          <Users />
          No users to show
        </div>
      )}
    </>
  )
}
export function DirectoryPage({ dashboard, revision }: { dashboard: boolean; revision: number }) {
  const [search, type] = useState(''),
    [q, query] = useState(''),
    [status, filter] = useState('all'),
    [page, move] = useState(1)
  const [target, choose] = useState<Selected | null>(null)
  const [data, set] = useState<Directory | Summary>(),
    [error, fail] = useState(''),
    [pass, reload] = useState(0),
    [notice, tell] = useState('')
  const path = dashboard ? 'overview' : 'users?' + new URLSearchParams({ q, page: String(page), status })
  useEffect(() => {
    const t = setTimeout(() => {
      query(search.trim())
      move(1)
    }, 220)
    return () => clearTimeout(t)
  }, [search])
  useEffect(() => {
    const controller = new AbortController()
    let loading = false
    async function load() {
      if (loading) return
      loading = true
      try {
        const result = await api<Directory | Summary>(path, undefined, controller.signal)
        if (controller.signal.aborted) return
        if ('total' in result && page > 1 && !result.rows.length) {
          move(page - 1)
          return
        }
        set(result)
        fail('')
      } catch (err) {
        if (!controller.signal.aborted) fail((err as Error).message)
      } finally {
        loading = false
      }
    }
    void load()
    const tick = () => {
      if (!document.hidden) void load()
    }
    const timer = setInterval(tick, 25000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      controller.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [path, revision, pass, page])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => tell(''), 4500)
    return () => clearTimeout(t)
  }, [notice])
  return (
    <>
      <div className="heading">
        <h1>{dashboard ? 'Overview' : 'Users'}</h1>
        {dashboard ? (
          <span className="live">
            <i />
            Live overview
          </span>
        ) : (
          <div className="search">
            <Search />
            <input
              type="search"
              aria-label="Find users"
              placeholder="Name, email or account ID"
              value={search}
              onChange={(e) => type(e.target.value)}
            />
          </div>
        )}
      </div>
      {notice && (
        <div className="reminder panel" role="status">
          <ShieldCheck />
          {notice}
        </div>
      )}
      {error && (
        <div role="alert">
          {error}
          <button onClick={() => reload(pass + 1)}>
            <RefreshCw />
            Retry
          </button>
        </div>
      )}
      {!data && !error && (
        <div className="empty">
          <i className="spinner" />
        </div>
      )}
      {data && 'trend' in data && <Dashboard data={data} />}
      {data && 'total' in data && (
        <div className="panel records">
          <div className="tabs">
            {['all', 'online', 'offline', 'banned'].map((k, i) => (
              <button
                key={k}
                aria-pressed={k === status}
                onClick={() => {
                  filter(k)
                  move(1)
                }}
              >
                {['All users', 'Online', 'Offline', 'Banned'][i]}{' '}
                <em>
                  {[data.users, data.online, data.users - data.online - data.banned, data.banned][i]}
                </em>
              </button>
            ))}
          </div>
          <Rows users={data.rows} choose={choose} />
          <Pager page={page} set={move} limit={data.limit} total={data.total} />
        </div>
      )}
      {target && (
        <Confirm
          target={target}
          close={() => {
            choose(null)
            reload(pass + 1)
          }}
          done={(m) => {
            choose(null)
            tell(m)
            reload(pass + 1)
          }}
        />
      )}
    </>
  )
}
