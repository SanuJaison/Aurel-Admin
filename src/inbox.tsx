import { useEffect, useState, useRef, type FormEvent } from 'react'
import {
  ArrowLeft,
  Bell,
  Bug,
  Check,
  ChevronRight,
  Inbox as InboxIcon,
  MessageSquareText,
  Search,
  Send,
  X,
} from 'lucide-react'
import { api, date, type List } from './api'
import { Initial, Pager } from './ui'
import './inbox.css'

const filters = {
  all: 'All messages',
  unread: 'Unread',
  feedback: 'Feedback',
  problem: 'Problems',
  notification: 'Notifications',
}
type Kind = 'feedback' | 'problem' | 'notification'
const names = { feedback: 'Feedback', problem: 'Problem report', notification: 'Notification' }
type Person = { _id: string; name: string; email: string }
type Entry = {
  id: string
  subject: string
  name: string
  email: string
  kind: Kind
  unread: boolean
  preview: string
  updatedAt: string
}
type Thread = Entry & {
  count: number
  allowReplies: boolean
  messages: { at: string; from: string; body: string }[]
}
function useLive<T>(path: string, revision: number) {
  const [result, set] = useState<{ path: string; value: T }>()
  const [error, fail] = useState('')
  useEffect(() => {
    const cancel = new AbortController()
    let busy = false
    async function update() {
      if (busy || cancel.signal.aborted) return
      busy = true
      try {
        const value = await api<T>(path, undefined, cancel.signal)
        if (!cancel.signal.aborted) {
          set({ path, value })
          fail('')
        }
      } catch (e) {
        if (!cancel.signal.aborted) fail((e as Error).message)
      } finally {
        busy = false
      }
    }
    void update()
    const tick = () => {
      if (!document.hidden) void update()
    }
    const timer = setInterval(tick, 20000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      cancel.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [path, revision])
  return { data: result?.path === path ? result.value : undefined, error }
}
export function useUnread(revision: number) {
  return useLive<{ unread: number }>('inbox/unread', revision).data?.unread || 0
}

function Composer({ sent, revision }: { sent: (count: number) => void; revision: number }) {
  const [all, everyone] = useState(false)
  const [people, choose] = useState<Person[]>([])
  const [search, type] = useState(''),
    [q, query] = useState(''),
    [page, move] = useState(1)
  const [subject, title] = useState(''),
    [body, write] = useState('')
  const [allowReplies, allow] = useState(false)
  const [review, confirm] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState('')
  const [batch, renew] = useState(() => crypto.randomUUID())
  useEffect(() => {
    const t = setTimeout(() => {
      query(search.trim())
      move(1)
    }, 220)
    return () => clearTimeout(t)
  }, [search])
  const result = useLive<List<Person>>(
    'inbox/recipients?page=' + (all ? 1 : page) + '&q=' + encodeURIComponent(all ? '' : q),
    revision,
  )
  const list = result.data
  const count = all ? list?.total || 0 : people.length
  const ready = count > 0 && !!subject.trim() && !!body.trim() && !busy
  function toggle(person: Person) {
    choose(
      people.some((p) => p._id === person._id)
        ? people.filter((p) => p._id !== person._id)
        : [...people, person],
    )
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ready) return
    if (!review) {
      confirm(true)
      return
    }
    wait(true)
    fail('')
    try {
      const result = await api<{ sent: number }>('inbox/notifications', {
        subject,
        body,
        allowReplies,
        batch,
        recipients: all ? 'all' : people.map((p) => p._id),
      })
      sent(result.sent)
    } catch (e) {
      fail((e as Error).message)
      wait(false)
    }
  }
  return (
    <form className="panel composer" onSubmit={submit}>
      {review ? (
        <div className="preview-message">
          <h2>Review notification</h2>
          <p>
            {all
              ? 'All eligible users (' + count + ')'
              : people.map((p) => p.name + ' (' + p.email + ')').join(', ')}
          </p>
          <div className="parcel">
            <small>Aurel Admin · {allowReplies ? 'Replies allowed' : 'One-way notification'}</small>
            <h3>{subject}</h3>
            <p>{body}</p>
          </div>
          <p>This will appear in each recipient’s private inbox.</p>
        </div>
      ) : (
        <div className="compose-grid">
          <div className="recipients">
            <h3>Recipients</h3>
            <div className="audience">
              <button type="button" aria-pressed={!all} onClick={() => everyone(false)}>
                Select users
              </button>
              <button type="button" aria-pressed={all} onClick={() => everyone(true)}>
                All users
              </button>
            </div>
            {all ? (
              <p>
                Send to {count} eligible {count === 1 ? 'account' : 'accounts'}. Banned and admin accounts
                are excluded.
              </p>
            ) : (
              <>
                <div className="search">
                  <Search />
                  <input
                    type="search"
                    aria-label="Find recipients"
                    value={search}
                    placeholder="Search by name or email"
                    onChange={(e) => type(e.target.value)}
                  />
                </div>
                {people.length > 0 && (
                  <div className="chosen-people">
                    {people.map((p) => (
                      <button type="button" key={p._id} onClick={() => toggle(p)}>
                        {p.name}
                        <X />
                      </button>
                    ))}
                  </div>
                )}
                <div className="people-list">
                  {list?.rows.map((p) => {
                    const selected = people.some((o) => o._id === p._id)
                    return (
                      <button key={p._id} type="button" aria-pressed={selected} onClick={() => toggle(p)}>
                        <Initial name={p.name} />
                        <span>
                          {p.name}
                          <small>{p.email}</small>
                        </span>
                        {selected && <Check />}
                      </button>
                    )
                  })}
                  {list && !list.total && <p>No matching accounts</p>}
                </div>
                {list && <Pager total={list.total} limit={list.limit} page={page} set={move} />}
              </>
            )}
            {result.error && <p role="alert">{result.error}</p>}
          </div>
          <div className="compose-fields">
            <label>
              Subject
              <input
                maxLength={120}
                required
                value={subject}
                onChange={(e) => title(e.target.value)}
                placeholder="Notification title"
              />
            </label>
            <label>
              Message
              <textarea
                required
                maxLength={3000}
                rows={5}
                value={body}
                onChange={(e) => write(e.target.value)}
                placeholder="Write your notification…"
              />
            </label>
            <button
              className="reply-switch"
              type="button"
              role="switch"
              aria-checked={allowReplies}
              aria-label="Allow replies"
              onClick={() => allow(!allowReplies)}
            >
              <span>
                Allow replies
                <small>
                  {allowReplies
                    ? 'Each user can reply privately.'
                    : 'Recipients can read this message only.'}
                </small>
              </span>
              <i />
            </button>
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="compose-actions">
        {review && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              confirm(false)
              fail('')
              renew(crypto.randomUUID())
            }}
          >
            Edit notification
          </button>
        )}
        <button className="primary" disabled={!ready}>
          {review ? <Send /> : <ChevronRight />}
          {busy ? 'Sending…' : review ? 'Send notification' : 'Review notification'}
        </button>
      </div>
    </form>
  )
}
function Conversation({ id, revision, refresh }: { id: string; revision: number; refresh: () => void }) {
  const path = 'inbox/' + id
  const { data, error } = useLive<Thread>(path, revision)
  const [body, write] = useState(''),
    [busy, wait] = useState(false),
    [issue, fail] = useState('')
  const area = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (area.current) area.current.scrollTop = area.current.scrollHeight
  }, [data?.count])
  useEffect(() => {
    if (!data?.unread || document.hidden) return
    api(path + '/read', { count: data.count })
      .then(refresh)
      .catch((e) => fail(e.message))
  }, [data, path, refresh])
  async function reply(e: FormEvent) {
    e.preventDefault()
    if (!body.trim() || busy) return
    wait(true)
    fail('')
    try {
      await api(path + '/replies', { body })
      write('')
      refresh()
    } catch (e) {
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  if (!data) return <p role="status">{error || 'Loading conversation…'}</p>
  return (
    <section className="panel conversation">
      <div className="thread-title">
        <Initial name={data.name || 'User'} />
        <div>
          <h2>{data.subject}</h2>
          <p>
            {data.name} · {data.email} · {names[data.kind]}
          </p>
        </div>
      </div>
      <div className="thread-history" role="log" ref={area}>
        {data.messages.map((m, i) => (
          <div key={i} className={'parcel ' + m.from}>
            <small>
              {m.from === 'admin' ? 'Aurel Admin' : data.name} · {date(m.at)}
            </small>
            <p>{m.body}</p>
          </div>
        ))}
      </div>
      {(issue || error) && <p role="alert">{issue || error}</p>}
      {data.allowReplies ? (
        <form onSubmit={reply}>
          <textarea
            rows={3}
            aria-label="Reply"
            maxLength={3000}
            value={body}
            placeholder="Write a reply…"
            onChange={(e) => write(e.target.value)}
          />
          <button className="primary" disabled={!body.trim() || busy}>
            <Send />
            {busy ? 'Sending…' : 'Send reply'}
          </button>
        </form>
      ) : (
        <p>Replies are off for this notification.</p>
      )}
    </section>
  )
}

export function Mailbox({ revision, refresh }: { revision: number; refresh: () => void }) {
  const [filter, select] = useState('all'),
    [page, move] = useState(1)
  const [screen, open] = useState(''),
    [notice, tell] = useState('')
  return (
    <div className="maildesk">
      <div className="heading">
        <h1>{screen === 'new' ? 'New notification' : screen ? 'Conversation' : 'Inbox'}</h1>
        {screen ? (
          <button className="panel" onClick={() => open('')}>
            <ArrowLeft />
            Back to inbox
          </button>
        ) : (
          <button
            className="primary"
            onClick={() => {
              open('new')
              tell('')
            }}
          >
            <Bell />
            New notification
          </button>
        )}
      </div>
      {notice && (
        <div role="status" className="reminder panel">
          <Check />
          {notice}
        </div>
      )}
      {screen === 'new' ? (
        <Composer
          revision={revision}
          sent={(count) => {
            tell('Notification sent to ' + count + (count === 1 ? ' user.' : ' users.'))
            select('notification')
            move(1)
            open('')
            refresh()
          }}
        />
      ) : screen ? (
        <Conversation id={screen} revision={revision} refresh={refresh} />
      ) : (
        <>
          <div className="mail-filters">
            {Object.entries(filters).map(([key, name]) => (
              <button
                key={key}
                aria-pressed={filter === key}
                onClick={() => {
                  select(key)
                  move(1)
                  tell('')
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <Threads
            filter={filter}
            page={page}
            move={move}
            revision={revision}
            open={(id) => {
              open(id)
              tell('')
            }}
          />
        </>
      )}
    </div>
  )
}
function Threads({
  filter,
  page,
  move,
  revision,
  open,
}: {
  filter: string
  page: number
  move: (p: number) => void
  revision: number
  open: (id: string) => void
}) {
  const { data, error } = useLive<List<Entry>>('inbox?filter=' + filter + '&page=' + page, revision)
  useEffect(() => {
    if (data && !data.rows.length && page > 1) move(page - 1)
  }, [data, page, move])
  return (
    <section className="panel letters">
      {error && <p role="alert">{error}</p>}
      {data?.rows.map((t) => {
        const Icon = t.kind === 'problem' ? Bug : t.kind === 'feedback' ? MessageSquareText : Bell
        return (
          <button className="letter" key={t.id} onClick={() => open(t.id)}>
            <Icon />
            <span>
              <small>
                {names[t.kind]} · {t.name} · {t.email}
              </small>
              <b>{t.subject}</b>
              <span>{t.preview}</span>
            </span>
            {t.unread && <i aria-label="Unread" />}
            <time>{date(t.updatedAt)}</time>
            <ChevronRight />
          </button>
        )
      })}
      {!error && !data?.rows.length && (
        <p className="no-letters">
          <InboxIcon />
          {data
            ? filter === 'unread'
              ? 'You’re all caught up.'
              : 'No messages here yet.'
            : 'Loading inbox…'}
        </p>
      )}
      {data && <Pager total={data.total} limit={data.limit} page={page} set={move} />}
    </section>
  )
}
