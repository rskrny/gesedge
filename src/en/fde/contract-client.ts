import { reconcile, money, order, inventory, contract } from './reconcile.mjs'

const el = (id:string) => document.getElementById(id)!
const test = el('test') as HTMLSelectElement
const actions = el('actions')
const papers = el('papers')
let price = '', stock = ''
test.value = 'original'
function action(id:string, label:string) {
  const b = document.createElement('button')
  b.dataset.do = id
  b.textContent = label
  actions.append(b)
}
function receipt(draft:NonNullable<ReturnType<typeof reconcile>['draft']>) {
  const rows = draft.items.map((item:typeof draft.items[number]) => {
    const li = document.createElement('li')
    const add = (tag:string, text:string) => {
      const node = document.createElement(tag)
      node.textContent = text
      li.append(node)
    }
    add('b', item.name + ' · ' + item.sku)
    add('span', 'PO: ' + item.quantity + ' cases × ' + money(item.cents) + ' = ' + money(item.original))
    add('span', 'Draft: ' + item.quantity + ' cases × ' + money(item.approved) + ' = ' + money(item.total))
    add('span', 'Now: ' + item.ready + ' cases · ' + money(item.now))
    add('span', 'Dec 22: ' + item.delayed + ' cases · ' + money(item.backorder))
    return li
  })
  el('items').replaceChildren(...rows)
  el('balance').textContent = 'Original ' + money(draft.original) + ' + glove adjustment ' + money(draft.change) + ' = ' + money(draft.total)
  el('allocation').textContent = 'Now ' + money(draft.now) + ' + Dec 22 ' + money(draft.backorder) + ' = ' + money(draft.total)
}
function render(move:boolean) {
  const r = reconcile(test.value, price, stock)
  el('experiment').querySelector('summary')!.textContent = test.value === 'original' ? 'Try a different input' : 'Test copy · ' + test.selectedOptions[0].text
  el('po-label').textContent = r.slip.label
  el('po-date').textContent = r.slip.date
  el('po-price').textContent = r.slip.price
  el('po-quantity').textContent = r.slip.quantity
  el('po-item').textContent = r.input.sku
  el('po-basis').textContent = r.slip.basis
  const draft = r.draft
  el('route').hidden = !r.route
  el('route').textContent = r.route
  el('receipt').hidden = !draft
  if (draft) receipt(draft)
  else {
    el('receipt').removeAttribute('open')
    el('items').replaceChildren()
    el('allocation').textContent = el('balance').textContent = ''
  }
  const second = price === 'yes'
  const pending = second ? stock : price
  const amount = money(r.gap || 0)
  papers.classList.add('matched')
  papers.classList.toggle('approved', second)
  papers.classList.toggle('ready', !!draft)
  el('gap').hidden = el('audit').hidden = el('experiment').hidden = false
  el('gap').textContent = r.error ? (r.input.unit !== contract.unit ? 'Unit mismatch' : 'Date mismatch') : price === 'dispute' ? 'Disputed' : second ? 'Price agreed' : amount + ' gap'
  el('log').replaceChildren(...r.trace.map((line:string) => {
    const item = document.createElement('li')
    item.textContent = line
    return item
  }))
  actions.replaceChildren()
  let title:string, reason:string
  if (r.error || test.value !== 'original') {
    title = r.error || 'Test copy · ' + amount + ' gap'
    reason = r.error ? (test.value === 'unit' ? 'Unit mismatch. Hold until someone verifies how many boxes make a case.' : 'Date mismatch. The Oct 31 order predates the Nov 1 terms. No price applied.') :
      r.input.quantity + ' cases × ' + money(r.difference) + ' per case. This copy cannot change the order.'
    action('reset','Return to the original')
  } else if (draft) {
    title = 'Both changes approved. Draft only.'
    reason = 'The buyer agreed to ' + money(draft.gloveCents) + ' per glove case and the towel split. The draft for all four lines totals ' + money(draft.total) + '. Nothing went to an ERP.'
    action('reset','Run the example again')
  } else if (pending) {
    if (pending === 'dispute') {
      title = 'Contract disputed. Order held.'
      reason = 'The buyer questions whether D-2026 applies. Verify the signed agreement before proposing a price.'
    } else if (pending === 'wait') {
      title = second ? 'No reply on the split. Order held.' : 'No price reply. Order held.'
      reason = second ? 'The buyer approved the price only. Neither shipment is released.' : 'Silence leaves the original price unchanged. No draft can proceed.'
    } else {
      title = second ? 'Split refused. Order held.' : 'Price refused. Order held.'
      reason = second ? 'The buyer accepted the price but needs all 12 cases by Dec 20. Find another delivery plan.' : 'The buyer declined $12.40 per case. The PO stays at $11.20. No stock decision has been made.'
    }
    action('retry','Try another simulated reply')
    action('reset','Start over')
  } else {
    title = second ? 'Price approved. Stock still blocks entry.' : amount + ' below contract'
    reason = second ? 'The buyer confirmed ' + money(contract.cents) + '. Only ' + inventory.available + ' of ' + order.towels +
      ' towel cases are ready by Dec 20. The rest arrive Dec 22. Simulate the buyer’s reply to a split shipment.' :
      'Same account, glove code and case unit. Dec 9 falls after Nov 1. ' + r.input.quantity + ' × ' + money(r.difference) +
      ' = ' + amount + '. The order is held. Simulate the buyer’s reply.'
    action('yes',second ? 'Accept 6 now, 6 on Dec 22' : 'Confirm ' + money(contract.cents) + ' per case')
    action('no',second ? 'Decline split' : 'Decline price')
    if (!second) action('dispute','Dispute contract')
    action('wait','No reply')
  }
  el('result').textContent = title
  el('reason').textContent = reason
  el('ledger').hidden = !second
  const ledger = el('ledger')
  ledger.replaceChildren()
  if (second) {
    const first = document.createElement('b')
    const last = document.createElement('span')
    first.textContent = draft ? money(draft.now) + ' now' : 'Towels · ' + order.towels + ' cases ordered'
    last.textContent = draft ? money(draft.backorder) + ' on Dec 22' : inventory.available + ' ready · Due Dec 20'
    ledger.append(first, last)
  }
  if (move) {
    el('outcome').focus({preventScroll:true})
    const bounds = actions.getBoundingClientRect()
    if (bounds.bottom > innerHeight - 8 || el('outcome').getBoundingClientRect().top < 0)
      el('outcome').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
  }
}
actions.addEventListener('click', e => {
  const button = (e.target as Element).closest('button')
  if (!button) return
  // Keep a double tap on price confirmation from also accepting a split.
  if (e.detail > 1) return
  const choice = button.dataset.do!
  if (choice === 'reset') {
    test.value = 'original'
    price = stock = ''
    el('experiment').removeAttribute('open')
    el('audit').removeAttribute('open')
  } else if (choice !== 'compare') {
    const value = choice === 'retry' ? '' : choice
    if (price === 'yes') stock = value
    else price = value
  }
  render(true)
})
test.addEventListener('change', () => {
  price = stock = ''
  render(false)
  if (el('outcome').getBoundingClientRect().top < 0) el('outcome').scrollIntoView({block:'start'})
})
el('controls').hidden = false
