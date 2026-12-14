import { Fragment, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { del, get, post, put } from '../api'
import { can, currentUser } from '../auth'
import { Chip, Field, Modal, PasswordInput, Tabs, toast } from '../components/ui'
import { ago, dOnly, dt, inr, type Tone } from '../format'

interface PlanRow { key: string; name: string; yearPrice: number; counters: number; includes: string[] }
interface AddonRow { key: string; name: string; description: string; monthlyPrice: number; needsInternet: boolean }
interface AddonForm { key: string | null; name: string; description: string; price: string; internet: boolean }

export function Plans() {
  const isAdmin = can('plans.edit')
  const [plans, setPlans] = useState<PlanRow[] | null>(null)
  const [addons, setAddons] = useState<AddonRow[] | null>(null)
  const [addonError, setAddonError] = useState('')
  const [af, setAf] = useState<AddonForm | null>(null)
  /** Ticking an add-on in the New plan form raises the yearly price by that add-on's price for 12 months; unticking takes it off again. */
  const toggled = <F extends { price: string; includes: string[] }>(f: F, a: { key: string; monthlyPrice: number }, on: boolean): F => {
    if (on === f.includes.includes(a.key)) return f
    const extra = a.monthlyPrice * 12
    const price = !extra || (!on && f.price === '') ? f.price : String(Math.max(0, (Number(f.price) || 0) + (on ? extra : -extra)))
    return { ...f, price, includes: on ? [...f.includes, a.key] : f.includes.filter((k) => k !== a.key) }
  }
  // quick add of a new add-on from inside the New plan form
  const [qa, setQa] = useState({ name: '' })
  const [qaErr, setQaErr] = useState('')
  const [qaBusy, setQaBusy] = useState(false)
  const quickAddon = async () => {
    const name = qa.name.trim()
    if (name.length < 2) return setQaErr('Type the add-on name (at least 2 characters).')
    if (addons?.some((a) => a.name.toLowerCase() === name.toLowerCase())) return setQaErr('An add-on with this name already exists.')
    setQaBusy(true); setQaErr('')
    try {
      const r = await post<{ addons: AddonRow[]; added: string }>('/v1/admin/addons', { name, description: '', monthlyPrice: 0, needsInternet: false })
      setAddons(r.addons); setNf((f) => toggled(f, { key: r.added, monthlyPrice: 0 }, true)); setQa({ name: '' }); toast(`Add-on “${name}” added and ticked.`)
    } catch (e) { setQaErr(e instanceof Error ? e.message : 'Could not add the add-on.') } finally { setQaBusy(false) }
  }
  const [aErr, setAErr] = useState<{ name?: string; price?: string; server?: string }>({})
  const addonName = (k: string): string => addons?.find((a) => a.key === k)?.name ?? k
  const [removing, setRemoving] = useState<AddonRow | null>(null)
  const [removeErr, setRemoveErr] = useState('')
  const [removingPlan, setRemovingPlan] = useState<PlanRow | null>(null)
  const removePlan = async () => {
    if (!removingPlan) return
    setSaving(true); setRemoveErr('')
    try {
      const r = await del<{ plans: PlanRow[] }>(`/v1/admin/plans/${encodeURIComponent(removingPlan.key)}`)
      setPlans(r.plans); toast(`Plan “${removingPlan.name}” deleted.`); setRemovingPlan(null)
    } catch (e) { setRemoveErr(e instanceof Error ? e.message : 'Could not delete the plan.') } finally { setSaving(false) }
  }
  const removeAddon = async () => {
    if (!removing) return
    setSaving(true); setRemoveErr('')
    try {
      const r = await del<{ addons: AddonRow[]; plans: PlanRow[] }>(`/v1/admin/addons/${encodeURIComponent(removing.key)}`)
      setAddons(r.addons); setPlans(r.plans); setNf((f) => toggled(f, removing, false)); toast(`Add-on “${removing.name}” deleted.`); setRemoving(null)
    } catch (e) { setRemoveErr(e instanceof Error ? e.message : 'Could not delete the add-on.') } finally { setSaving(false) }
  }
  const openAddon = (a?: AddonRow) => { setAErr({}); setAf(a ? { key: a.key, name: a.name, description: a.description, price: String(a.monthlyPrice), internet: a.needsInternet } : { key: null, name: '', description: '', price: '0', internet: false }) }
  const saveAddon = async () => {
    if (!af) return
    const e: typeof aErr = {}
    const name = af.name.trim()
    if (name.length < 2) e.name = 'The add-on name needs at least 2 characters.'
    else if (addons?.some((a) => a.key !== af.key && a.name.toLowerCase() === name.toLowerCase())) e.name = 'An add-on with this name already exists.'
    if (af.price === '') e.price = 'Type the price in whole rupees (0 = free).'
    setAErr(e)
    if (e.name || e.price) return
    const body = { name, description: af.description.trim(), monthlyPrice: Number(af.price), needsInternet: af.internet }
    setSaving(true)
    try {
      const r = af.key ? await put<{ addons: AddonRow[] }>(`/v1/admin/addons/${af.key}`, body) : await post<{ addons: AddonRow[] }>('/v1/admin/addons', body)
      setAddons(r.addons); setAf(null); toast(af.key ? 'Add-on saved.' : `Add-on “${name}” added.`)
    } catch (err) { setAErr({ server: err instanceof Error ? err.message : 'Could not save the add-on.' }) } finally { setSaving(false) }
  }
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [error, setError] = useState('')
  /** the plan being edited in the form below; null when the form is adding a new plan */
  const [editKey, setEditKey] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [adding, setAdding] = useState(false)
  const [nf, setNf] = useState({ name: '', price: '', counters: '1', includes: [] as string[] })
  const [nErr, setNErr] = useState<{ name?: string; price?: string; counters?: string; server?: string }>({})
  const openAdd = () => { setEditKey(null); setNf({ name: '', price: '', counters: '1', includes: [] }); setNErr({}); setAdding(true) }
  const openEdit = (p: PlanRow) => { setEditKey(p.key); setNf({ name: p.name, price: String(p.yearPrice), counters: String(p.counters), includes: [...p.includes] }); setNErr({}); setAdding(true) }
  const addPlan = async () => {
    const e: typeof nErr = {}
    const name = nf.name.trim()
    if (name.length < 2) e.name = 'The plan name needs at least 2 characters.'
    else if (plans?.some((p) => p.key !== editKey && p.name.toLowerCase() === name.toLowerCase())) e.name = 'A plan with this name already exists.'
    if (nf.price === '') e.price = 'Type the price in whole rupees.'
    if (!(Number(nf.counters) >= 1 && Number(nf.counters) <= 50)) e.counters = 'Counters: a number from 1 to 50.'
    setNErr(e)
    if (e.name || e.price || e.counters) return
    setSaving(true)
    try {
      const body = { name, yearPrice: Number(nf.price), counters: Number(nf.counters), includes: nf.includes }
      const r = editKey ? await put<{ plans: PlanRow[] }>(`/v1/admin/plans/${encodeURIComponent(editKey)}`, body) : await post<{ plans: PlanRow[] }>('/v1/admin/plans', body)
      setPlans(r.plans); setAdding(false); toast(editKey ? `Plan “${name}” saved.` : `Plan “${name}” added.`)
    } catch (err) { setNErr({ server: err instanceof Error ? err.message : 'Could not save the plan.' }) } finally { setSaving(false) }
  }
  useEffect(() => {
    get<{ plans: PlanRow[] }>('/v1/admin/plans').then((r) => setPlans(r.plans), (e: Error) => setError(e.message))
    get<{ addons: AddonRow[] }>('/v1/admin/addons').then((r) => setAddons(r.addons), (e: Error) => setAddonError(e.message))
    get<{ shops: Array<{ plan: string }> }>('/v1/admin/shops').then((r) => setCounts(r.shops.reduce<Record<string, number>>((a, s) => ({ ...a, [s.plan]: (a[s.plan] ?? 0) + 1 }), {})), () => undefined)
  }, [])
  return (
    <>
      <div className="head"><h1>Plans &amp; add-ons</h1>{isAdmin && <button type="button" className="btn p" onClick={openAdd}>+ New plan</button>}</div>
      {adding && (
        <Modal onClose={() => setAdding(false)}>
          <form className="stackv" onSubmit={(e) => { e.preventDefault(); void addPlan() }}>
            <h2>{editKey ? 'Edit plan' : 'New plan'}</h2>
            <Field label="Plan name" id="np-name" error={nErr.name}><input id="np-name" value={nf.name} maxLength={40} autoFocus onChange={(e) => setNf({ ...nf, name: e.target.value })} aria-invalid={!!nErr.name} /></Field>
            <div className="row start">
              <Field label="Price per year (₹)" id="np-price" error={nErr.price} hint="Ticking an add-on adds its price for 12 months. You can still change the total."><input id="np-price" inputMode="numeric" value={nf.price} onChange={(e) => { setNf({ ...nf, price: e.target.value.replace(/\D/g, '').slice(0, 8) }); setNErr((x) => ({ ...x, price: undefined })) }} aria-invalid={!!nErr.price} /></Field>
              <Field label="Counters" id="np-counters" error={nErr.counters}><input id="np-counters" inputMode="numeric" value={nf.counters} onChange={(e) => setNf({ ...nf, counters: e.target.value.replace(/\D/g, '').slice(0, 2) })} aria-invalid={!!nErr.counters} /></Field>
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="muted" style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Included add-ons</legend>
              {(addons ?? []).map((a) => (
                <div key={a.key} className="chk">
                  <label>
                    <input type="checkbox" style={{ width: 18, height: 18 }} checked={nf.includes.includes(a.key)} onChange={(e) => { const on = e.target.checked; setNf((f) => toggled(f, a, on)); if (a.monthlyPrice > 0) setNErr((x) => ({ ...x, price: undefined })) }} />{a.name}{a.monthlyPrice > 0 && <span className="muted"> · adds {inr(a.monthlyPrice * 12)} / year</span>}
                  </label>
                </div>
              ))}
              {!addons && <div className="muted">{addonError ? 'Could not load the add-ons.' : 'Loading…'}</div>}
              {addons && (
                <div className="qa">
                  <div className="muted" style={{ fontWeight: 700 }}>Need another add-on? Add it here</div>
                  <div className="row mid">
                    <input type="text" aria-label="New add-on name" placeholder="Add-on name" style={{ flex: '1 1 0', minWidth: 140 }} value={qa.name} maxLength={40} onChange={(e) => { setQa({ ...qa, name: e.target.value }); setQaErr('') }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void quickAddon() } }} />
                    <button type="button" className="btn" disabled={qaBusy} onClick={() => void quickAddon()}>{qaBusy ? 'Adding…' : '+ Add'}</button>
                  </div>
                  {qaErr ? <div className="err" role="alert">{qaErr}</div> : <div className="hint">Added as a free add-on.</div>}
                </div>
              )}
            </fieldset>
            {nErr.server && <div className="err" role="alert">{nErr.server}</div>}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setAdding(false)}>Cancel</button>
              <button type="submit" className="btn p" disabled={saving}>{saving ? 'Saving…' : editKey ? 'Save' : 'Add plan'}</button>
            </div>
          </form>
        </Modal>
      )}
      <div className="panel"><h2>Plans</h2>
        {error ? <div className="empty" role="alert">Could not load the plans: {error}</div> : !plans ? <div className="empty">Loading…</div> : (
          <div className="tw"><table><thead><tr><th>Plan</th><th className="r">Price / year</th><th className="r">Counters</th><th>Included</th><th className="r">Shops</th>{isAdmin && <th />}</tr></thead><tbody>
            {plans.map((p) => (
              <tr key={p.key}><td><b>{p.name}</b></td>
                <td className="r num">{inr(p.yearPrice)}</td>
                <td className="r num">{p.counters}</td><td>{p.includes.map(addonName).join(', ')}</td><td className="r num">{counts[p.key] ?? 0}</td>
                {isAdmin && <td className="r"><button type="button" className="btn sm" onClick={() => openEdit(p)}>Edit</button>{' '}<button type="button" className="btn sm danger" onClick={() => { setRemoveErr(''); setRemovingPlan(p) }}>Delete</button></td>}
              </tr>
            ))}
          </tbody></table></div>
        )}
        <p className="muted" style={{ margin: 0 }}>Plans are kept in the database. The dashboard’s yearly plan value uses the prices.{isAdmin ? '' : ' Only an Admin can change them.'}</p>
      </div>
      {removingPlan && (
        <Modal onClose={() => setRemovingPlan(null)}>
          <h2>Delete the “{removingPlan.name}” plan?</h2>
          <p style={{ margin: 0 }}>{(counts[removingPlan.key] ?? 0) > 0
            ? <>{counts[removingPlan.key]} {counts[removingPlan.key] === 1 ? 'shop is' : 'shops are'} on this plan, so it cannot be deleted yet. Move {counts[removingPlan.key] === 1 ? 'it' : 'them'} to another plan first.</>
            : <>New shops can no longer be put on it. This cannot be undone, but you can add a plan with the same name later.</>}</p>
          {removeErr && <div className="err" role="alert">{removeErr}</div>}
          <div className="mfoot"><button type="button" className="btn" onClick={() => setRemovingPlan(null)}>Cancel</button>
            <button type="button" className="btn danger" disabled={saving || (counts[removingPlan.key] ?? 0) > 0} onClick={() => void removePlan()}>{saving ? 'Deleting…' : 'Delete plan'}</button></div>
        </Modal>
      )}
      {af && (
        <Modal onClose={() => setAf(null)}>
          <form className="stackv" onSubmit={(e) => { e.preventDefault(); void saveAddon() }}>
            <h2>{af.key ? 'Edit add-on' : 'New add-on'}</h2>
            <Field label="Add-on name" id="ad-name" error={aErr.name}><input id="ad-name" value={af.name} maxLength={40} autoFocus onChange={(e) => setAf({ ...af, name: e.target.value })} aria-invalid={!!aErr.name} /></Field>
            <Field label="What it does" id="ad-desc"><input id="ad-desc" value={af.description} maxLength={120} onChange={(e) => setAf({ ...af, description: e.target.value })} /></Field>
            <Field label="Price per month (₹, 0 = free)" id="ad-price" error={aErr.price}><input id="ad-price" inputMode="numeric" value={af.price} onChange={(e) => { setAf({ ...af, price: e.target.value.replace(/\D/g, '').slice(0, 7) }); setAErr((x) => ({ ...x, price: undefined })) }} aria-invalid={!!aErr.price} /></Field>
            <div className="chk"><label><input type="checkbox" style={{ width: 18, height: 18 }} checked={af.internet} onChange={(e) => setAf({ ...af, internet: e.target.checked })} />Needs internet</label></div>
            {aErr.server && <div className="err" role="alert">{aErr.server}</div>}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setAf(null)}>Cancel</button>
              <button type="submit" className="btn p" disabled={saving}>{saving ? 'Saving…' : af.key ? 'Save' : 'Add add-on'}</button>
            </div>
          </form>
        </Modal>
      )}
      {removing && (
        <Modal onClose={() => setRemoving(null)}>
          <h2>Delete “{removing.name}”?</h2>
          {(() => {
            const used = (plans ?? []).filter((p) => p.includes.includes(removing.key))
            return <p style={{ margin: 0 }}>{used.length ? <>It is included in {used.length === 1 ? 'the plan' : 'the plans'} <b>{used.map((p) => p.name).join(', ')}</b> and will be taken out of {used.length === 1 ? 'it' : 'them'}. </> : null}Shops already on a plan are not changed. This cannot be undone, but you can add the add-on again later.</p>
          })()}
          {removeErr && <div className="err" role="alert">{removeErr}</div>}
          <div className="mfoot"><button type="button" className="btn" onClick={() => setRemoving(null)}>Cancel</button>
            <button type="button" className="btn danger" disabled={saving} onClick={() => void removeAddon()}>{saving ? 'Deleting…' : 'Delete add-on'}</button></div>
        </Modal>
      )}
      <div className="panel"><div className="row mid" style={{ justifyContent: 'space-between' }}><h2>Add-ons</h2>{isAdmin && <button type="button" className="btn sm p" onClick={() => openAddon()}>+ New add-on</button>}</div>
        {addonError ? <div className="empty" role="alert">Could not load the add-ons: {addonError}</div> : !addons ? <div className="empty">Loading…</div> : (
          <div className="tw"><table><thead><tr><th>Add-on</th><th>What it does</th><th className="r">Price / month</th><th>Internet</th>{isAdmin && <th />}</tr></thead><tbody>
            {addons.map((a) => (
              <tr key={a.key}><td><b>{a.name}</b></td><td>{a.description}</td><td className="r num">{a.monthlyPrice ? inr(a.monthlyPrice) : 'Free'}</td><td>{a.needsInternet ? 'Needed' : 'Not needed'}</td>
                {isAdmin && <td className="r"><button type="button" className="btn sm" onClick={() => openAddon(a)}>Edit</button>{' '}<button type="button" className="btn sm danger" onClick={() => { setRemoveErr(''); setRemoving(a) }}>Delete</button></td>}</tr>
            ))}
          </tbody></table></div>
        )}
        <p className="muted" style={{ margin: 0 }}>Add-ons and their prices are kept in the database. WhatsApp add-ons also carry Meta’s per-message cost.{isAdmin ? '' : ' Only an Admin can change them.'}</p>
      </div>
    </>
  )
}

type InvoiceStatus = 'Paid' | 'Due' | 'Overdue' | 'Cancelled'
interface Invoice {
  id: string; no: string; shopId: string; shop: string; amount: number; description: string; status: InvoiceStatus
  issuedAt: string; dueAt: string; paidAt: string | null; method: string | null; reference: string | null
}
interface PaymentsData { invoices: Invoice[]; totals: { outstanding: number; overdue: number; overdueCount: number; collectedThisMonth: number }; methods: string[] }

const INVOICE_TONE: Record<InvoiceStatus, Tone> = { Paid: 'good', Due: 'warn', Overdue: 'bad', Cancelled: 'grey' }
const INVOICE_FILTERS: Array<[string, string]> = [['all', 'All'], ['unpaid', 'Unpaid'], ['Overdue', 'Overdue'], ['Paid', 'Paid'], ['Cancelled', 'Cancelled']]
const today = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function Payments() {
  const [data, setData] = useState<PaymentsData | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [paying, setPaying] = useState<{ inv: Invoice; method: string; reference: string; paidOn: string } | null>(null)
  const [cancelling, setCancelling] = useState<Invoice | null>(null)
  const [raising, setRaising] = useState<{ shopId: string; amount: string; description: string; dueDays: string } | null>(null)
  const [shops, setShops] = useState<Array<{ shopId: string; name: string }>>([])
  useEffect(() => { get<PaymentsData>('/v1/admin/payments').then(setData, (e: Error) => setError(e.message)) }, [])

  const run = async (fn: () => Promise<PaymentsData>, done: string, close: () => void) => {
    setBusy(true)
    try { setData(await fn()); toast(done); close() } catch (e) { toast(e instanceof Error ? e.message : 'Could not save.') } finally { setBusy(false) }
  }
  const openRaise = () => {
    setRaising({ shopId: '', amount: '', description: '', dueDays: '15' })
    get<{ shops: Array<{ shopId: string; name: string }> }>('/v1/admin/shops').then((r) => setShops([...r.shops].sort((a, b) => a.name.localeCompare(b.name))), () => setShops([]))
  }

  const needle = q.trim().toLowerCase()
  const list = (data?.invoices ?? []).filter((i) =>
    (filter === 'all' || (filter === 'unpaid' ? i.status === 'Due' || i.status === 'Overdue' : i.status === filter)) &&
    (!needle || `${i.no} ${i.shop} ${i.description} ${i.reference ?? ''}`.toLowerCase().includes(needle)))

  return (
    <>
      <div className="head"><h1>Payments</h1><button type="button" className="btn p" onClick={openRaise}>+ New invoice</button></div>
      <div className="kpis">
        <div className="kpi"><b>{data ? inr(data.totals.outstanding) : '…'}</b><span>Outstanding (unpaid)</span></div>
        <div className="kpi"><b style={{ color: 'var(--bad)' }}>{data ? inr(data.totals.overdue) : '…'}</b><span>Overdue{data && data.totals.overdueCount ? ` · ${data.totals.overdueCount} ${data.totals.overdueCount === 1 ? 'invoice' : 'invoices'}` : ''}</span></div>
        <div className="kpi"><b style={{ color: 'var(--good)' }}>{data ? inr(data.totals.collectedThisMonth) : '…'}</b><span>Collected this month</span></div>
      </div>
      <div className="panel">
        <div className="f"><label htmlFor="pq">Search invoice, shop or reference</label><input id="pq" type="text" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Tabs tabs={INVOICE_FILTERS} value={filter} onChange={setFilter} />
        {error ? <div className="empty" role="alert">Could not load payments: {error}</div>
          : !data ? <div className="empty">Loading…</div>
          : list.length ? (
            <div className="tw"><table><thead><tr><th>Invoice</th><th>Shop</th><th>For</th><th className="r">Amount</th><th>Raised</th><th>Due / paid</th><th>Status</th><th /></tr></thead><tbody>
              {list.map((i) => (
                <tr key={i.id}>
                  <td className="mono">{i.no}</td><td>{i.shop}</td><td>{i.description}</td><td className="r num">{inr(i.amount)}</td>
                  <td>{dOnly(new Date(i.issuedAt).getTime())}</td>
                  <td>{i.status === 'Paid' && i.paidAt
                    ? <>{dOnly(new Date(i.paidAt).getTime())}<div className="muted">{i.method}{i.reference ? ` · ${i.reference}` : ''}</div></>
                    : i.status === 'Cancelled' ? <span className="muted">—</span> : dOnly(new Date(i.dueAt).getTime())}</td>
                  <td><Chip tone={INVOICE_TONE[i.status]}>{i.status}</Chip></td>
                  <td className="r">{(i.status === 'Due' || i.status === 'Overdue') && <>
                    <button type="button" className="btn sm" onClick={() => setPaying({ inv: i, method: data.methods[1] ?? data.methods[0] ?? 'UPI', reference: '', paidOn: today() })}>Record payment</button>{' '}
                    <button type="button" className="btn sm" onClick={() => setCancelling(i)}>Cancel</button>
                  </>}</td>
                </tr>
              ))}
            </tbody></table></div>
          ) : <div className="empty">{data.invoices.length ? 'No invoices match.' : 'No invoices yet. One is raised for each shop you onboard.'}</div>}
        <p className="muted" style={{ margin: 0 }}>Each onboarded shop gets an invoice for its plan. Raise more here for renewals or add-ons. Amounts are in whole rupees.</p>
      </div>

      {paying && (
        <Modal onClose={() => setPaying(null)}>
          <h2>Record payment · {paying.inv.no}</h2>
          <p className="muted" style={{ margin: 0 }}>{paying.inv.shop} · {inr(paying.inv.amount)} · {paying.inv.description}</p>
          <div className="row start">
            <div className="f"><label htmlFor="pm">Paid by</label><select id="pm" value={paying.method} onChange={(e) => setPaying({ ...paying, method: e.target.value })}>{data?.methods.map((m) => <option key={m}>{m}</option>)}</select></div>
            <Field label="Payment date" id="pd"><input id="pd" type="date" max={today()} value={paying.paidOn} onChange={(e) => setPaying({ ...paying, paidOn: e.target.value })} /></Field>
          </div>
          <Field label="Reference" id="pr" hint="Optional: UPI / UTR number, cheque number or receipt number."><input id="pr" type="text" value={paying.reference} onChange={(e) => setPaying({ ...paying, reference: e.target.value })} /></Field>
          <div className="mfoot"><button type="button" className="btn" onClick={() => setPaying(null)}>Cancel</button>
            <button type="button" className="btn p" disabled={busy} onClick={() => void run(() => post(`/v1/admin/payments/${paying.inv.id}/paid`, { method: paying.method, reference: paying.reference, paidOn: paying.paidOn }), `${paying.inv.no} marked paid.`, () => setPaying(null))}>Save payment</button></div>
        </Modal>
      )}

      {cancelling && (
        <Modal onClose={() => setCancelling(null)}>
          <h2>Cancel {cancelling.no}?</h2>
          <p style={{ margin: 0 }}>{cancelling.shop} · {inr(cancelling.amount)} · {cancelling.description}. Use this only for an invoice raised by mistake; it cannot be undone.</p>
          <div className="mfoot"><button type="button" className="btn" onClick={() => setCancelling(null)}>Keep it</button>
            <button type="button" className="btn p" disabled={busy} onClick={() => void run(() => post(`/v1/admin/payments/${cancelling.id}/cancel`, {}), `${cancelling.no} cancelled.`, () => setCancelling(null))}>Cancel invoice</button></div>
        </Modal>
      )}

      {raising && (
        <Modal onClose={() => setRaising(null)}>
          <h2>New invoice</h2>
          <div className="f"><label htmlFor="ns">Shop</label><select id="ns" value={raising.shopId} onChange={(e) => setRaising({ ...raising, shopId: e.target.value })}>
            <option value="">Choose a shop…</option>{shops.map((s) => <option key={s.shopId} value={s.shopId}>{s.name}</option>)}</select></div>
          <Field label="For" id="nd" hint="For example: Renewal 2027-28, WhatsApp bill add-on, extra counter."><input id="nd" type="text" value={raising.description} onChange={(e) => setRaising({ ...raising, description: e.target.value })} /></Field>
          <div className="row start">
            <Field label="Amount (₹)" id="na"><input id="na" type="text" inputMode="numeric" value={raising.amount} onChange={(e) => setRaising({ ...raising, amount: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label="Due in (days)" id="ndd"><input id="ndd" type="text" inputMode="numeric" value={raising.dueDays} onChange={(e) => setRaising({ ...raising, dueDays: e.target.value.replace(/\D/g, '').slice(0, 3) })} /></Field>
          </div>
          <div className="mfoot"><button type="button" className="btn" onClick={() => setRaising(null)}>Cancel</button>
            <button type="button" className="btn p" disabled={busy} onClick={() => {
              if (!raising.shopId) return toast('Choose a shop.')
              if (!raising.description.trim()) return toast('Say what the invoice is for.')
              if (!Number(raising.amount)) return toast('Type the amount.')
              void run(() => post('/v1/admin/payments', { shopId: raising.shopId, amount: Number(raising.amount), description: raising.description.trim(), dueDays: Number(raising.dueDays || 0) }), 'Invoice raised.', () => setRaising(null))
            }}>Raise invoice</button></div>
        </Modal>
      )}
    </>
  )
}

interface Member { name: string; email: string; role: string; active: boolean; lastLoginAt: string | null }
type Role = string
interface RoleRow { key: string; name: string; permissions: string[]; builtIn: boolean; people: number }
const BLANK_MEMBER = { name: '', email: '', role: 'Support' as Role, password: '' }

export function Team() {
  const me = currentUser()
  const isAdmin = can('team')
  const [team, setTeam] = useState<Member[] | null>(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [f, setF] = useState(BLANK_MEMBER)
  const [editing, setEditing] = useState<{ m: Member; role: Role; password: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [catalogue, setCatalogue] = useState<Record<string, string>>({})
  const [roleForm, setRoleForm] = useState<{ key: string | null; name: string; permissions: string[] } | null>(null)
  const [roleErr, setRoleErr] = useState('')
  const [removingRole, setRemovingRole] = useState<RoleRow | null>(null)
  const loadRoles = () => get<{ roles: RoleRow[]; permissions: Record<string, string> }>('/v1/admin/roles').then((r) => { setRoles(r.roles); setCatalogue(r.permissions) }, () => undefined)
  useEffect(() => { get<{ team: Member[] }>('/v1/admin/team').then((r) => setTeam(r.team), (e: Error) => setError(e.message)); void loadRoles() }, [])
  const saveRole = async () => {
    if (!roleForm) return
    const name = roleForm.name.trim()
    if (name.length < 2) return setRoleErr('The role name needs at least 2 characters.')
    setBusy(true); setRoleErr('')
    try {
      const body = { name, permissions: roleForm.permissions }
      const r = roleForm.key ? await put<{ roles: RoleRow[] }>(`/v1/admin/roles/${roleForm.key}`, body) : await post<{ roles: RoleRow[] }>('/v1/admin/roles', body)
      setRoles(r.roles); setRoleForm(null); toast(roleForm.key ? 'Role saved.' : `Role “${name}” added.`)
      get<{ team: Member[] }>('/v1/admin/team').then((t) => setTeam(t.team), () => undefined) // a rename moves its people
    } catch (e) { setRoleErr(e instanceof Error ? e.message : 'Could not save the role.') } finally { setBusy(false) }
  }
  const deleteRole = async () => {
    if (!removingRole) return
    setBusy(true); setRoleErr('')
    try { const r = await del<{ roles: RoleRow[] }>(`/v1/admin/roles/${removingRole.key}`); setRoles(r.roles); toast(`Role “${removingRole.name}” deleted.`); setRemovingRole(null) } catch (e) { setRoleErr(e instanceof Error ? e.message : 'Could not delete the role.') } finally { setBusy(false) }
  }

  const run = async (fn: () => Promise<{ team: Member[] }>, done: string, close: () => void) => {
    setBusy(true)
    try { const r = await fn(); setTeam(r.team); toast(done); close() } catch (e) { toast(e instanceof Error ? e.message : 'Could not save.') } finally { setBusy(false) }
  }
  const add = () => {
    if (!f.name.trim() || !f.email.trim() || !f.password) return toast('Fill in name, email and a password.')
    void run(() => post('/v1/admin/team', { ...f, name: f.name.trim(), email: f.email.trim() }), 'Team member added. Give them their password.', () => { setAdding(false); setF(BLANK_MEMBER) })
  }
  const change = (m: Member, body: Record<string, unknown>, done: string) =>
    run(() => put(`/v1/admin/team/${encodeURIComponent(m.email)}`, body), done, () => setEditing(null))
  const saveEdit = () => {
    if (!editing) return
    const body: Record<string, unknown> = {}
    if (editing.role !== editing.m.role) body['role'] = editing.role
    if (editing.password) body['password'] = editing.password
    if (!Object.keys(body).length) return setEditing(null)
    void change(editing.m, body, 'Saved.')
  }

  return (
    <>
      <div className="head"><h1>Team</h1>{isAdmin && <button type="button" className="btn p" onClick={() => setAdding(true)}>+ Add team member</button>}</div>
      <div className="panel">
        {error ? <div className="empty" role="alert">Could not load the team: {error}</div> : !team ? <div className="empty">Loading…</div> : (
          <div className="tw"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last sign-in</th><th>Status</th>{isAdmin && <th />}</tr></thead><tbody>
            {team.map((u) => {
              const self = u.email === me?.email
              return (
                <tr key={u.email}><td>{u.name}{self && <span className="muted"> (you)</span>}</td><td className="mono">{u.email}</td><td>{u.role}</td>
                  <td>{u.lastLoginAt ? ago(new Date(u.lastLoginAt).getTime()) : <span className="muted">Never</span>}</td>
                  <td><Chip tone={u.active ? 'good' : 'grey'}>{u.active ? 'Active' : 'Off'}</Chip></td>
                  {isAdmin && <td className="r">
                    <button type="button" className="btn sm" onClick={() => setEditing({ m: u, role: u.role, password: '' })}>Edit</button>{' '}
                    {!self && <button type="button" className="btn sm" disabled={busy} onClick={() => void change(u, { active: !u.active }, u.active ? `${u.name} switched off.` : `${u.name} switched on.`)}>{u.active ? 'Switch off' : 'Switch on'}</button>}
                  </td>}
                </tr>
              )
            })}
          </tbody></table></div>
        )}
        <div className="row mid" style={{ justifyContent: 'space-between' }}><h2>Roles</h2>{isAdmin && <button type="button" className="btn sm p" onClick={() => { setRoleErr(''); setRoleForm({ key: null, name: '', permissions: [] }) }}>+ Create role</button>}</div>
        <div className="tw"><table aria-label="Roles"><thead><tr><th>Role</th><th>Can do</th><th className="r">People</th>{isAdmin && <th />}</tr></thead><tbody>
          {roles.map((r) => (
            <tr key={r.key}><td><b>{r.name}</b></td>
              <td>{r.name === 'Admin' ? 'Everything' : r.permissions.length ? r.permissions.map((k) => catalogue[k] ?? k).join(', ') : <span className="muted">Nothing yet</span>}</td>
              <td className="r num">{r.people}</td>
              {isAdmin && <td className="r">{r.name === 'Admin' ? <span className="muted">Fixed</span> : <><button type="button" className="btn sm" onClick={() => { setRoleErr(''); setRoleForm({ key: r.key, name: r.name, permissions: r.permissions }) }}>Edit</button>{' '}<button type="button" className="btn sm danger" onClick={() => { setRoleErr(''); setRemovingRole(r) }}>Delete</button></>}</td>}
            </tr>
          ))}
        </tbody></table></div>
        <p className="muted" style={{ margin: 0 }}>A role change applies on the member’s next page load. Menu items a role cannot use are hidden, and the server refuses them too.</p>
      </div>
      {roleForm && (
        <Modal onClose={() => setRoleForm(null)}>
          <form className="stackv" onSubmit={(e) => { e.preventDefault(); void saveRole() }}>
            <h2>{roleForm.key ? 'Edit role' : 'Create role'}</h2>
            <Field label="Role name" id="rl-n"><input id="rl-n" value={roleForm.name} maxLength={40} autoFocus placeholder="e.g. Accounts" onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} /></Field>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="muted" style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>What this role can use</legend>
              {Object.entries(catalogue).map(([k, label]) => (
                <div key={k} className="chk"><label><input type="checkbox" style={{ width: 18, height: 18 }} checked={roleForm.permissions.includes(k)} onChange={(e) => setRoleForm({ ...roleForm, permissions: e.target.checked ? [...roleForm.permissions, k] : roleForm.permissions.filter((x) => x !== k) })} />{label}</label></div>
              ))}
            </fieldset>
            {roleErr && <div className="err" role="alert">{roleErr}</div>}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setRoleForm(null)}>Cancel</button>
              <button type="submit" className="btn p" disabled={busy}>{busy ? 'Saving…' : roleForm.key ? 'Save' : 'Create role'}</button>
            </div>
          </form>
        </Modal>
      )}
      {removingRole && (
        <Modal onClose={() => setRemovingRole(null)}>
          <h2>Delete the “{removingRole.name}” role?</h2>
          <p style={{ margin: 0 }}>{removingRole.people > 0 ? <>{removingRole.people} {removingRole.people === 1 ? 'person has' : 'people have'} this role, so it cannot be deleted yet. Give {removingRole.people === 1 ? 'them' : 'them'} another role first.</> : <>It can no longer be given to anyone. This cannot be undone, but you can create a role with the same name later.</>}</p>
          {roleErr && <div className="err" role="alert">{roleErr}</div>}
          <div className="mfoot"><button type="button" className="btn" onClick={() => setRemovingRole(null)}>Cancel</button>
            <button type="button" className="btn danger" disabled={busy || removingRole.people > 0} onClick={() => void deleteRole()}>{busy ? 'Deleting…' : 'Delete role'}</button></div>
        </Modal>
      )}
      {adding && (
        <Modal onClose={() => setAdding(false)}>
          <h2>Add team member</h2>
          <div className="row start"><Field label="Name" id="u-n"><input id="u-n" type="text" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="Email" id="u-e"><input id="u-e" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>
          <div className="row start">
            <div className="f"><label htmlFor="u-r">Role</label><select id="u-r" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{roles.map((r) => <option key={r.key} value={r.name}>{r.name}</option>)}</select></div>
            <Field label="Password" id="u-p" hint="At least 8 characters. Share it with them privately."><PasswordInput id="u-p" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
          </div>
          <div className="mfoot"><button type="button" className="btn" onClick={() => setAdding(false)}>Cancel</button>
            <button type="button" className="btn p" disabled={busy} onClick={add}>Add</button></div>
        </Modal>
      )}
      {editing && (
        <Modal onClose={() => setEditing(null)}>
          <h2>Edit {editing.m.name}</h2>
          <div className="f"><label htmlFor="e-r">Role</label><select id="e-r" value={editing.role} disabled={editing.m.email === me?.email} onChange={(e) => setEditing({ ...editing, role: e.target.value })}>{roles.map((r) => <option key={r.key} value={r.name}>{r.name}</option>)}</select></div>
          <Field label="New password" id="e-p" hint="Leave empty to keep the current password."><PasswordInput id="e-p" autoComplete="new-password" value={editing.password} onChange={(e) => setEditing({ ...editing, password: e.target.value })} /></Field>
          <div className="mfoot"><button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
            <button type="button" className="btn p" disabled={busy} onClick={saveEdit}>Save</button></div>
        </Modal>
      )}
    </>
  )
}

interface AuditEntry { id: string; at: string; by: string; action: string; shop: string | null; details: string }

interface AppError { id: string; shopId: string; shop: string; code: string; where: string; source: string; message: string; stack: string; version: string; at: string }

/** The error log of the desktop app, sent by shops in the online mode: every entry, newest first. Pick a shop to see its whole log. */
export function Errors() {
  const [params, setParams] = useSearchParams()
  const shop = params.get('shop') ?? ''
  const [q, setQ] = useState('')
  const [shops, setShops] = useState<Array<{ shopId: string; name: string }>>([])
  const [rows, setRows] = useState<AppError[] | null>(null)
  const [more, setMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [open, setOpen] = useState('')
  const [error, setError] = useState('')
  const query = (before?: string) => `/v1/admin/errors?${new URLSearchParams({ ...(shop ? { shop } : {}), ...(q.trim() ? { q: q.trim() } : {}), ...(before ? { before } : {}) })}`
  useEffect(() => { get<{ shops: Array<{ shopId: string; name: string }> }>('/v1/admin/shops').then((r) => setShops(r.shops), () => undefined) }, [])
  // search as you type, after a short pause; an older answer never replaces a newer one
  useEffect(() => {
    let live = true
    const t = setTimeout(() => {
      get<{ errors: AppError[]; more: boolean }>(query()).then((r) => { if (live) { setRows(r.errors); setMore(r.more); setError(''); setOpen('') } }, (e: Error) => { if (live) setError(e.message) })
    }, q ? 300 : 0)
    return () => { live = false; clearTimeout(t) }
  }, [q, shop])
  const loadMore = async () => {
    if (!rows?.length) return
    setLoadingMore(true)
    try { const r = await get<{ errors: AppError[]; more: boolean }>(query(rows[rows.length - 1]!.at)); setRows([...rows, ...r.errors]); setMore(r.more) } catch (e) { toast(e instanceof Error ? e.message : 'Could not load more.') } finally { setLoadingMore(false) }
  }
  const name = shops.find((s) => s.shopId === shop)?.name
  return (
    <>
      <div className="head"><div><h1>App errors{name ? ` · ${name}` : ''}</h1><div className="muted">Problems found by the desktop app. Only shops in the online mode send them; a shop in the offline mode sends a saved report. Kept 30 days.</div></div></div>
      <div className="panel">
        <div className="row">
          <div className="f"><label htmlFor="es">Shop</label>
            <select id="es" value={shop} onChange={(e) => setParams(e.target.value ? { shop: e.target.value } : {})}>
              <option value="">All shops</option>
              {shops.map((s) => <option key={s.shopId} value={s.shopId}>{s.name}</option>)}
            </select></div>
          <div className="f"><label htmlFor="eq">Search error code, place or message</label><input id="eq" type="text" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        {error ? <div className="empty" role="alert">Could not load the errors: {error}</div>
          : rows === null ? <div className="empty">Loading…</div>
          : rows.length ? (
            <>
              <div className="tw"><table><thead><tr><th>When</th>{!shop && <th>Shop</th>}<th>Code</th><th>Where</th><th>Problem</th><th>Version</th></tr></thead><tbody>
                {rows.map((e) => (
                  <Fragment key={e.id + e.shopId}>
                    <tr onClick={() => setOpen(open === e.id ? '' : e.id)} style={{ cursor: 'pointer' }}><td>{dt(new Date(e.at).getTime())}</td>{!shop && <td>{e.shop}</td>}<td className="mono">{e.code}</td><td>{e.where}</td><td>{e.message.split('\n')[0]}</td><td>{e.version}</td></tr>
                    {open === e.id && <tr><td colSpan={shop ? 5 : 6}><pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 12 }}>{`${e.source} · ${e.shop}\n\n${e.message}\n${e.stack}`}</pre></td></tr>}
                  </Fragment>
                ))}
              </tbody></table></div>
              {more && <div className="mfoot" style={{ justifyContent: 'center' }}><button type="button" className="btn" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? 'Loading…' : 'Show older'}</button></div>}
            </>
          ) : <div className="empty">{q.trim() ? 'Nothing matches.' : shop ? 'This shop has sent no errors.' : 'No errors reported. That is good news.'}</div>}
      </div>
    </>
  )
}

export function Audit() {
  const [q, setQ] = useState('')
  const [entries, setEntries] = useState<AuditEntry[] | null>(null)
  const [more, setMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const query = (before?: string) => `/v1/admin/audit?${new URLSearchParams({ ...(q.trim() ? { q: q.trim() } : {}), ...(before ? { before } : {}) })}`

  // search as you type, after a short pause; an older answer never replaces a newer one
  useEffect(() => {
    let live = true
    const t = setTimeout(() => {
      get<{ entries: AuditEntry[]; more: boolean }>(query()).then((r) => { if (live) { setEntries(r.entries); setMore(r.more); setError('') } }, (e: Error) => { if (live) setError(e.message) })
    }, q ? 300 : 0)
    return () => { live = false; clearTimeout(t) }
  }, [q])

  const loadMore = async () => {
    if (!entries?.length) return
    setLoadingMore(true)
    try {
      const r = await get<{ entries: AuditEntry[]; more: boolean }>(query(entries[entries.length - 1]!.at))
      setEntries([...entries, ...r.entries]); setMore(r.more)
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not load more.') } finally { setLoadingMore(false) }
  }

  return (
    <>
      <div className="head"><h1>Audit log</h1></div>
      <div className="panel"><div className="f"><label htmlFor="aq">Search who, action or shop</label><input id="aq" type="text" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {error ? <div className="empty" role="alert">Could not load the audit log: {error}</div>
          : entries === null ? <div className="empty">Loading…</div>
          : entries.length ? (
            <>
              <div className="tw"><table><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Shop</th><th>Details</th></tr></thead><tbody>
                {entries.map((a) => <tr key={a.id}><td>{dt(new Date(a.at).getTime())}</td><td>{a.by}</td><td>{a.action}</td><td>{a.shop ?? '—'}</td><td>{a.details}</td></tr>)}
              </tbody></table></div>
              {more && <div className="mfoot" style={{ justifyContent: 'center' }}><button type="button" className="btn" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? 'Loading…' : 'Show older'}</button></div>}
            </>
          ) : <div className="empty">{q.trim() ? 'Nothing matches.' : 'No changes recorded yet.'}</div>}
      </div>
    </>
  )
}
