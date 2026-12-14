// Fictional order from scripts/fde-faces.html. Amounts are integer cents.
// The exercise is local. No input ever updates a source document.
export const order = Object.freeze({
  number: '88140', account: '30218', sku: 'GL-NL-L', unit: 'case',
  date: '12-09', quantity: 40, cents: 1120, towels: 12, due: '12-20',
})
export const contract = Object.freeze({
  id: 'D-2026', account: '30218', sku: 'GL-NL-L', unit: 'case',
  from: '11-01', cents: 1240,
})
export const inventory = Object.freeze({ sku: 'TW-CF-12', available: 6, next: '12-22', incoming: 6 })
export const money = cents => '$' + (cents / 100).toFixed(2)
export const lines = Object.freeze([
  { sku: order.sku, name: 'Nitrile gloves, large', quantity: order.quantity, cents: order.cents },
  { sku: inventory.sku, name: 'C-fold towels, 12 pack', quantity: order.towels, cents: 1890 },
  { sku: 'SN-500', name: 'Hand sanitizer, 500 ml', quantity: 30, cents: 2400 },
  { sku: 'LN-33', name: 'Can liners, 33 gal', quantity: 20, cents: 3150 },
].map(line => Object.freeze(line)))

function makeDraft(later) {
  const items = lines.map(line => {
    const approved = line.sku === contract.sku ? contract.cents : line.cents
    const delayed = line.sku === inventory.sku ? later : 0
    const ready = line.quantity - delayed
    return { ...line, approved, ready, delayed,
      original: line.quantity * line.cents, total: line.quantity * approved,
      now: ready * approved, backorder: delayed * approved }
  })
  const sum = key => items.reduce((total, row) => total + row[key], 0)
  const original = sum('original'), total = sum('total')
  return { items, original, total, change: total - original,
    now: sum('now'), backorder: sum('backorder'), gloveCents: contract.cents,
    nowCases: inventory.available, laterCases: later }
}

export function match(po, terms) {
  if (po.account !== terms.account || po.sku !== terms.sku) return { error: 'Account or item mismatch' }
  if (po.unit !== terms.unit) return { error: 'A box cannot be priced as a case' }
  // MM-DD within the same fictional order year.
  if (po.date < terms.from) return { error: 'This contract was not in effect yet' }
  if (!Number.isSafeInteger(po.quantity) || po.quantity < 1) return { error: 'Check the quantity' }
  const difference = terms.cents - po.cents
  return { difference, gap: difference * po.quantity }
}
// Shared by the static first paint, interactive slip and decision log.
export function describePO(input, copy = false) {
  const [month, day] = input.date.split('-').map(Number)
  const date = new Date(Date.UTC(2000, month - 1, day)).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', timeZone: 'UTC'
  })
  return {
    label: (copy ? 'Test copy · PO ' : 'Purchase order ') + input.number,
    date,
    quantity: input.quantity + (input.unit === 'box' ? ' boxes' : ' cases') + ' of gloves',
    price: money(input.cents),
    basis: 'PO per ' + input.unit + ' · Contract per ' + contract.unit,
  }
}

export function reconcile(test = 'original', price = '', stock = '') {
  const overrides = { original: {}, unit: { unit: 'box' }, date: { date: '10-31' }, half: { quantity: 20 } }
  if (!Object.hasOwn(overrides, test)) throw new Error('Unknown example')
  const input = { ...order, ...overrides[test] }
  const comparison = match(input, contract)
  const slip = describePO(input, test !== 'original')
  const trace = [slip.label + ' · ' + slip.date + ' · account ' + input.account + ' · ' + input.sku,
    slip.quantity + ' at ' + slip.price + ' per ' + input.unit]
  const result = { input, slip, ...comparison, trace, draft: null, route: '' }
  function hold(task) {
    result.route = 'Simulated routing: ' + task + ' goes to Marcus, the distributor’s rep for this account, in his order review queue. No message is sent.'
    trace.push(result.route)
  }
  if (comparison.error) {
    trace.push(comparison.error)
    hold(test === 'unit' ? 'A unit check' : 'A request for the contract covering Oct 31')
    return result
  }
  trace.push('D-2026 applies. The item and case unit match.',
    input.quantity + ' × (' + money(contract.cents) + ' − ' + money(input.cents) + ') = ' + money(comparison.gap))
  if (test !== 'original') return result
  function accepted(reply, what) {
    const label = { yes: 'Buyer approved', no: 'Buyer refused', wait: 'No reply', dispute: 'Buyer disputes D-2026' }[reply]
    trace.push(what + ' · ' + (label || 'Waiting for buyer approval'))
    if (reply && reply !== 'yes') {
      if (reply === 'dispute') hold('A disputed contract flag')
      else if (reply === 'wait') hold('A follow-up on the ' + what.toLowerCase())
      else hold(what === 'Contract price' ? 'A price review' : 'A delivery review')
    }
    return reply === 'yes'
  }
  if (!accepted(price, 'Contract price')) return result
  const later = order.towels - inventory.available
  trace.push(inventory.sku + ' · ' + later + ' cases short for Dec 20. Next delivery Dec 22.')
  if (inventory.next <= order.due || later > inventory.incoming || later <= 0) throw new Error('Check split delivery fixture')
  if (!accepted(stock, 'Split shipment')) return result
  result.draft = makeDraft(later)
  if (result.draft.change !== comparison.gap || result.draft.now + result.draft.backorder !== result.draft.total)
    throw new Error('Draft failed reconciliation')
  trace.push('Draft only. No ERP entry or shipment.')
  return result
}
