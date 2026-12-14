import assert from 'node:assert/strict'

export async function checkActivePO(page, variant, original) {
  const expected = {
    half: ['20 cases', 'Dec 9', 'case', '$24.00 gap'],
    unit: ['40 boxes', 'Dec 9', 'box', 'Unit mismatch'],
    date: ['40 cases', 'Oct 31', 'case', 'Date mismatch'],
    original: ['40 cases', 'Dec 9', 'case', '$48.00 gap'],
  }
  const [quantity,date,basis,badge] = expected[variant]
  const read = async sel => {
    const node = page.locator(sel)
    assert(await node.isVisible(),sel)
    return (await node.innerText()).replace(/\s+/g,' ').trim()
  }
  const label = variant === 'original' ? 'Purchase order 88140' : 'Test copy · PO 88140'
  assert.equal(await read('#po-label'),label)
  assert.equal(await read('#po-date'),date)
  assert.equal(await read('#po-quantity'),quantity+' of gloves')
  assert.equal(await read('#po-price'),'$11.20')
  assert.equal(await read('#po-basis'),'PO per '+basis+' · Contract per case')
  assert.equal(await read('#gap'),badge)
  assert.match(await read('.terms'),/From Nov 1.*\$12\.40.*Per case of gloves/)
  assert.equal(await page.locator('#source-order .roll').textContent(),original)
  assert.equal(await page.locator('#ledger').isVisible(),false)
  assert.equal(await page.locator('#receipt').isVisible(),false)
  assert.equal(await page.locator('#items li').count(),0)
  for(const id of ['balance','allocation','ledger']) assert.equal(await page.locator('#'+id).textContent(),'')
  const trace=await page.locator('#log').textContent()
  assert(trace.includes(date) && trace.includes(quantity) && trace.includes(label))
  assert.doesNotMatch(trace,/Buyer approved|Buyer refused|No reply|Draft only|disputed contract/)
  assert.equal(await page.locator('#route').isVisible(),['unit','date'].includes(variant))
  assert.equal(await page.locator('[data-do=yes]').count(),variant==='original'?1:0)
  return {label,date,quantity,basis,badge}
}

export async function checkFocus(page, id) {
  const metrics = await page.locator('#'+id+' summary').evaluate(el => {
    const css = getComputedStyle(el)
    return {focus:el.matches(':focus-visible'),width:parseFloat(css.outlineWidth),
      gap:el.nextElementSibling.getBoundingClientRect().top - el.getBoundingClientRect().bottom
        - parseFloat(css.outlineWidth) - parseFloat(css.outlineOffset)}
  })
  assert(metrics.focus && metrics.width >= 2 && metrics.gap >= 5,JSON.stringify(metrics))
  return metrics.gap
}
