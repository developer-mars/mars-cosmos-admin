import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ApiError, get, post } from '../api'
import { signIn, signOut, type Session } from '../auth'
import { ACCENTS, LOOKS, setAppearance, useAppearance } from '../theme'
import { Brand, Toast } from './ui'

/** Shown instead of a page the signed-in role may not use. */
export function NoAccess() {
  return <div className="empty" role="alert">Your role cannot open this page. Ask an Admin if you need it.</div>
}

const ICONS: Record<string, ReactNode> = {
  dashboard: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  shops: <><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></>,
  onboard: <path d="M12 5v14M5 12h14" />,
  plans: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.2" /></>,
  payments: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
  team: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.3 2.4 3.6 5.2" /></>,
  audit: <><path d="M5 4h14v16H5z" /><path d="M9 9h6M9 13h6M9 17h3" /></>
}
const Icon = ({ k }: { k: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[k]}</svg>

// [path, label, permission needed, short label for the narrow rail, icon]
const MENU: Array<[string, string, string, string, string] | 'hr'> = [
  ['/', 'Dashboard', 'dashboard', 'Dashboard', 'dashboard'], ['/shops', 'Shops', 'shops', 'Shops', 'shops'], ['/onboard', 'Onboard a shop', 'onboard', 'Onboard', 'onboard'], ['/plans', 'Plans & add-ons', 'plans', 'Plans', 'plans'], 'hr',
  ['/payments', 'Payments', 'payments', 'Payments', 'payments'], 'hr', ['/team', 'Team', 'team', 'Team', 'team'], ['/audit', 'Audit log', 'audit', 'Audit', 'audit']
]

/** The menu for this member: items their role cannot use are left out, and so are dividers that would end up empty or doubled. */
function menuFor(allowed: string[]): typeof MENU {
  const out: typeof MENU = []
  for (const m of MENU) {
    if (m !== 'hr') { if (allowed.includes(m[2])) out.push(m) } else if (out.length && out[out.length - 1] !== 'hr') out.push(m)
  }
  if (out[out.length - 1] === 'hr') out.pop()
  return out
}

const initials = (name: string): string => name.split(' ').filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?'

/** Name badge with a menu: the portal's look (Minimal Pills / Deep Blue Pro), accent colour, Liquid Glass, and Sign out. */
function ProfileMenu({ user, onSignOut }: { user: Session; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const a = useAppearance()
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', down); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key) }
  }, [open])
  const at = (e: React.MouseEvent) => ({ x: e.clientX, y: e.clientY })
  const current = a.accent ?? (a.look === 'pill' ? 'orange' : 'blue')
  return (
    <div className="prof" ref={box}>
      <button type="button" className="profbtn" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="av2">{initials(user.name)}</span>
        <span className="pn"><b>{user.name}</b><small>{user.role}</small></span><span className="muted" aria-hidden="true">⌄</span>
      </button>
      {open && (
        <div className="menu" role="dialog" aria-label="Appearance and account">
          <div className="mh">Look</div>
          <div className="looks">
            {LOOKS.map(([k, name, desc]) => (
              <button key={k} type="button" className={'lk' + (a.look === k ? ' on' : '')} aria-pressed={a.look === k} onClick={(e) => setAppearance({ look: k }, at(e))}>
                <b>{name}</b><small>{desc}</small>
              </button>
            ))}
          </div>
          <div className="mh">Accent colour</div>
          <div className="swatches">
            {ACCENTS.map(([k, name, hex]) => (
              <button key={k} type="button" className={'swc' + (current === k ? ' on' : '')} aria-label={name} aria-pressed={current === k} title={name} onClick={(e) => setAppearance({ accent: k }, at(e))}>
                <i style={{ background: hex }} />
              </button>
            ))}
          </div>
          {a.look === 'pill' && (
            <div className="mrow"><span>Selected menu colour</span>
              <div className="seg">
                <button type="button" className={a.hl === 'accent' ? 'on' : ''} onClick={() => setAppearance({ hl: 'accent' })}>Accent</button>
                <button type="button" className={a.hl === 'black' ? 'on' : ''} onClick={() => setAppearance({ hl: 'black' })}>Black</button>
              </div>
            </div>
          )}
          <div className="mrow"><span>Liquid Glass <small className="muted">frosted look</small></span>
            <label className="switch"><input type="checkbox" checked={a.glass} aria-label="Liquid Glass" onChange={(e) => setAppearance({ glass: e.target.checked }, { x: innerWidth - 120, y: 60 })} /><span /></label>
          </div>
          <button type="button" className="btn wide" onClick={onSignOut}>Sign out</button>
        </div>
      )}
    </div>
  )
}

/** The signed-in shell. Without a session the visitor is sent to the sign-in page. */
export function Layout() {
  const nav = useNavigate()
  const { pathname } = useLocation()
  const { look } = useAppearance()
  const [user, setUser] = useState<Session | null>(null)
  const [down, setDown] = useState(false)
  const rail = useRef<HTMLElement>(null)
  const ind = useRef<HTMLDivElement>(null)
  // the server holds the session (httpOnly cookie): ask who is signed in; no session sends the visitor to the sign-in page
  useEffect(() => {
    get<Session>('/v1/admin/me').then((s) => { signIn(s); setUser(s) }, (e) => { if (e instanceof ApiError && e.status === 401) { signOut(); nav('/login', { replace: true }) } else setDown(true) })
  }, [nav])

  // the highlight slides to the current menu item
  const place = (): void => {
    const on = rail.current?.querySelector<HTMLElement>('.nav.on'), i = ind.current
    if (!i) return
    if (!on) { i.style.opacity = '0'; return }
    i.style.opacity = '1'; i.style.top = on.offsetTop + 'px'; i.style.height = on.offsetHeight + 'px'
  }
  useLayoutEffect(place, [pathname, user, look])
  useEffect(() => { window.addEventListener('resize', place); return () => window.removeEventListener('resize', place) }, [])

  if (down) return <div className="login"><div className="lcard"><h1>Server not reachable</h1><p className="muted" style={{ margin: 0 }}>Check that the MARS server is running, then reload.</p></div></div>
  if (!user) return null
  const signOutNow = (): void => { void post('/v1/admin/logout', {}).finally(() => { signOut(); nav('/login') }) }
  return (
    <div className="shell">
      <aside className="side">
        <Brand sub="Admin" />
        <nav className="navs" aria-label="Main menu" ref={rail}>
          <div className="nind" ref={ind} aria-hidden="true" />
          {menuFor(user.can ?? []).map((m, i) => m === 'hr'
            ? <hr key={i} />
            : <NavLink key={m[0]} to={m[0]} end={m[0] === '/'} title={m[1]} className={({ isActive }) => 'nav' + (isActive ? ' on' : '')}><Icon k={m[4]} /><span className="lg">{m[1]}</span><span className="sh">{m[3]}</span></NavLink>)}
        </nav>
        <div className="who"><b>Mars Cosmos</b><div className="m">Admin portal · MARS Technolabs</div></div>
      </aside>
      <main className="main">
        <header className="bar">
          <span className="pillinfo"><b>Mars Cosmos</b> · Admin portal</span><span className="sp" />
          <ProfileMenu user={user} onSignOut={signOutNow} />
        </header>
        <div className="view" key={pathname}><Outlet /></div>
      </main>
      <Toast />
    </div>
  )
}
