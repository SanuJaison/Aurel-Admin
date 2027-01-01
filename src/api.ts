export type LockMethod = 'pin' | 'phrase' | 'pattern'
export type Session = {
  locked: false
  method: LockMethod
  temporaryPassword: boolean
  name: string
  email: string
  expires: string
}
export type Pending = { locked: true; method: LockMethod | null; expires: string }
export type Auth = Session | Pending
export type Device = {
  browser: string
  type: string
  os: string
  at: string
  scheme?: string
  platform?: string
  model?: string
  language?: string
  zone?: string
  app?: string
  display?: string
  browserVersion?: string
  osVersion?: string
  touch?: boolean
}
export type User = {
  _id: string
  name: string
  email: string
  createdAt: string
  updatedAt: string
  online?: boolean
  lastSeenAt?: string
  bannedAt?: string
  deletingAt?: string
  networkLocation?: { city?: string; region?: string; country: string; at: string }
  usage?: { items: number; completed: number; uploads: number; bytes: number }
  lastDevice?: Device
  shareDevice?: boolean
  shareNetwork?: boolean
  sharedLocation?: { latitude: number; longitude: number; sharedAt: string }
}
export type Category = {
  id: string
  name: string
  description: string
  icon: string
  color: string
  cover?: string
  isDefault: boolean
}
export type Profile = Omit<User, '_id'> & {
  id: string
  lockMethod?: string
  categories: Category[]
  items: number
  media: number
  preferences: Record<string, unknown>
  devices: { device?: Device; createdAt: string }[]
}
export type Entry = {
  id: string
  title: string
  notes: string
  description: string
  status: string
  priority: string
  starred: boolean
  tags: string[]
  categoryId: string
  targetDate?: string
  completedAt?: string
  currency: string
  estimatedBudget: number | null
  location: string
  createdAt: string
  updatedAt: string
  cover: number
  coverImage?: string
  media: string[]
  fields: { name: string; value: string }[]
  referenceLinks: { url: string; title: string; type: string; description: string }[]
}
export type Asset = {
  id: string
  name: string
  size: number
  mime: string
  createdAt: string
  url: string
  kind: string
}
export type Log = {
  _id: string
  at: string
  action: string
  target?: string
  asset?: string
  userName?: string
  userEmail?: string
  fileName?: string
}
export type List<T> = { rows: T[]; limit: number; total: number }
export type Counts = { users: number; online: number; banned: number; items: number; media: number }
export type Directory = List<User> & Counts
export type Summary = Counts & {
  rows: User[]
  devices: { _id: string; n: number }[]
  trend: { day: string; n: number }[]
}
export function network(u: Pick<User, 'networkLocation'>) {
  const place = u.networkLocation
  if (!place) return ''
  let country = place.country
  try {
    country = new Intl.DisplayNames(['en'], { type: 'region' }).of(country) || country
  } catch {
    /* fallback to country code */
  }
  return [place.city, place.region, country].filter(Boolean).join(', ')
}

export function locationLabel(u: Pick<User, 'networkLocation' | 'shareNetwork' | 'lastSeenAt'>) {
  if (u.shareNetwork === false) return 'Sharing off'
  return network(u) || (u.lastSeenAt ? 'No estimate available' : 'Awaiting first report')
}

export async function api<T>(path: string, data?: unknown, signal?: AbortSignal): Promise<T> {
  const r = await fetch('/api/admin/' + path, {
    method: data ? 'POST' : 'GET',
    cache: 'no-store',
    credentials: 'same-origin',
    signal,
    headers: { 'X-Aurel': 'admin', ...(data ? { 'Content-Type': 'application/json' } : {}) },
    body: data ? JSON.stringify(data) : undefined,
  })
  if (r.status === 204) return undefined as T
  const body = await r.json().catch(() => null)
  if ((r.status === 401 && path !== 'login') || r.status === 423)
    window.dispatchEvent(new Event('admin-expired'))
  if (!r.ok || !body) throw Error(body?.error?.message || 'Cannot reach the admin service.')
  return body.data
}
export const date = (v?: string) =>
  v ? new Date(v).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Unknown'
export const device = (d?: Device) =>
  d
    ? [d.type, d.model, d.os, [d.browser, d.browserVersion].filter(Boolean).join(' ')]
        .filter(Boolean)
        .join(' · ')
    : 'No device recorded'
export const attachment = (uid: string, id: string) => '/api/admin/users/' + uid + '/media/' + id
