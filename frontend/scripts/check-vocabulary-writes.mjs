import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { seed } from './check-learning-browser.mjs'

const endpoint = '/api/v1/vocabulary/'
const editor = 'dialog[open]'
const save = `${editor} button[type=submit]`
const field = (name) => `#vocabulary-edit-${name}`
const loginPage = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'

export async function checkVocabularyWrites({ page, hold, origin, instance }) {
  const fixture = seed(instance, { baseline: true })
  const word = `qa-${randomUUID()}`
  const titles = 'Array.from(document.querySelectorAll(".vocabulary-entry h2"), heading => heading.textContent)'
  const cardHas = (text) => `document.querySelector('.vocabulary-entry')?.textContent.includes(${JSON.stringify(text)})`
  const count = 'document.querySelector(".vocabulary-summary")?.textContent'

  async function login(email) {
    await page.wait('Login form', loginPage)
    await page.fill('#login-email', email)
    await page.fill('#login-password', fixture.password)
    await page.click('.login-form__remember input')
    await page.click('.login-form__submit')
    await page.wait('Vocabulary is authenticated', 'location.pathname === "/vocabulary" && Boolean(document.querySelector(".vocabulary-toolbar button"))')
  }

  async function openEditor(selector) {
    await page.click(selector)
    await page.wait('dialog open', 'Boolean(document.querySelector("dialog[open]"))')
  }

  async function change(name, value) {
    await page.evaluate(`document.querySelector(${JSON.stringify(field(name))}).select()`)
    await page.fill(field(name), value)
  }

  async function logout() {
    await page.click('.session-status button')
    await page.wait('Logout completes', loginPage)
  }

  await page.go('/vocabulary')
  await login(fixture.emailA)
  const ownedId = await page.evaluate(`(async () => (await (await fetch('${endpoint}')).json()).results[0].id)()`)
  const ownedPath = `${endpoint}${ownedId}/`
  await openEditor('.vocabulary-toolbar button')
  await page.call('Emulation.setDeviceMetricsOverride', { width: 320, height: 800, deviceScaleFactor: 1, mobile: false })
  assert.ok(await page.evaluate('document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth'))
  const before = page.count(endpoint, 'POST')
  await page.click(save)
  await page.wait('Invalid form focuses word', 'document.activeElement.id === "vocabulary-edit-word" && Boolean(document.querySelector("#vocabulary-edit-word-error"))')
  assert.equal(page.count(endpoint, 'POST'), before)
  await page.fill(field('word'), 'sample-21')
  await page.fill(field('meaning'), 'Original meaning')
  await page.click(save)
  await page.wait('Duplicate word error', 'document.querySelector("#vocabulary-edit-word-error")?.textContent.includes("đã có")')
  assert.equal(await page.evaluate('document.querySelector("#vocabulary-edit-meaning").value'), 'Original meaning')
  console.log('PASS Required fields, duplicate error, draft preservation and dialog at 320 px')

  await change('word', word)
  const held = await hold(page, endpoint, 'Response')
  const posts = page.count(endpoint, 'POST')
  await page.evaluate('document.querySelector("dialog form").requestSubmit(); document.querySelector("dialog form").requestSubmit()')
  assert.equal((await held()).responseStatusCode, 201)
  await page.wait('Unknown result blocks further submits', 'document.querySelector("dialog [role=alert]")?.textContent.includes("Chưa rõ") && !document.querySelector("dialog button[type=submit]")', 12_000)
  assert.equal(page.count(endpoint, 'POST'), posts + 1)
  const escape = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }
  await page.call('Input.dispatchKeyEvent', { ...escape, type: 'keyDown' })
  await page.call('Input.dispatchKeyEvent', { ...escape, type: 'keyUp' })
  assert.ok(await page.evaluate('document.querySelector("dialog[open] button")?.textContent.includes("Kiểm tra danh sách")'), 'Escape keeps the recovery action available')
  await page.call('Fetch.disable')
  await page.click('dialog button')
  await page.wait('Refresh shows the record already saved by Django', cardHas(word))
  assert.equal((await page.evaluate(titles)).filter((title) => title === word).length, 1)
  console.log('PASS A held create response sends one POST, keeps recovery open on Escape and shows the committed record on refresh')

  await page.call('Emulation.clearDeviceMetricsOverride')
  await openEditor('.vocabulary-entry button')
  await change('meaning', 'Updated meaning')
  await page.evaluate('document.querySelector("#vocabulary-edit-mastery_level").value = "mastered"')
  // On this QA endpoint only, remove the CSRF header to exercise Django's actual rejection.
  page.on('Fetch.requestPaused', ({ requestId, request }) => {
    const headers = Object.entries(request.headers).filter(([name]) => name.toLowerCase() !== 'x-csrftoken')
    void page.call('Fetch.continueRequest', { requestId, headers: headers.map(([name, value]) => ({ name, value })) }).catch(() => {})
  })
  await page.call('Fetch.enable', { patterns: [{ urlPattern: `${origin}${endpoint}*`, requestStage: 'Request' }] })
  await page.click(save)
  await page.wait('CSRF rejection preserves the draft', 'document.querySelector("dialog [role=alert]")?.textContent.includes("Phiên cần") && !document.querySelector("dialog button[type=submit]").disabled')
  assert.equal(await page.evaluate('document.querySelector("#vocabulary-edit-meaning").value'), 'Updated meaning')
  await page.call('Fetch.disable')
  await page.click(save)
  await page.wait('Updated data on the list', `${cardHas('Updated meaning')} && ${cardHas('Đã thuộc')}`)
  await page.call('Page.reload')
  await page.wait('Updated meaning and mastery persist', `${cardHas('Updated meaning')} && ${cardHas('Đã thuộc')}`)
  console.log('PASS CSRF rejection preserves edit draft; intentional retry updates meaning and mastery after reload')

  await openEditor('.vocabulary-entry__actions button:last-child')
  assert.ok(await page.evaluate(`document.querySelector('dialog').textContent.includes(${JSON.stringify(word)})`))
  await page.click('dialog button[type=button]')
  await page.wait('Cancel closes and preserves entry', `!document.querySelector('dialog') && (${cardHas(word)})`)
  await openEditor('.vocabulary-entry__actions button:last-child')
  await page.click(save)
  await page.wait('Deleted entry removed', `${count}?.startsWith('21 ') && !(${cardHas(word)})`)
  await page.click('.vocabulary-pagination a')
  await page.wait('Page 2 has its final entry', 'location.search === "?page=2" && document.querySelectorAll(".vocabulary-entry").length === 1')
  await openEditor('.vocabulary-entry__actions button:last-child')
  await page.click(save)
  await page.wait('Last deletion goes to page 1', `location.search === '' && ${count}?.startsWith('20 ')`)
  await page.call('Page.reload')
  await page.wait('Delete persists after reload', `${count}?.startsWith('20 ')`)
  console.log('PASS Cancel preserves the word; deleting the final entry on page 2 returns to page 1')

  await logout()
  await page.go('/vocabulary')
  await page.wait('Protected route keeps destination', 'history.state?.usr?.returnTo?.pathname === "/vocabulary"')
  await login(fixture.emailB)
  await page.wait('Account B has its own empty list', 'document.querySelector(".learning-panel[role=status]")?.textContent.includes("chưa có từ")')
  const ownerChecks = await page.evaluate(`(async () => {
    const { data } = await (await fetch('/api/v1/auth/session/')).json()
    const headers = { 'X-CSRFToken': data.csrf_token, 'Content-Type': 'application/json' }
    const url = ${JSON.stringify(ownedPath)}
    const patch = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify({ meaning: 'QA ownership check' }) })
    const remove = await fetch(url, { method: 'DELETE', headers })
    return [patch.status, remove.status]
  })()`)
  assert.deepEqual(ownerChecks, [404, 404])
  await openEditor('.vocabulary-toolbar button')
  await page.fill(field('word'), 'sample-21')
  await page.fill(field('meaning'), 'Account B has an independent entry')
  await page.click(save)
  await page.wait('Normal POST closes the form and shows the saved word', `!document.querySelector('dialog') && (${cardHas('Account B has an independent entry')})`)
  console.log('PASS Account B cannot edit or delete an A record and can create its own entry with the same word')
  await openEditor('.vocabulary-toolbar button')
  await page.fill(field('word'), word)
  await page.fill(field('meaning'), 'A change after session loss')
  await page.call('Network.deleteCookies', { name: 'let_sessionid', url: origin })
  const afterLogout = page.count(endpoint, 'POST')
  await page.click(save)
  await page.wait('Session loss closes the editor and returns to Login', `(${loginPage}) && !document.querySelector('dialog')`)
  assert.equal(page.count(endpoint, 'POST'), afterLogout)
  assert.equal(page.exceptions(), 0)
  console.log('PASS Account B sees no A records; expired session prevents a write before dispatch')
}
