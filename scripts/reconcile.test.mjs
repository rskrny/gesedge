import { test } from 'node:test'
import assert from 'node:assert/strict'
import { match, reconcile, order, contract } from '../src/en/fde/reconcile.mjs'

test('account, item, units and dates gate integer-cent arithmetic', () => {
  for (const patch of [{account:'other'}, {sku:'other'}, {unit:'box'}, {date:'10-31'}, {quantity:0}])
    assert.ok(match({...order,...patch},contract).error)
  assert.deepEqual(match({...order,date:contract.from},contract),{difference:120,gap:4800})
  assert.equal(reconcile('half').gap,2400)
  assert.equal(reconcile('original').gap,4800)
  for (const v of ['unit','date','half']) assert.equal(reconcile(v,'yes','yes').draft,null)
})
test('only two positive buyer replies permit a draft, with unchanged source prices', () => {
  for (const price of ['', 'wait','no','dispute','yes']) for (const stock of ['','wait','no','dispute','yes']) {
    const {draft} = reconcile('original',price,stock)
    if (price === 'yes' && stock === 'yes')
      assert.deepEqual({...draft,items:undefined},{items:undefined,original:202480,change:4800,now:195940,backorder:11340,total:207280,gloveCents:1240,nowCases:6,laterCases:6})
    else assert.equal(draft,null)
  }
  assert.equal(order.cents,1120)
  assert.equal(contract.cents,1240)
})

test('line-level allocations preserve quantities and the PO', () => {
  const {items} = reconcile('original','yes','yes').draft
  assert.deepEqual(items.map(i => [i.sku,i.quantity,i.cents,i.approved,i.ready,i.delayed]), [
    ['GL-NL-L',40,1120,1240,40,0], ['TW-CF-12',12,1890,1890,6,6],
    ['SN-500',30,2400,2400,30,0], ['LN-33',20,3150,3150,20,0]
  ])
  for (const i of items) assert.equal(i.now+i.backorder,i.total)
  assert.match(reconcile('original','dispute').route,/disputed contract/)
  assert.match(reconcile('original','yes','no').route,/delivery review/)
})
