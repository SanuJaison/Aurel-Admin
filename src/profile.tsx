import { useState } from 'react'
import { Download, ChevronDown, MapPin, Monitor, FileType, LockKeyhole } from 'lucide-react'
import {
  type Profile,
  type Entry,
  type Asset,
  type List,
  date,
  device,
  locationLabel,
  attachment,
} from './api'
import { Pager, Load, Initial } from './ui'

function Note({ title, text }: { title: string; text?: string }) {
  return text ? (
    <div className="note">
      <small>{title}</small>
      <p>{text}</p>
    </div>
  ) : null
}
function FileCard({ file }: { file: Asset }) {
  const [failed, fail] = useState(false)
  return (
    <div className="asset">
      <div className="preview">
        {failed ? (
          <p>Preview unavailable</p>
        ) : file.kind === 'image' ? (
          <img loading="lazy" src={file.url} alt={file.name} onError={() => fail(true)} />
        ) : file.kind === 'video' ? (
          <video controls playsInline preload="none" src={file.url} onError={() => fail(true)} />
        ) : file.kind === 'audio' ? (
          <audio controls preload="none" src={file.url} onError={() => fail(true)} />
        ) : (
          <FileType />
        )}
      </div>
      <div className="caption">
        <div>
          <b>{file.name}</b>
          <small>
            {file.mime} · {Math.ceil(file.size / 1024).toLocaleString()} KB
          </small>
          <small>{date(file.createdAt)}</small>
        </div>
        <a download={file.name} aria-label={'Download ' + file.name} href={file.url}>
          <Download />
        </a>
      </div>
    </div>
  )
}

function ItemRow({ item, profile }: { item: Entry; profile: Profile }) {
  const category = profile.categories.find((c) => c.id === item.categoryId)
  return (
    <details className="entry">
      <summary>
        <span>
          {item.starred ? '★ ' : ''}
          {item.title}
          <small>
            {category?.name} · {item.status} · {item.priority}
          </small>
        </span>
        <ChevronDown />
      </summary>
      <div className="notes">
        <Note title="Description" text={item.description} />
        <Note title="Notes" text={item.notes} />
        <Note title="Location" text={item.location} />
        <Note title="Target date" text={item.targetDate} />
        <Note title="Completed" text={item.completedAt} />
        <Note title="Tags" text={item.tags.join(' · ')} />
        {item.estimatedBudget != null && (
          <Note title="Budget" text={item.currency + ' ' + item.estimatedBudget} />
        )}
        {item.fields.map((f, i) => (
          <Note key={i} title={f.name} text={f.value} />
        ))}
        {item.referenceLinks.map((l, i) => (
          <div key={i}>
            <small>{l.type}</small>
            <a href={l.url} rel="noreferrer noopener" target="_blank">
              {l.title || l.url}
            </a>
            <p>{l.description}</p>
            <small>{l.url}</small>
          </div>
        ))}
        {item.coverImage && (
          <a download href={attachment(profile.id, item.coverImage)}>
            Download cover
          </a>
        )}
        {item.media.map((id, i) => (
          <a key={id} download href={attachment(profile.id, id)}>
            Download attachment {i + 1}
          </a>
        ))}
        <small>
          Created {date(item.createdAt)} · Updated {date(item.updatedAt)}
        </small>
      </div>
    </details>
  )
}
function DeviceDetails({ data }: { data: Profile['lastDevice'] }) {
  if (!data) return <p>Waiting for the next sign-in or unlock.</p>
  return (
    <div>
      {device(data)}
      <small>
        {[
          data.app,
          data.platform,
          data.osVersion && 'Platform version ' + data.osVersion,
          data.display,
          data.scheme && data.scheme + ' mode',
          data.touch === undefined ? '' : data.touch ? 'Touch enabled' : 'No touch',
          data.language,
          data.zone,
        ]
          .filter(Boolean)
          .join(' · ')}
      </small>
    </div>
  )
}
function Overview({ user }: { user: Profile }) {
  const point = user.sharedLocation
  return (
    <div className="overview">
      <div>
        <small>Account status</small>
        {user.bannedAt ? 'Banned' : 'Active'}
      </div>
      <div>
        <small>Registered</small>
        {date(user.createdAt)}
      </div>
      <div>
        <small>
          <LockKeyhole />
          App lock
        </small>
        {user.lockMethod ? 'Enabled' : 'Setup pending'}
      </div>
      <div>
        <small>
          <MapPin />
          Approximate location
        </small>
        {point ? (
          <>
            {point.latitude}°, {point.longitude}°<small>Shared {date(point.sharedAt)}</small>
          </>
        ) : (
          'Not shared'
        )}
      </div>
      <div className="wide">
        <small>
          <Monitor />
          Last device
        </small>
        <DeviceDetails data={user.lastDevice} />
        {user.shareDevice === false && <small>Additional device sharing is off.</small>}
        {user.lastDevice && <small>{date(user.lastDevice.at)}</small>}
      </div>
      <div>
        <small>Network estimate</small>
        {locationLabel(user)}
        {user.networkLocation && <small>Estimated {date(user.networkLocation.at)}</small>}
      </div>
      <div>
        <small>Last online</small>
        {user.lastSeenAt ? date(user.lastSeenAt) : 'Awaiting first report'}
      </div>
      <div className="wide sessions">
        <h3>
          Active sessions <small>{user.devices.length}</small>
        </h3>
        {user.devices.map((s, i) => (
          <div key={i}>
            <DeviceDetails data={s.device} />
            <small>{date(s.device?.at || s.createdAt)}</small>
          </div>
        ))}
        {!user.devices.length && <p>No active sessions</p>}
      </div>
    </div>
  )
}

export function UserDetail({ uid }: { uid: string }) {
  const [tab, show] = useState('Profile')
  const [page, set] = useState(1)
  const path = 'users/' + uid
  return (
    <Load<Profile> path={path}>
      {(user) => (
        <>
          <div className="identity">
            <Initial name={user.name} />
            <div>
              <h2>{user.name}</h2>
              <p>{user.email}</p>
            </div>
          </div>
          <div className="tabs">
            {['Profile', 'Bucket list', 'Media', 'Categories', 'Preferences'].map((label) => (
              <button
                key={label}
                aria-pressed={tab === label}
                onClick={() => {
                  show(label)
                  set(1)
                }}
              >
                {label}
                {label === 'Bucket list' ? ' ' + user.items : label === 'Media' ? ' ' + user.media : ''}
              </button>
            ))}
          </div>
          <div className="content" key={tab}>
            {tab === 'Profile' && <Overview user={user} />}
            {tab === 'Preferences' && <pre>{JSON.stringify(user.preferences, null, 2)}</pre>}
            {tab === 'Categories' && (
              <div className="categories">
                {user.categories.map((c) => (
                  <div className="entry" key={c.id}>
                    <b>
                      <i style={{ background: c.color }} />
                      {c.name}
                    </b>
                    <small>
                      {c.isDefault ? 'Built-in' : 'Custom'} · {c.icon}
                    </small>
                    <Note title="Description" text={c.description} />
                    {c.cover?.startsWith('asset:') ? (
                      <a download href={attachment(uid, c.cover.slice(6))}>
                        Download cover
                      </a>
                    ) : (
                      <small>Cover · {c.cover || 'Default'}</small>
                    )}
                  </div>
                ))}
              </div>
            )}
            {tab === 'Bucket list' && (
              <Load<List<Entry>> path={path + '/items?page=' + page}>
                {(data) => (
                  <>
                    {data.rows.map((item) => (
                      <ItemRow key={item.id} item={item} profile={user} />
                    ))}
                    {!data.rows.length && <p className="empty">No list items</p>}
                    <Pager page={page} total={user.items} set={set} limit={data.limit} />
                  </>
                )}
              </Load>
            )}
            {tab === 'Media' && (
              <Load<List<Asset>> path={path + '/media?page=' + page}>
                {(data) => (
                  <>
                    <div className="files">
                      {data.rows.map((file) => (
                        <FileCard key={file.id} file={file} />
                      ))}
                    </div>
                    {!data.rows.length && <p className="empty">No uploads</p>}
                    <Pager page={page} total={user.media} set={set} limit={data.limit} />
                  </>
                )}
              </Load>
            )}
          </div>
        </>
      )}
    </Load>
  )
}
