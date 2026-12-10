import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { seed } from './check-learning-browser.mjs'

const endpoint = '/api/v1/study-sessions/'
const save = 'dialog button[type=submit]'
const loginForm = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const total = (count) => `document.querySelector('.study-summary[role=status]')?.textContent.startsWith('${count} buổi học')`
const cards = 'document.querySelectorAll(".study-entry").length'
const root = fileURLToPath(new URL('../..', import.meta.url))

function checkDatabase(instance, id, expected) {
  const python = process.env.QA_PYTHON ?? (process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
  const result = spawnSync(python, ['frontend/scripts/inspect-study-session-qa.py', '--instance', instance, '--id', id], {
    cwd: root, windowsHide: true, encoding: 'utf8', input: JSON.stringify(expected),
  })
  assert.equal(result.status, 0, 'The read-only SQLite check must match the expected row')
  assert.equal(JSON.parse(result.stdout).matched, true)
}

export async function checkStudySessions({ page, origin, instance, legacyList }) {
  const fixture = seed(instance)
  const note = 'Ghi chú FE-04.5 qua giao diện'
  const noteMatch = (text) => `Array.from(document.querySelectorAll('.study-entry__notes')).some(e => e.textContent === ${JSON.stringify(text)})`
  const currentMoment = `${fixture.dateA}T00:15`
  const updatedMoment = `${fixture.dateA}T00:45`

  async function login(email) {
    await page.wait('Study Sessions redirects to Login', loginForm)
    await page.fill('#login-email', email)
    await page.fill('#login-password', fixture.password)
    await page.click('.login-form__submit')
    await page.wait('Study Sessions opens', 'location.pathname === "/study-sessions" && Boolean(document.querySelector(".study-summary"))')
  }

  async function open(selector) {
    await page.click(selector)
    await page.wait('Study Session editor opens', 'Boolean(document.querySelector("dialog[open]"))')
  }

  async function setValues(values) {
    await page.evaluate(`(() => {
      for (const [name, value] of Object.entries(${JSON.stringify(values)})) {
        document.querySelector('dialog [name=' + name + ']').value = value
      }
    })()`)
  }

  async function filter(values) {
    await page.evaluate(`(() => {
      for (const [name, value] of Object.entries(${JSON.stringify(values)})) {
        const input = document.querySelector('.study-filters [name=' + name + ']')
        const proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
      }
    })()`)
    await page.click('.study-filters button[type=submit]')
  }

  async function logout() {
    await page.click('.session-status button')
    await page.wait('Logout completes', loginForm)
  }

  await page.call('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Honolulu' })
  await page.go('/study-sessions')
  await login(fixture.emailA)
  await page.wait('23 entries, first 20 on page 1', `${total(23)} && ${cards} === 20`)
  await page.click('.study-pagination a')
  await page.wait('Page 2 shows three items', `location.search === '?page=2' && ${cards} === 3`)
  await page.call('Page.reload')
  await page.wait('Reload preserves page', `location.search === '?page=2' && ${cards} === 3`)
  await page.click('.study-pagination a')
  await page.wait('Page 1 again', `location.search === '' && ${cards} === 20`)
  console.log('PASS Backend pagination and page retention after reload')

  await open('.study-filters + .study-actions button')
  assert.deepEqual(await page.evaluate('Array.from(document.querySelectorAll("#study-activity_type option"), e => e.value).filter(Boolean)'),
    ['speaking', 'listening', 'reading', 'writing', 'vocabulary', 'grammar'])
  await page.call('Emulation.setDeviceMetricsOverride', { width: 320, height: 800, deviceScaleFactor: 1, mobile: false })
  assert.ok(await page.evaluate('document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth'))
  const posts = page.count(endpoint, 'POST')
  await setValues({ activity_type: 'writing', duration_minutes: 721, score: 101, studied_at_local: currentMoment, notes: note })
  await page.click(save)
  await page.wait('Duration and score bounds', 'Boolean(document.querySelector("#study-duration_minutes-error") && document.querySelector("#study-score-error"))')
  assert.equal(page.count(endpoint, 'POST'), posts)
  assert.equal(await page.evaluate('document.querySelector("#study-notes").value'), note)
  assert.ok(await page.evaluate('document.querySelector("label[for=study-studied_at_local]").textContent.includes("Asia/Ho_Chi_Minh")'))
  await setValues({ duration_minutes: 15, score: '' })
  await page.click(save)
  await page.wait('New note shows in list', `!document.querySelector('dialog') && ${total(24)} && ${noteMatch(note)}`)
  assert.equal(page.count(endpoint, 'POST'), posts + 1)
  const created = await page.evaluate(`(async () => (await (await fetch('${endpoint}?activity_type=writing')).json()).results[0])()`)
  assert.equal(created.notes, note)
  assert.equal(created.duration_minutes, 15)
  assert.equal(created.score, null)
  assert.equal(Date.parse(created.studied_at), Date.parse(`${currentMoment}:00+07:00`))
  checkDatabase(instance, created.id, {
    owner: fixture.emailA, activity_type: 'writing', duration_minutes: 15, score: null, notes: note,
    studied_at: new Date(`${currentMoment}:00+07:00`).toISOString(),
  })
  console.log('PASS Six activities, validation, 320 px editor and UTC verified directly in SQLite')

  await page.call('Emulation.clearDeviceMetricsOverride')
  if (legacyList) {
    // Use real Django rows and remove only the metadata that older Django processes omit.
    page.on('Fetch.requestPaused', async ({ requestId, responseStatusCode }) => {
      try {
        if (responseStatusCode !== 200) {
          await page.call('Fetch.continueRequest', { requestId })
          return
        }
        const body = await page.call('Fetch.getResponseBody', { requestId })
        const payload = JSON.parse(body.base64Encoded ? Buffer.from(body.body, 'base64').toString('utf8') : body.body)
        delete payload.timezone
        await page.call('Fetch.fulfillRequest', {
          requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
          body: Buffer.from(JSON.stringify(payload)).toString('base64'),
        })
      } catch {
        await page.call('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => {})
      }
    })
    await page.call('Fetch.enable', { patterns: [{ urlPattern: `${origin}${endpoint}?*`, requestStage: 'Response' }] })
    await filter({ activity_type: 'writing', date_from: fixture.dateA, date_to: fixture.dateA })
    await page.wait('Filtered legacy response is rendered', `(${total(1)} && ${noteMatch(note)}) || Boolean(document.querySelector('.learning-state [role=alert]'))`)
    assert.equal(await page.evaluate('document.querySelector(".learning-state [role=alert]")?.textContent ?? null'), null)
    assert.ok(await page.evaluate('document.querySelector(".study-summary strong").textContent === "Asia/Ho_Chi_Minh" && document.querySelector(".study-entry time").textContent.includes("00:15")'))
    assert.ok(await page.evaluate('document.querySelector(".study-filters + .study-actions button").disabled'))
    await filter({ activity_type: 'grammar' })
    await page.wait('Legacy list displays an empty result rather than an invalid response', `${total(0)} && document.querySelector('.learning-panel[role=status]')?.textContent.includes('Không có buổi học phù hợp')`)
    await page.call('Fetch.disable')
    console.log('PASS Legacy paginated response keeps real matches, empty status and the profile timezone')
  }
  await filter({ activity_type: 'writing', date_from: fixture.dateA, date_to: fixture.dateA })
  await page.wait('Same local day includes the new session', `${total(1)} && ${noteMatch(note)}`)
  assert.ok(await page.evaluate('document.querySelector(".study-entry time").textContent.includes("00:15")'))
  await open('.study-entry button:first-child')
  assert.equal(await page.evaluate('document.querySelector("#study-studied_at_local").value'), currentMoment)
  await setValues({ duration_minutes: 27, score: 0, studied_at_local: updatedMoment, notes: `${note} đã sửa` })
  await page.click(save)
  await page.wait('Edited note reloads list', `!document.querySelector('dialog') && ${noteMatch(`${note} đã sửa`)}`)
  await page.call('Page.reload')
  await page.wait('Filter and edits survive reload', `${total(1)} && ${noteMatch(`${note} đã sửa`)} && document.querySelector('.study-entry time')?.textContent.includes('00:45')`)
  assert.ok(await page.evaluate('document.querySelector(".study-entry").textContent.includes("0/100") && document.querySelector(".study-entry").textContent.includes("27 phút")'))
  const url = `${endpoint}${created.id}/`
  const updated = await page.evaluate(`(async () => (await (await fetch(${JSON.stringify(url)})).json()))()`)
  assert.equal(Date.parse(updated.studied_at), Date.parse(`${updatedMoment}:00+07:00`))
  assert.equal(updated.score, 0)
  checkDatabase(instance, created.id, {
    owner: fixture.emailA, activity_type: 'writing', duration_minutes: 27, score: 0, notes: `${note} đã sửa`,
    studied_at: new Date(`${updatedMoment}:00+07:00`).toISOString(),
  })
  const beforeInvalid = page.count(endpoint)
  await filter({ date_from: '9998-01-01' })
  await page.wait('Invalid date range error', 'Boolean(document.querySelector("#study-filter-error"))')
  assert.equal(page.count(endpoint), beforeInvalid)
  await page.click('#app-sidebar a[href="/dashboard"]')
  await page.wait('Dashboard includes the edited session in today total', 'document.querySelector(".dashboard-metrics dd")?.textContent === "52 phút"')
  console.log('PASS UTC round trip, date and activity filters, edit, score zero and reload')

  await logout()
  await page.go('/study-sessions')
  await page.wait('Protected route retains destination', 'history.state?.usr?.returnTo?.pathname === "/study-sessions"')
  await login(fixture.emailB)
  await page.wait('B has no sessions', `${total(0)} && document.querySelector('.learning-panel[role=status]')?.textContent.includes('chưa ghi')`)
  const denied = await page.evaluate(`(async () => {
    const { data } = await (await fetch('/api/v1/auth/session/')).json()
    const headers = { 'X-CSRFToken': data.csrf_token, 'Content-Type': 'application/json' }
    const path = ${JSON.stringify(url)}
    return [(await fetch(path)).status,
      (await fetch(path, { method: 'PATCH', headers, body: JSON.stringify({ duration_minutes: 55 }) })).status,
      (await fetch(path, { method: 'DELETE', headers })).status]
  })()`)
  assert.deepEqual(denied, [404, 404, 404])
  console.log('PASS Account B cannot see, edit or delete the study session owned by A')

  await logout()
  await page.go(`/study-sessions?activity_type=writing&date_from=${fixture.dateA}&date_to=${fixture.dateA}`)
  await page.wait('Filtered route retained for A', 'history.state?.usr?.returnTo?.search.includes("activity_type=writing")')
  await login(fixture.emailA)
  await page.wait('Edited session still belongs to A', `${total(1)} && ${noteMatch(`${note} đã sửa`)}`)
  await open('.study-entry button:last-child')
  await page.click('dialog button[type=button]')
  await page.wait('Cancel preserves session', `!document.querySelector('dialog') && ${total(1)}`)
  await open('.study-entry button:last-child')
  await page.click(save)
  await page.wait('Delete refreshes filtered history', `!document.querySelector('dialog') && ${total(0)} && document.querySelector('.learning-panel[role=status]')?.textContent.includes('Không có buổi học phù hợp')`)
  assert.equal(await page.evaluate(`(async () => (await fetch(${JSON.stringify(url)})).status)()`), 404)
  checkDatabase(instance, created.id, null)
  await page.click('#app-sidebar a[href="/dashboard"]')
  await page.wait('Dashboard excludes the deleted session', 'document.querySelector(".dashboard-metrics dd")?.textContent === "25 phút"')
  assert.equal(page.exceptions(), 0)
  console.log('PASS Cancel, confirmed deletion, updated Dashboard and filtered empty state')
}
