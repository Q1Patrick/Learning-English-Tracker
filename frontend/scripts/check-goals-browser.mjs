import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { seed } from './check-learning-browser.mjs'

const endpoint = '/api/v1/goals/'
const submit = 'dialog button[type=submit]'
const loginForm = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'

export async function checkGoalDraftSession({ page, instance }) {
  const fixture = seed(instance)
  await page.go('/goals')
  await page.wait('Goal Login form', loginForm)
  await page.fill('#login-email', fixture.emailA)
  await page.fill('#login-password', fixture.password)
  await page.click('.login-form__submit')
  await page.wait('Goals loaded without Remember me', 'Boolean(document.querySelector(".goals-actions button"))')
  await page.click('.goals-actions button')
  await page.wait('goal editor opens', 'Boolean(document.querySelector("dialog[open]"))')
  await page.evaluate(`document.querySelector('#goal-target_date').value = ${JSON.stringify(fixture.dateA)};
    document.querySelector('#goal-target_minutes').value = '40'`)

  let notes = 'Draft'
  await page.fill('#goal-notes', notes)
  for (const part of [' stays', ' while', ' I', ' type.']) {
    await delay(4_000)
    assert.equal(await page.evaluate('location.pathname'), '/goals', 'Typing across the idle limit must not redirect to Login')
    await page.fill('#goal-notes', part)
    notes += part
    assert.equal(await page.evaluate('document.querySelector("#goal-notes").value'), notes)
  }
  assert.ok(page.count('/api/v1/auth/session/activity/', 'POST') >= 2)
  assert.equal(page.count(endpoint, 'POST'), 0, 'Typing has not submitted a goal')
  await page.click(submit)
  await page.wait('Notes saved', `!document.querySelector('dialog') && document.querySelector('.goal-entry__notes')?.textContent === ${JSON.stringify(notes)}`)
  assert.equal(page.count(endpoint, 'POST'), 1)
  console.log('PASS Trusted typing for more than 12 seconds keeps the form available and saves the entire note')

  await page.click('.goals-actions button')
  await page.wait('Untouched editor opens', 'Boolean(document.querySelector("dialog[open]"))')
  const touches = page.count('/api/v1/auth/session/activity/', 'POST')
  await page.wait('Untouched editor still expires', loginForm, 20_000)
  assert.equal(page.count('/api/v1/auth/session/activity/', 'POST'), touches)
  assert.equal(page.exceptions(), 0)
  console.log('PASS Leaving the editor idle makes no activity requests and still returns to Login')
}

export async function checkGoalsBrowser({ page, hold, origin, instance }) {
  const fixture = seed(instance)
  const sidebar = (path) => `#app-sidebar a[href="${path}"]`
  const entry = (date) => `.goal-entry:has(time[datetime="${date}"])`
  const goalText = (date, minutes) => `document.querySelector(${JSON.stringify(`${entry(date)} .goal-entry__minutes`)})?.textContent === '${minutes} phút'`
  const total = (count) => `document.querySelector('.goals-summary[role=status]')?.textContent.startsWith('${count} mục tiêu')`
  const formReady = 'Boolean(document.querySelector("dialog[open]"))'

  async function login(email) {
    await page.wait('Login form', loginForm)
    await page.fill('#login-email', email)
    await page.fill('#login-password', fixture.password)
    await page.click('.login-form__remember input')
    await page.click('.login-form__submit')
    await page.wait('signed in', 'Boolean(document.querySelector(".session-status"))')
  }

  async function open(selector) {
    await page.click(selector)
    await page.wait('goal editor opens', formReady)
  }

  async function input(date, minutes, notes = '') {
    await page.evaluate(`document.querySelector('#goal-target_date').value = ${JSON.stringify(date)};
      document.querySelector('#goal-target_minutes').value = ${JSON.stringify(String(minutes))};
      document.querySelector('#goal-notes').value = ${JSON.stringify(notes)}`)
  }

  async function dashboard(target, remaining, progress) {
    await page.click(sidebar('/dashboard'))
    await page.wait('Dashboard displays progress from Django', `document.querySelector('#dashboard-progress')?.value === ${progress}`)
    assert.deepEqual(await page.evaluate('Array.from(document.querySelectorAll(".dashboard-metrics dd"), el => el.textContent)'), [
      '25 phút', `${target} phút`, `${remaining} phút`, '1',
    ])
    assert.equal(await page.evaluate('document.querySelector(".dashboard-today time").dateTime'), fixture.dateA)
    assert.ok(await page.evaluate('document.querySelector(".dashboard-today__date").textContent.includes("Asia/Ho_Chi_Minh")'))
  }

  await page.call('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Honolulu' })
  await page.go('/goals')
  await login(fixture.emailA)
  await page.wait('20 archived goals', total(20))
  const olderDate = await page.evaluate('document.querySelector(".goal-entry time").dateTime')
  await dashboard(30, 5, 83.3)
  await page.click(sidebar('/goals'))
  await page.wait('Goals ready', total(20))
  await open('.goals-actions button')
  await page.call('Emulation.setDeviceMetricsOverride', { width: 320, height: 800, deviceScaleFactor: 1, mobile: false })
  assert.ok(await page.evaluate('document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth'))
  const preValidation = page.count(endpoint, 'POST')
  for (const minutes of [4, 481, 5.5]) {
    await input(fixture.dateA, minutes)
    await page.click(submit)
    await page.wait('minutes validation', 'Boolean(document.querySelector("#goal-target_minutes-error"))')
  }
  assert.equal(page.count(endpoint, 'POST'), preValidation)
  await input(fixture.dateA, 40, 'Daily goal from QA')
  const response = await hold(page, endpoint, 'Response')
  await page.evaluate('document.querySelector("dialog form").requestSubmit(); document.querySelector("dialog form").requestSubmit()')
  assert.equal((await response()).responseStatusCode, 201)
  await page.wait('Timeout shows review action instead of automatic write', 'document.querySelector("dialog [role=alert]")?.textContent.includes("Chưa rõ") && !document.querySelector("dialog button[type=submit]")', 12_000)
  assert.equal(page.count(endpoint, 'POST'), preValidation + 1)
  await page.call('Fetch.disable')
  await page.click('dialog button')
  await page.wait('Review shows persisted goal', goalText(fixture.dateA, 40))
  await page.call('Emulation.clearDeviceMetricsOverride')
  await dashboard(40, 15, 62.5)
  console.log('PASS Limits, 320 px modal, one timed-out POST, real 40-minute goal and Dashboard at 62.5%')

  await page.click(sidebar('/goals'))
  await page.wait('Goal list has 21 items', total(21))
  await open('.goals-actions button')
  await input(fixture.dateA, 50, 'Keep this note')
  await page.click(submit)
  await page.wait('Duplicate date feedback', 'document.querySelector("#goal-target_date-error")?.textContent.includes("đã có")')
  assert.equal(await page.evaluate('document.querySelector("#goal-notes").value'), 'Keep this note')
  await page.click('dialog button[type=button]')
  await open(`${entry(fixture.dateA)} button:first-child`)
  assert.equal(await page.evaluate('document.querySelector("#goal-target_date").value'), fixture.dateA)
  await input(fixture.dateA, 50, 'Updated target')
  await page.click(submit)
  await page.wait('Today updates to 50', goalText(fixture.dateA, 50))
  await page.call('Page.reload')
  await page.wait('Date and updated goal survive reload', goalText(fixture.dateA, 50))
  await dashboard(50, 25, 50)
  await page.click(sidebar('/goals'))
  await page.wait('Both dates visible', goalText(fixture.dateA, 50))
  await open(`${entry(olderDate)} button:first-child`)
  await input(olderDate, 55)
  await page.click(submit)
  await page.wait('Older goal updates', goalText(olderDate, 55))
  await dashboard(50, 25, 50)
  console.log('PASS Duplicate date keeps draft; edit persists after reload; changing another date leaves today unchanged')

  await page.click(sidebar('/goals'))
  await page.wait('Paged list ready', total(21))
  await page.click('.goals-pagination a')
  await page.wait('Page 2 has one item', 'location.search === "?page=2" && document.querySelectorAll(".goal-entry").length === 1')
  await page.call('Page.reload')
  await page.wait('Page 2 survives reload', 'location.search === "?page=2" && document.querySelectorAll(".goal-entry").length === 1')
  await open('.goal-entry button:last-child')
  await page.click('dialog button[type=button]')
  await page.wait('Cancel preserves final goal', '!document.querySelector("dialog") && document.querySelectorAll(".goal-entry").length === 1')
  await open('.goal-entry button:last-child')
  await page.click(submit)
  await page.wait('Deleting last item returns to page 1', `location.search === '' && (${total(20)})`)
  await open(`${entry(fixture.dateA)} button:last-child`)
  await page.click(submit)
  await page.wait('Today goal is deleted', total(19))
  await dashboard(30, 5, 83.3)
  console.log('PASS Pagination, delete cancel, last-page fallback and Dashboard returns to profile default')

  const ownedId = await page.evaluate(`(async () => (await (await fetch('${endpoint}')).json()).results[0].id)()`)
  await page.click('.session-status button')
  await page.wait('Logout', loginForm)
  await page.go('/goals')
  await page.wait('Protected route retains destination', 'history.state?.usr?.returnTo?.pathname === "/goals"')
  await login(fixture.emailB)
  await page.wait('B list is empty', 'document.querySelector(".learning-page .learning-panel[role=status]")?.textContent.includes("chưa có mục tiêu")')
  const ownPath = JSON.stringify(`${endpoint}${ownedId}/`)
  const statuses = await page.evaluate(`(async () => {
    const { data } = await (await fetch('/api/v1/auth/session/')).json()
    const headers = { 'X-CSRFToken': data.csrf_token, 'Content-Type': 'application/json' }
    return [
      (await fetch(${ownPath}, {method: 'PATCH', headers, body: JSON.stringify({target_minutes: 90})})).status,
      (await fetch(${ownPath}, {method: 'DELETE', headers})).status
    ]
  })()`)
  assert.deepEqual(statuses, [404, 404])
  await open('.goals-actions button')
  await input(olderDate, 5)
  await page.click(submit)
  await page.wait('B saves own goal for same date at lower bound', `${total(1)} && ${goalText(olderDate, 5)}`)
  await open(`${entry(olderDate)} button:first-child`)
  await input(olderDate, 480)
  await page.click(submit)
  await page.wait('Upper bound is accepted', goalText(olderDate, 480))
  await open('.goals-actions button')
  await input(fixture.dateA, 35)
  const posts = page.count(endpoint, 'POST')
  await page.call('Network.deleteCookies', { name: 'let_sessionid', url: origin })
  await page.click(submit)
  await page.wait('Session loss prevents a save and returns to Login', `(${loginForm}) && !document.querySelector('dialog')`)
  assert.equal(page.count(endpoint, 'POST'), posts)
  assert.equal(page.exceptions(), 0)
  console.log('PASS Accounts are isolated, 5 and 480 are accepted, and session loss blocks the write')
}
