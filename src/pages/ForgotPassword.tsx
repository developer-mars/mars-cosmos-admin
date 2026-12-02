import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, post } from '../api'
import { Brand } from '../components/ui'

/** "Forgot password?": asks for the email and has the server send a reset link. The answer is the same for any email. */
export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const submit = async () => {
    const e = email.trim()
    if (!e) return setError('Type your email address.')
    setBusy(true); setError('')
    try { await post('/v1/admin/forgot-password', { email: e }); setSentTo(e) }
    catch (x) { setError(x instanceof ApiError ? x.message : 'Something went wrong. Try again.') } finally { setBusy(false) }
  }

  return (
    <div className="login">
      <div className="lcard">
        <Brand sub="Admin portal" big />
        {sentTo ? (
          <>
            <h1>Check your email</h1>
            <p style={{ margin: 0 }}>If <b>{sentTo}</b> belongs to a team member, a link to choose a new password is on its way. It works once and expires in 30 minutes.</p>
            <p className="muted" style={{ margin: 0 }}>Nothing arrived? Look in the spam folder, or <button type="button" className="linkbtn" onClick={() => setSentTo(null)}>send it again</button>.</p>
            <Link className="btn" to="/login">Back to sign in</Link>
          </>
        ) : (
          <form className="stackv" onSubmit={(e) => { e.preventDefault(); void submit() }}>
            <h1>Forgot password?</h1>
            <p className="muted" style={{ margin: 0 }}>Type the email you sign in with. We will send you a link to choose a new password.</p>
            <div className="f"><label htmlFor="fp-email">Email</label><input id="fp-email" type="email" autoComplete="username" autoFocus value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} aria-invalid={!!error} /></div>
            {error && <div className="err" role="alert">{error}</div>}
            <button className="btn p" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
            <Link className="btn" to="/login">Back to sign in</Link>
          </form>
        )}
      </div>
    </div>
  )
}
