import { useState, type FormEvent } from 'react'
import { usePattern, type Drawing } from './usePattern'
import { useAutoUnlock } from './useAutoUnlock'
import { Grid3X3, KeyRound, RotateCcw, Waypoints, ArrowRight, Check } from 'lucide-react'
import { api, type LockMethod, type Pending, type Session } from './api'
import { Brand, SecretField } from './ui'

const methods = {
  pin: { name: 'PIN', icon: Grid3X3, help: 'Use 6 to 12 digits.' },
  phrase: { name: 'Passphrase', icon: KeyRound, help: 'Use at least 6 characters and up to 72 bytes.' },
  pattern: { name: 'Pattern', icon: Waypoints, help: 'Draw or tap at least 5 different dots.' },
}
const dots = Array.from({ length: 9 }, (_, i) => String(i + 1))
const point = (dot: string) => {
  const n = Number(dot) - 1
  return [(n % 3) * 100 + 50, Math.floor(n / 3) * 100 + 50]
}

type FieldProps = Drawing & {
  label: string
  method: LockMethod
  name: string
  value: string
  change: (v: string) => void
}
function LockField({ method, label, name, value, change, ...options }: FieldProps) {
  const { handlers, tap, manual } = usePattern(value, change, options)
  const isPin = method === 'pin'
  if (method !== 'pattern')
    return (
      <SecretField
        key={method}
        label={label}
        name={name}
        autoComplete="off"
        required
        inputMode={isPin ? 'numeric' : 'text'}
        maxLength={isPin ? 12 : 72}
        minLength={6}
        value={value}
        onChange={(e) => change(isPin ? e.target.value.replace(/\D/g, '') : e.target.value)}
      />
    )
  return (
    <div role="group" aria-label={label} className="pattern">
      <div>
        <b>{label}</b>
        <button type="button" disabled={options.busy} onClick={() => change('')}>
          <RotateCcw />
          Clear
        </button>
      </div>
      <div className="dots" {...handlers}>
        <svg viewBox="0 0 300 300" aria-hidden="true">
          <polyline points={[...value].map((dot) => point(dot).join(',')).join(' ')} />
        </svg>
        {dots.map((dot) => (
          <button
            type="button"
            key={dot}
            aria-label={'Dot ' + dot}
            aria-pressed={value.includes(dot)}
            disabled={options.busy}
            onClick={(e) => {
              if (e.detail === 0) tap(dot)
            }}
          />
        ))}
      </div>
      <small aria-live="polite">{value.length} of 9 dots selected</small>
      {manual && (
        <button className="primary" type="submit" disabled={options.busy}>
          Unlock
        </button>
      )}
    </div>
  )
}

type Done = (session: Session) => void
type LockProps = { done: Done; error?: string } & (
  { session: Pending; logout: () => void } | { session: Session; logout?: never }
)
export function LockForm({ session, done, error, logout }: LockProps) {
  const edit = !session.locked
  const setup = edit || !session.method
  const [method, choose] = useState<LockMethod>(session.method || 'pin')
  const [message, say] = useState('')
  const [busy, wait] = useState(false)
  const [current, setCurrent] = useState('')
  const [secret, setSecret] = useState('')
  const [confirm, setConfirm] = useState('')
  const [repeat, setRepeat] = useState(false)
  const drawing = method === 'pattern' && setup
  const name = methods[method].name
  function select(m: LockMethod) {
    choose(m)
    setSecret('')
    setConfirm('')
    setRepeat(false)
    say('')
  }
  const [composing, compose] = useState(false)
  const unlock = useAutoUnlock(setup ? null : method, secret, busy || composing, submit)
  async function submit(candidate = secret) {
    if (busy) return
    if (edit && current.length < (session.method === 'pattern' ? 5 : 6))
      return say('Enter your current app lock.')
    if (method === 'pattern' && candidate.length < 5) return say(methods.pattern.help)
    if (drawing && !repeat) {
      setRepeat(true)
      say('')
      return
    }
    if (setup && secret !== confirm) return say('The two entries don’t match.')
    wait(true)
    say('')
    try {
      const data = setup
        ? { method, secret, confirm, ...(edit ? { current } : {}) }
        : { secret: candidate }
      const next = await api<Session>(edit ? 'security/lock' : 'unlock', data)
      setCurrent('')
      select(next.method)
      done(next)
    } catch (err) {
      say((err as Error).message)
      if (!setup && method === 'pattern') setSecret('')
    } finally {
      wait(false)
    }
  }
  return (
    <form
      className="lock-form"
      onCompositionStart={() => compose(true)}
      onCompositionEnd={() => compose(false)}
      onSubmit={(e) => {
        e.preventDefault()
        if (setup) void submit()
        else void unlock(secret)
      }}
    >
      {edit ? (
        <h2>Change app lock</h2>
      ) : (
        <>
          <Brand />
          <h1>{setup ? 'Choose your app lock' : 'Unlock Aurel Admin'}</h1>
        </>
      )}
      <p>
        {setup
          ? 'Keep your lock separate from your sign-in password.'
          : 'Enter your ' + name.toLowerCase() + ' to view user records. Admin actions are recorded.'}
      </p>
      {setup && (
        <div role="group" aria-label="Lock method" className="methods">
          {(Object.keys(methods) as LockMethod[]).map((m) => {
            const { icon: Icon, name } = methods[m]
            return (
              <button
                key={m}
                type="button"
                disabled={busy}
                aria-pressed={m === method}
                onClick={() => {
                  if (m !== method) select(m)
                }}
              >
                <Icon />
                {name}
              </button>
            )
          })}
        </div>
      )}
      {(setup || method === 'pattern') && <small>{methods[method].help}</small>}
      {edit && (
        <div className="current-field">
          <LockField
            name="current"
            method={session.method}
            label={'Current ' + methods[session.method].name}
            value={current}
            change={setCurrent}
          />
        </div>
      )}
      <div className="lock-next">
        {!repeat && (
          <LockField
            name="secret"
            method={method}
            label={(edit ? 'New ' : '') + name}
            value={secret}
            busy={busy}
            complete={setup ? undefined : unlock}
            change={(v) => {
              setSecret(v)
              if (method !== 'pattern') say('')
            }}
          />
        )}
        {setup && (!drawing || repeat) && (
          <LockField
            name="confirm"
            method={method}
            label={'Confirm ' + name}
            value={confirm}
            change={setConfirm}
          />
        )}
        {repeat && (
          <button type="button" onClick={() => select(method)}>
            Start again
          </button>
        )}
      </div>
      {(message || error) && <p role="alert">{message || error}</p>}
      {setup ? (
        <button className="primary" disabled={busy}>
          {busy
            ? 'Checking…'
            : drawing && !repeat
              ? 'Continue'
              : edit
                ? 'Save app lock'
                : 'Set app lock'}
          <ArrowRight />
        </button>
      ) : (
        <small role="status">
          {busy
            ? 'Checking…'
            : method === 'pattern'
              ? 'Lift your finger to unlock.'
              : 'Checks automatically when you stop typing.'}
        </small>
      )}
      {logout && (
        <button type="button" disabled={busy} onClick={logout}>
          Sign out
        </button>
      )}
    </form>
  )
}

export function Security({ session, done }: { session: Session; done: Done }) {
  const [busy, wait] = useState(false)
  const [error, say] = useState('')
  const [saved, setSaved] = useState('')
  const [lock, showLock] = useState(false)
  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form))
    setSaved('')
    if (data.password !== data.confirmPassword) return say('Passwords don’t match.')
    say('')
    wait(true)
    try {
      const updated = await api<Session>('security/password', data)
      form.reset()
      done(updated)
      setSaved('Password changed.')
    } catch (err) {
      say((err as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="heading">
        <h1>Security</h1>
        <p>{session.email}</p>
      </div>
      {saved && (
        <div role="status" className="reminder panel">
          <Check />
          {saved} Other sessions have been signed out.
        </div>
      )}
      <div className="security panel">
        <div className="tabs">
          <button
            aria-pressed={!lock}
            onClick={() => {
              showLock(false)
              setSaved('')
              say('')
            }}
          >
            <KeyRound />
            Password
          </button>
          <button
            aria-pressed={lock}
            onClick={() => {
              showLock(true)
              setSaved('')
              say('')
            }}
          >
            <Grid3X3 />
            App lock
          </button>
        </div>
        {!lock ? (
          <form onSubmit={changePassword} className="password-form">
            <h2>Change password</h2>
            <p>
              {session.temporaryPassword ? 'Replace your temporary password. ' : ''}Use at least 10
              characters and up to 72 bytes.
            </p>
            <SecretField
              label="New password"
              required
              minLength={10}
              maxLength={72}
              name="password"
              autoComplete="new-password"
            />
            <SecretField
              label="Confirm new password"
              required
              minLength={10}
              maxLength={72}
              name="confirmPassword"
              autoComplete="new-password"
            />
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="primary">
              <KeyRound />
              {busy ? 'Saving…' : 'Change password'}
            </button>
          </form>
        ) : (
          <section>
            <LockForm
              session={session}
              done={(s) => {
                done(s)
                setSaved('App lock changed.')
              }}
            />
          </section>
        )}
      </div>
    </>
  )
}
