import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, KeyRound, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { auth, type Session, type Staff } from './api'
import { ShelfArt } from './art'

function Password({
  name,
  label,
  fresh = false,
}: {
  name: string
  label: string
  fresh?: boolean
}) {
  const [show, toggle] = useState(false)
  return (
    <div className="password">
      <label htmlFor={name}>{label}</label>
      <div className="relative">
        <input
          id={name}
          name={name}
          type={show ? 'text' : 'password'}
          required
          minLength={fresh ? 15 : 1}
          maxLength={256}
          autoComplete={fresh ? 'new-password' : 'current-password'}
        />
        <button
          type="button"
          className="icon"
          aria-label={(show ? 'Hide ' : 'Show ') + label.toLowerCase()}
          aria-pressed={show}
          onClick={() => toggle(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  )
}
function ChoosePassword() {
  return (
    <>
      <Password name="newPassword" label="New password" fresh />
      <p className="password-hint">Use at least 15 characters. A few unrelated words work well.</p>
      <Password name="confirm" label="Confirm new password" fresh />
    </>
  )
}
function newPassword(data: FormData) {
  const next = String(data.get('newPassword'))
  if (next !== data.get('confirm')) throw Error('The new passwords do not match.')
  return next
}
type Update = (s: Session) => void
export function SignIn({ update, temporary }: { update: Update; temporary: boolean }) {
  const [first, setFirst] = useState<{ username: string; password: string }>()
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    try {
      const credentials = first ?? {
        username: String(data.get('username')).trim(),
        password: String(data.get('password')),
      }
      const result = await auth('login', {
        ...credentials,
        ...(first ? { newPassword: newPassword(data) } : {}),
      })
      if (result.requiresChange) {
        setFirst(credentials)
        return
      }
      update(result)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="login">
      <div className="login-card">
        <div className="login-banner">
          <img src="/shelfwise.svg" alt="" width={45} />
          Shelfwise
          <ShelfArt />
        </div>
        <form key={first ? 'first' : 'login'} className="stack" onSubmit={submit}>
          <div>
            <h1>{first ? 'Set your password' : 'Staff sign in'}</h1>
            <p>
              {first
                ? 'Choose a personal password for ' + first.username + '.'
                : 'Sign in to your bookstore workspace.'}
            </p>
          </div>
          {first ? (
            <>
              <input
                type="text"
                hidden
                readOnly
                name="username"
                value={first.username}
                autoComplete="username"
              />
              <ChoosePassword />
            </>
          ) : (
            <>
              <label>
                Username
                <input
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  maxLength={128}
                />
              </label>
              <Password name="password" label="Password" />
            </>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={busy}>
            {busy ? 'Signing in…' : first ? 'Save password and sign in' : 'Sign in'}
            <ArrowRight />
          </button>
          {first ? (
            <button
              type="button"
              className="link"
              onClick={() => {
                setFirst(undefined)
                setError('')
              }}
              disabled={busy}
            >
              Back to sign in
            </button>
          ) : (
            <details>
              <summary>First time signing in?</summary>
              <p>
                {temporary
                  ? 'Use the username and initial password printed by the demo server.'
                  : 'Use the initial password issued by your store administrator. You’ll choose a new password before entering the workspace.'}
              </p>
            </details>
          )}
        </form>
      </div>
    </main>
  )
}

export function Account({
  actor,
  update,
  close,
}: {
  actor: Staff
  update: Update
  close: () => void
}) {
  const [editing, edit] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const data = new FormData(e.currentTarget)
    try {
      const result = await auth('password', {
        currentPassword: String(data.get('currentPassword')),
        newPassword: newPassword(data),
      })
      update(result)
      close()
      toast.success('Password changed. Other sessions signed out.')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function logout() {
    setBusy(true)
    setError('')
    try {
      const session = await auth('logout', {})
      toast.dismiss()
      update(session)
      location.hash = ''
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="stack">
      <div className="person">
        <b className="avatar">{actor.name[0]}</b>
        <span>
          {actor.name}
          <small>
            {actor.username} · {actor.role}
          </small>
        </span>
      </div>
      {editing ? (
        <form className="stack" onSubmit={save}>
          <input
            type="text"
            hidden
            readOnly
            name="username"
            value={actor.username}
            autoComplete="username"
          />
          <Password name="currentPassword" label="Current password" />
          <ChoosePassword />
          <button className="btn primary" disabled={busy}>
            Save password
          </button>
          <button
            className="btn"
            type="button"
            disabled={busy}
            onClick={() => {
              edit(false)
              setError('')
            }}
          >
            Cancel
          </button>
        </form>
      ) : (
        <>
          <button className="btn" onClick={() => edit(true)} disabled={busy}>
            <KeyRound />
            Change password
          </button>
          <button className="btn primary" onClick={logout} disabled={busy}>
            <LogOut />
            Sign out
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="auth-error">
          {error}
        </p>
      )}
    </div>
  )
}
