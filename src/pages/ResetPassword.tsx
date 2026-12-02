import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ApiError, get, post } from '../api'
import { Brand, Field, PasswordInput } from '../components/ui'

type View = 'checking' | 'form' | 'expired' | 'done'

/** The page the emailed link opens: /reset-password?token=... The link works once and expires in 30 minutes. */
export function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [view, setView] = useState<View>('checking')
  const [who, setWho] = useState('')
  const [p1, setP1] = useState('')
  const [p2, setP2] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (token.length < 20) { setView('expired'); return }
    get<{ email: string }>(`/v1/admin/reset-password/validate?token=${encodeURIComponent(token)}`).then((r) => { setWho(r.email); setView('form') }, (e: unknown) => {
      if (e instanceof ApiError && e.status === 410) setView('expired')
      else { setErr({ server: e instanceof Error ? e.message : 'Could not check the link.' }); setView('form') }
    })
  }, [token])

  const save = async () => {
    const e: Record<string, string> = {}
    if (p1.length < 8) e['p1'] = 'The password needs at least 8 characters.'
    if (p2 !== p1) e['p2'] = 'The two passwords are not the same.'
    setErr(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try { await post('/v1/admin/reset-password', { token, password: p1 }); setView('done') }
    catch (x) {
      if (x instanceof ApiError && x.status === 410) setView('expired')
      else setErr({ server: x instanceof Error ? x.message : 'Something went wrong. Try again.' })
    } finally { setBusy(false) }
  }

  return (
    <div className="login">
      <div className="lcard">
        <Brand sub="Admin portal" big />
        {view === 'checking' && <p className="muted" role="status">Checking your link…</p>}
        {view === 'expired' && (
          <>
            <h1>This link cannot be used</h1>
            <p style={{ margin: 0 }}>The link has expired or was already used. Ask for a new one.</p>
            <Link className="btn p" to="/forgot-password">Send a new link</Link>
            <Link className="btn" to="/login">Back to sign in</Link>
          </>
        )}
        {view === 'form' && (
          <form className="stackv" onSubmit={(e) => { e.preventDefault(); void save() }}>
            <h1>Choose a new password</h1>
            {who && <div className="muted">For {who}. This link works once.</div>}
            <Field label="New password" id="rp1" error={err['p1']} hint="At least 8 characters."><PasswordInput id="rp1" autoComplete="new-password" autoFocus value={p1} onChange={(e) => { setP1(e.target.value); setErr({}) }} aria-invalid={!!err['p1']} /></Field>
            <Field label="Type it again" id="rp2" error={err['p2']}><PasswordInput id="rp2" autoComplete="new-password" value={p2} onChange={(e) => { setP2(e.target.value); setErr({}) }} aria-invalid={!!err['p2']} /></Field>
            {err['server'] && <div className="err" role="alert">{err['server']}</div>}
            <button className="btn p" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
          </form>
        )}
        {view === 'done' && (
          <>
            <h1>Password changed</h1>
            <p style={{ margin: 0 }}>You can now sign in with your new password. You were signed out on all other devices.</p>
            <Link className="btn p" to="/login">Go to sign in</Link>
          </>
        )}
      </div>
    </div>
  )
}
