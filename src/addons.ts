/** The add-on catalogue (example prices until the Admin sets the final ones). `k` is the key plans store in `includes`. */
export interface Addon { k: string; n: string; d: string; price: number; net: boolean }
export const ADDONS: Addon[] = [
  { k: 'whatsapp_bill', n: 'WhatsApp bill', d: 'Bill sent to the customer automatically after billing', price: 299, net: true },
  { k: 'whatsapp_store', n: 'WhatsApp store', d: 'Catalog with live stock and online orders', price: 799, net: true },
  { k: 'alterations', n: 'Alterations', d: 'Tailor jobs, tags and ready messages', price: 0, net: false },
  { k: 'coins', n: 'Coins (loyalty)', d: 'Customers earn and use coins', price: 0, net: false },
  { k: 'serial', n: 'Serial-number stock', d: 'Unique code on every piece', price: 199, net: false },
  { k: 'extra_counter', n: 'Extra counter', d: 'One more billing PC in the same shop', price: 167, net: false }
]
export const addonName = (k: string): string => ADDONS.find((a) => a.k === k)?.n ?? k
