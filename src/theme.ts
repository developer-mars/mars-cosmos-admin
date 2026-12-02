import { useSyncExternalStore } from 'react'

/** The portal's look, kept in this browser. `pill` = Minimal Pills, `blue` = Deep Blue Pro (see the MARS POS prototype). */
export type Look = 'pill' | 'blue'
export interface Appearance {
  look: Look
  /** Key from ACCENTS, or null to use the look's own default colour. */
  accent: string | null
  /** Minimal Pills only: colour of the selected menu item and main buttons. */
  hl: 'accent' | 'black'
  glass: boolean
  /** Reduce animations: no fades, sliding highlights or glass background movement (also on when the system asks for reduced motion). */
  reduce: boolean
}

export const LOOKS: Array<[Look, string, string]> = [
  ['pill', 'Minimal Pills', 'Light grey, icon rail, round pill menu'],
  ['blue', 'Deep Blue Pro', 'Light sidebar, white window, one accent']
]
export const ACCENTS: Array<[string, string, string]> = [
  ['orange', 'Orange', '#EE5A2B'], ['blue', 'Blue', '#4968E6'], ['emerald', 'Emerald', '#16A06B'], ['violet', 'Violet', '#7C4DE0'], ['rose', 'Rose', '#E4457A'],
  ['teal', 'Teal', '#0E93A0'], ['rust', 'MARS Rust', '#B4441F'], ['gold', 'Gold', '#C98A0B'], ['slate', 'Slate', '#475569']
]

const KEY = 'mars-admin-look'
const DEFAULT: Appearance = { look: 'pill', accent: null, hl: 'accent', glass: false, reduce: false }

function load(): Appearance {
  try {
    const j = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Appearance> | null
    if (!j) return DEFAULT
    return {
      look: j.look === 'blue' ? 'blue' : 'pill',
      accent: ACCENTS.some((a) => a[0] === j.accent) ? (j.accent as string) : null,
      hl: j.hl === 'black' ? 'black' : 'accent',
      glass: j.glass === true,
      reduce: j.reduce === true
    }
  } catch { return DEFAULT }
}

/** Lighten (p > 0) or darken (p < 0) a #rrggbb colour. */
export function shade(hex: string, p: number): string {
  const n = parseInt(hex.slice(1), 16)
  const f = p < 0 ? 0 : 255, t = Math.abs(p)
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round((f - v) * t + v))
  return '#' + ((1 << 24) | (c[0]! << 16) | (c[1]! << 8) | c[2]!).toString(16).slice(1)
}

const accentHex = (a: Appearance): string => ACCENTS.find((x) => x[0] === (a.accent ?? (a.look === 'pill' ? 'orange' : 'blue')))![2]

function paint(a: Appearance): void {
  const d = document.documentElement, hex = accentHex(a), n = parseInt(hex.slice(1), 16)
  const rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`
  d.dataset.theme = a.look; d.dataset.hl = a.hl; d.dataset.glass = a.glass ? 'on' : 'off'
  d.classList.toggle('noanim', a.reduce)
  const set = (k: string, v: string): void => d.style.setProperty(k, v)
  set('--accent', hex); set('--accent-soft', shade(hex, 0.86)); set('--accent-tint', shade(hex, 0.62)); set('--accent-ink', shade(hex, -0.12))
  set('--hero', `linear-gradient(150deg,${shade(hex, 0.1)},${hex} 55%,${shade(hex, -0.12)})`)
  set('--hero-sh', `0 10px 24px rgba(${rgb},.28)`); set('--hero-sh-c', `rgba(${rgb},.32)`)
  set('--g0', shade(hex, 0.95)); set('--g1', shade(hex, 0.84)); set('--g2', shade(hex, 0.9)); set('--g3', shade(hex, 0.87))
  set('--gb1', shade(hex, 0.7)); set('--gb2', shade(hex, 0.8))
}

let state = load()
const listeners = new Set<() => void>()

/** Call once before the first render so the page never flashes the wrong look. */
export function initAppearance(): void { paint(state) }

export const useAppearance = (): Appearance => useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => state)

type ViewTransitionDoc = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }

/** Change the look. When the browser can, the new look spreads out in a circle from the click. */
export function setAppearance(patch: Partial<Appearance>, from?: { x: number; y: number }): void {
  const next = { ...state, ...patch }
  const apply = (): void => {
    state = next
    paint(next)
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* storage blocked: the look still changes until reload */ }
    listeners.forEach((l) => l())
  }
  const doc = document as ViewTransitionDoc
  const calm = next.reduce || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!doc.startViewTransition || calm) return apply()
  const x = from?.x ?? innerWidth / 2, y = from?.y ?? innerHeight / 2
  doc.startViewTransition(apply).ready.then(() => {
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    document.documentElement.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 600, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }
    )
  }, () => undefined)
}
