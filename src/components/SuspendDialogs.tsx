import { useState } from 'react'
import { post } from '../api'
import { Modal, toast } from './ui'

interface Props<T> {
  shop: { shopId: string; name: string }
  onClose: () => void
  /** Called with the server's answer (the shop page). The caller closes the dialog. */
  onDone: (result: T) => void
}

const path = (shopId: string, what: 'suspend' | 'resume'): string => `/v1/admin/shops/${encodeURIComponent(shopId)}/${what}`

/** Asks for a reason, then switches the shop off. Used on the Shops list and the shop page. */
export function SuspendDialog<T>({ shop, onClose, onDone }: Props<T>) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (): Promise<void> => {
    const r = reason.trim()
    if (r.length < 3) return setError('Type the reason (at least 3 characters).')
    setBusy(true)
    try { const res = await post<T>(path(shop.shopId, 'suspend'), { reason: r }); toast(`${shop.name} is suspended.`); onDone(res) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not suspend the shop.') } finally { setBusy(false) }
  }
  return (
    <Modal onClose={onClose}>
      <form className="stackv" onSubmit={(e) => { e.preventDefault(); void submit() }}>
        <h2>Suspend {shop.name}?</h2>
        <p style={{ margin: 0 }}>The shop is switched off: the owner cannot activate a PC, check the licence, use cloud backup or reset the PIN. You can switch it on again at any time.</p>
        <div className="f"><label htmlFor="sus-reason">Reason (kept in the audit log)</label>
          <input id="sus-reason" type="text" value={reason} maxLength={200} autoFocus placeholder="e.g. Payment pending 60 days" onChange={(e) => { setReason(e.target.value); setError('') }} aria-invalid={!!error} />
          {error && <div className="err" role="alert">{error}</div>}</div>
        <div className="mfoot"><button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn danger" disabled={busy}>{busy ? 'Suspending…' : 'Suspend shop'}</button></div>
      </form>
    </Modal>
  )
}

/** Confirms switching a suspended shop back on. */
export function ResumeDialog<T>({ shop, onClose, onDone }: Props<T>) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (): Promise<void> => {
    setBusy(true)
    try { const res = await post<T>(path(shop.shopId, 'resume'), {}); toast(`${shop.name} is switched on.`); onDone(res) }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not switch the shop on.') } finally { setBusy(false) }
  }
  return (
    <Modal onClose={onClose}>
      <h2>Switch {shop.name} on again?</h2>
      <p style={{ margin: 0 }}>The shop goes back to how it was before it was suspended. The owner can activate, check the licence and use cloud backup again.</p>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="mfoot"><button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn p" disabled={busy} onClick={() => void submit()}>{busy ? 'Switching on…' : 'Switch on'}</button></div>
    </Modal>
  )
}
