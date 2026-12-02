import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ApiError, post } from '../api'
import { Field, PasswordInput, Tabs, toast } from '../components/ui'
import { ACCENTS, LOOKS, setAppearance, useAppearance, type Look } from '../theme'

type Tab = 'look' | 'password'
const TABS: Array<[Tab, string]> = [['look', 'Appearance'], ['password', 'Password']]

/** Settings: how the portal looks (like Settings → Appearance in the Mars Cosmos app) and the signed-in member's password. */
export function Settings() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'password' ? 'password' : 'look'
  return (
    <>
      <div className="head"><h1>Settings</h1></div>
      <Tabs tabs={TABS} value={tab} onChange={(t) => setParams(t === 'look' ? {} : { tab: t }, { replace: true })} />
      <div className="panel">{tab === 'look' ? <AppearanceTab /> : <PasswordTab />}</div>
    </>
  )
}

const at = (e: React.MouseEvent): { x: number; y: number } => ({ x: e.clientX, y: e.clientY })

/** The look, the accent colour, Liquid Glass and Reduce animations. Applies at once, saved in this browser. */
function AppearanceTab() {
  const ap = useAppearance()
  const current = ap.accent ?? (ap.look === 'pill' ? 'orange' : 'blue')
  return (
    <>
      <div className="hd"><h2>Choose a look</h2><span className="muted">Applies at once, saved in this browser</span></div>
      <div className="themes">
        {LOOKS.map(([k, name, about]) => (
          <button key={k} type="button" className="tcard" aria-pressed={ap.look === k} onClick={(e) => setAppearance({ look: k }, at(e))}>
            <Preview look={k} hl={ap.hl} />
            <h4>{name}{ap.look === k && <span className="chip blue">Active</span>}</h4>
            <div className="muted" style={{ marginTop: 3 }}>{about}</div>
          </button>
        ))}
      </div>

      <div className="hd" style={{ marginTop: 18 }}><h2>Accent colour</h2><span className="muted">Works with both looks</span></div>
      <div className="swatches" role="radiogroup" aria-label="Accent colour">
        {ACCENTS.map(([k, name, hex]) => (
          <button key={k} type="button" className="swc" role="radio" aria-checked={current === k} onClick={(e) => setAppearance({ accent: k }, at(e))}>
            <i style={{ background: hex }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>{name}
          </button>
        ))}
      </div>

      {ap.look === 'pill' && (
        <div className="srow" style={{ marginTop: 10 }}>
          <div className="grow"><b>Selected menu colour</b><small>Colour of the selected menu icon, tabs and main buttons in Minimal Pills.</small></div>
          <div className="seg" role="group" aria-label="Selected menu colour">
            <button type="button" className={ap.hl === 'accent' ? 'on' : ''} aria-pressed={ap.hl === 'accent'} onClick={() => setAppearance({ hl: 'accent' })}>Accent colour</button>
            <button type="button" className={ap.hl === 'black' ? 'on' : ''} aria-pressed={ap.hl === 'black'} onClick={() => setAppearance({ hl: 'black' })}>Black</button>
          </div>
        </div>
      )}
      <div className="srow">
        <div className="grow"><b>Liquid Glass effect <span className="chip">Optional</span></b><small>Frosted glass over a soft colour wallpaper. Works with both looks. Needs a decent graphics card.</small></div>
        <label className="switch"><input type="checkbox" checked={ap.glass} aria-label="Liquid Glass effect" onChange={(e) => setAppearance({ glass: e.target.checked }, { x: innerWidth / 2, y: 200 })} /><span /></label>
      </div>
      <div className="srow">
        <div className="grow"><b>Reduce animations</b><small>Turns off fades, sliding highlights and the glass background. Use on a slow computer.</small></div>
        <label className="switch"><input type="checkbox" checked={ap.reduce} aria-label="Reduce animations" onChange={(e) => setAppearance({ reduce: e.target.checked })} /><span /></label>
      </div>
    </>
  )
}

/** A small drawing of the look, painted with that look's own colours (data-theme on the preview) and the live accent. */
function Preview({ look, hl }: { look: Look; hl: 'accent' | 'black' }) {
  const bars = [22, 30, 18, 34, 26, 38]
  return (
    <div className="prev" data-theme={look} data-hl={hl} aria-hidden="true">
      <div className={`pv pv-${look}`}>
        <div className="pv-side">
          <i className="pv-logo" />
          {look === 'pill' ? <><i className="pv-dot on" /><i className="pv-dot" /><i className="pv-dot" /></> : <><i className="pv-line on" /><i className="pv-line" /><i className="pv-line" /><i className="pv-line" /></>}
        </div>
        <div className="pv-main">
          {look === 'pill' && <div className="pv-tabs"><i /></div>}
          <div className="pv-kpis"><i className="hero" /><i /><i /></div>
          {look === 'pill'
            ? <div className="pv-chart">{bars.map((h, i) => <i key={i} style={{ height: h }} />)}</div>
            : <svg className="pv-line-chart" viewBox="0 0 200 60" preserveAspectRatio="none"><path d="M0 46 L30 34 L60 40 L95 20 L130 28 L165 10 L200 18" fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" /></svg>}
        </div>
      </div>
    </div>
  )
}

/** Change the signed-in member's password. The server ends every other session of this member and keeps this one. */
function PasswordTab() {
  const [f, setF] = useState({ current: '', next: '', again: '' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); setErr({}) }
  const submit = async () => {
    const e: Record<string, string> = {}
    if (!f.current) e['current'] = 'Type your current password.'
    if (f.next.length < 8) e['next'] = 'The new password needs at least 8 characters.'
    else if (f.next === f.current) e['next'] = 'Choose a password different from the current one.'
    if (f.again !== f.next) e['again'] = 'The two new passwords are not the same.'
    setErr(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      await post('/v1/admin/change-password', { currentPassword: f.current, newPassword: f.next })
      setF({ current: '', next: '', again: '' }); toast('Password changed. You were signed out on other devices.')
    } catch (x) {
      if (x instanceof ApiError && Object.keys(x.fields).length) setErr({ ...(x.fields['currentPassword'] ? { current: x.fields['currentPassword'] } : {}), ...(x.fields['newPassword'] ? { next: x.fields['newPassword'] } : {}) })
      else setErr({ server: x instanceof Error ? x.message : 'Could not change the password.' })
    } finally { setBusy(false) }
  }
  return (
    <form className="stackv" style={{ maxWidth: 460 }} onSubmit={(e) => { e.preventDefault(); void submit() }}>
      <div className="hd"><h2>Change password</h2></div>
      <Field label="Current password" id="pw-cur" error={err['current']}><PasswordInput id="pw-cur" autoComplete="current-password" value={f.current} onChange={set('current')} aria-invalid={!!err['current']} /></Field>
      <Field label="New password" id="pw-new" error={err['next']} hint="At least 8 characters."><PasswordInput id="pw-new" autoComplete="new-password" value={f.next} onChange={set('next')} aria-invalid={!!err['next']} /></Field>
      <Field label="Type the new password again" id="pw-again" error={err['again']}><PasswordInput id="pw-again" autoComplete="new-password" value={f.again} onChange={set('again')} aria-invalid={!!err['again']} /></Field>
      {err['server'] && <div className="err" role="alert">{err['server']}</div>}
      <div className="row"><button type="submit" className="btn p" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button></div>
      <p className="muted" style={{ margin: 0 }}>You stay signed in here. Any other browser or computer signed in with your account is signed out.</p>
    </form>
  )
}
