// Accept only visible browser text, never import the site's calculation or fixture.
import assert from 'node:assert/strict'

export async function checkReceipt(page) {
  const read = async selector => {
    const node = page.locator(selector)
    assert(await node.isVisible(), selector)
    return (await node.innerText()).replace(/\s+/g, ' ')
  }
  const amounts = text => [...text.matchAll(/\$(\d+)\.(\d{2})/g)].map(m => 100 * Number(m[1]) + Number(m[2]))
  const cases = text => Number(text.match(/(\d+) cases/)[1])
  const rows = page.locator('#items li')
  assert.equal(await rows.count(), 4)
  const expected = [
    ['GL-NL-L',40,1120,1240,40,0], ['TW-CF-12',12,1890,1890,6,6],
    ['SN-500',30,2400,2400,30,0], ['LN-33',20,3150,3150,20,0],
  ]
  let original = 0, total = 0, now = 0, later = 0
  for (const [i,[sku,qty,poPrice,draftPrice,ready,delayed]] of expected.entries()) {
    const root = '#items li:nth-child(' + (i+1) + ')'
    assert((await read(root+' b')).includes(sku))
    const [po, draft, first, last] = await Promise.all([1,2,3,4].map(n=>read(root+' span:nth-of-type('+n+')')))
    assert.match(po,/^PO:/)
    assert.match(draft,/^Draft:/)
    assert.match(first,/^Now:/)
    assert.match(last,/^Dec 22:/)
    const [before,after] = [amounts(po)[0],amounts(draft)[0]]
    assert.deepEqual([cases(po),before,after,cases(first),cases(last)],[qty,poPrice,draftPrice,ready,delayed])
    assert.equal(cases(po),cases(draft))
    assert.equal(cases(first)+cases(last),cases(po))
    const a=cases(po)*before, b=cases(draft)*after, c=cases(first)*after, d=cases(last)*after
    assert.deepEqual(amounts(po),[before,a])
    assert.deepEqual(amounts(draft),[after,b])
    assert.deepEqual(amounts(first),[c])
    assert.deepEqual(amounts(last),[d])
    assert.equal(c+d,b)
    original+=a; total+=b; now+=c; later+=d
  }
  assert.deepEqual(amounts(await read('#balance')),[original,total-original,total])
  assert.deepEqual(amounts(await read('#allocation')),[now,later,total])
  assert.deepEqual(amounts(await read('#ledger')),[now,later])
  assert.equal(amounts(await read('#reason')).at(-1),total)
  assert.equal(now+later,total)
  return {original,change:total-original,now,later,total}
}
