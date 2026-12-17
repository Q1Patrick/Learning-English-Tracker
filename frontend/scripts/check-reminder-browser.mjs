import assert from 'node:assert/strict'
import { captureQA } from './capture-qa.mjs'
import { setTimeout as delay } from 'node:timers/promises'
import { seed } from './check-learning-browser.mjs'

const summary = '/api/v1/vocabulary/review/summary/'
const reminder = '/api/v1/vocabulary/review/reminder/'
const loginForm = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const bell = '.review-notice__bell'
const panel = '.review-notice__panel'
const toast = '.review-notice__toast'
const exists = (selector) => `Boolean(document.querySelector('${selector}'))`
const badge = (value) => `document.querySelector('.review-notice__badge')?.textContent === '${value}'`
const read = `document.querySelector('${bell}')?.dataset.unread === 'false'`
const open = `document.querySelector('${bell}')?.getAttribute('aria-expanded') === 'true'`

export async function checkReminder({ page, newPage, hold, instance }) {
  const user = seed(instance)

  async function login(email, password = user.password) {
    await page.wait('login page', loginForm)
    await page.fill('#login-email', email)
    await page.fill('#login-password', password)
    await page.click('.login-form__submit')
    await page.wait('authenticated layout', exists('.session-status'))
  }

  async function screenshot(name) {
    if (process.env.QA_CAPTURE_REMINDER !== '1') return
    await captureQA(page, 'fe-05.7', name, { fullPage: false })
  }

  async function key(key, windowsVirtualKeyCode) {
    for (const type of ['keyDown', 'keyUp']) {
      const text = key === 'Enter' && type === 'keyDown' ? '\r' : undefined
      await page.call('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode, text })
    }
  }

  await page.call('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' })
  await page.call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
  await page.go('/dashboard')
  await page.wait('no anonymous notification', loginForm)
  assert.equal(page.count(summary), 0)
  await login(user.emailA)
  await page.wait('dashboard', exists('.dashboard-overview'))
  await page.wait('four words, unread', `${badge(4)} && !(${read})`)
  assert.equal(await page.evaluate(exists(toast)), false)
  await page.evaluate(`document.querySelector('${bell}').focus()`)
  await page.wait('bell focused', `document.activeElement.matches('${bell}')`)
  await key('Enter', 13)
  await page.wait('Enter opens panel', open, 1500)
  await page.wait('read summary, same due count', `${open} && ${read} && ${badge(4)}`)
  assert.deepEqual(await page.evaluate('Array.from(document.querySelectorAll(".review-notice__counts dd"), item => Number(item.textContent))'), [3, 2, 1])
  assert.ok(await page.evaluate('document.querySelector(".review-notice__time").textContent.includes("21:00 · Asia/Ho_Chi_Minh")'))
  await key('Escape', 27)
  await page.wait('Escape returns focus to bell', `!(${open}) && document.activeElement.matches('${bell}')`)
  assert.equal(page.count(reminder, 'POST'), 1)
  console.log('PASS Login, owner timezone, 3 due including 2 learned yesterday plus 1 overdue, read differs from reviewed, Enter/Escape')

  const before = page.count(summary)
  await page.wait('21:00 reached with tab open (start Django QA with --reminder-clock)', exists(toast), 13_000)
  assert.ok(page.count(summary) > before)
  assert.equal(page.count(reminder, 'POST'), 2)
  assert.ok(await page.evaluate(`document.querySelector('${toast}').textContent.includes('4 từ')`))
  assert.equal(await page.evaluate(read), false)
  await screenshot('reminder')
  const initial = await page.evaluate('performance.timeOrigin')
  await page.call('Page.reload')
  await page.wait('reload returns to same account', `performance.timeOrigin > ${initial} && ${badge(4)}`)
  assert.equal(await page.evaluate(exists(toast)), false)
  assert.equal(page.count(reminder, 'POST'), 2)
  console.log('PASS Real summary refresh across scheduled time, single evening alert even after a daytime read and reload')

  const peer = await newPage()
  await peer.go('/dashboard')
  await peer.wait('other tab sees four', badge(4))
  assert.equal(peer.count(reminder, 'POST'), 0)
  assert.equal(await peer.evaluate(exists(toast)), false)
  const returnToTab = await hold(page, summary, 'Response')
  await page.call('Page.bringToFront')
  const refresh = await returnToTab()
  assert.equal(refresh.responseStatusCode, 200)
  await page.call('Fetch.failRequest', { requestId: refresh.requestId, errorReason: 'InternetDisconnected' })
  await page.call('Fetch.disable')
  await page.click(bell)
  await page.wait('offline state on refocus', exists('.review-notice__error button'))
  await page.click('.review-notice__error button')
  await page.wait('recovered after retry', `!${exists('.review-notice__error')} && ${read} && ${badge(4)}`)
  assert.equal(await page.evaluate(exists(toast)), false)
  console.log('PASS Another tab does not announce again, actual refocus refresh, interrupted GET, explicit recovery')

  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.call('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: width < 768 })
    assert.ok(await page.evaluate(`(() => {
      const rect = document.querySelector('${panel}').getBoundingClientRect()
      return document.documentElement.scrollWidth <= innerWidth && rect.left >= 0 && rect.right <= innerWidth &&
        rect.bottom <= innerHeight && document.querySelector('${bell}').offsetHeight >= 44
    })()`), 'dropdown within ' + width)
    if (width === 390 || width === 1440) await screenshot('dropdown-' + width)
  }
  await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: 320, y: 12, button: 'left', clickCount: 1 })
  await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 320, y: 12, button: 'left', clickCount: 1 })
  await page.wait('outside click', `!(${open})`)
  await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await page.click(bell)
  await page.wait('reopen', open)
  assert.ok(await page.evaluate(`getComputedStyle(document.querySelector('${panel}')).animationDuration === '0s'`))
  await page.click('.review-notice__link')
  await page.wait('CTA opens review', `location.pathname === '/vocabulary/review' && !(${open}) && ${exists('.review-start:not(:disabled)')}`)
  console.log('PASS Dropdown at five widths, outside click, reduced motion and review navigation')

  await page.click('.review-start')
  for (let remaining = 3; remaining >= 0; remaining--) {
    await page.wait('next word', exists('.flashcard[aria-expanded="false"]'))
    await page.click('.flashcard')
    await page.wait('rating controls', exists('.review-choices button'))
    await page.click('.review-choices button[data-rating="good"]')
    await page.wait('confirmed count ' + remaining, remaining ? badge(remaining) : `!${exists('.review-notice__badge')} && ${exists('.review-finish')}`)
  }
  await page.click(bell)
  await page.wait('success summary', `document.querySelector('.review-notice__empty')?.textContent.includes('đã ôn 4 từ')`)
  assert.equal(await page.evaluate(exists('.review-notice__link')), false)
  await screenshot('complete')
  await peer.call('Page.bringToFront')
  await peer.wait('peer sees empty queue', `!${exists('.review-notice__badge')} && ${read}`)
  console.log('PASS Counts 4 to 0 after real ratings, completion, synchronized second tab')

  await peer.click('.session-status button')
  await page.wait('logout clears the panel', `${loginForm} && !${exists('.review-notice')}`)
  await peer.wait('peer signed out', loginForm)
  await page.call('Page.bringToFront')
  await login(user.emailB)
  await page.click(bell)
  await page.wait('account B is empty', `document.querySelector('.review-notice__empty')?.textContent.includes('Chưa có từ')`)
  assert.ok(await page.evaluate('document.querySelector(".review-notice__time").textContent.includes("America/Los_Angeles")'))
  assert.equal(await page.evaluate(exists('.review-notice__badge, .review-notice__toast')), false)
  assert.equal(await page.evaluate('localStorage.length + sessionStorage.length'), 0)
  assert.equal(page.exceptions() + peer.exceptions(), 0)
  console.log('PASS Cross-tab logout, separate account and timezone, empty queue, no Web Storage or uncaught exceptions')

  await page.click('.session-status button')
  await page.wait('sign out B', loginForm)
  await peer.go('/')
  await peer.wait('other tab on public landing', 'location.pathname === "/"')
  await page.go('/dashboard')
  await page.wait('fresh dashboard destination', `${loginForm} && history.state?.usr?.returnTo?.pathname === '/dashboard'`)
  const fresh = seed(instance)
  await login(fresh.emailA, fresh.password)
  await page.wait('new account before 21:00', badge(4))
  const claims = page.count(reminder, 'POST')
  await peer.call('Page.bringToFront')
  await page.wait('dashboard hidden', 'document.hidden')
  await delay(6500)
  assert.equal(page.count(reminder, 'POST'), claims)
  await page.call('Page.bringToFront')
  await page.wait('delayed alert on returning to tab', exists(toast))
  assert.equal(page.count(reminder, 'POST'), claims + 1)
  const confirmation = await hold(page, reminder, 'Response')
  await page.click('.review-notice__toast a')
  const acknowledged = await confirmation()
  assert.equal(acknowledged.responseStatusCode, 200)
  assert.equal(JSON.parse(acknowledged.request.postData).action, 'read')
  await page.call('Fetch.continueRequest', { requestId: acknowledged.requestId })
  await page.call('Fetch.disable')
  await page.wait('toast leads to review without consuming a word', `${read} && ${badge(4)} && ${exists('.review-start:not(:disabled)')}`)
  assert.equal(page.count(reminder, 'POST'), claims + 2)
  assert.equal(page.exceptions() + peer.exceptions(), 0)
  console.log('PASS No claim while hidden across 21:00, one on return, alert CTA marks read and keeps all four cards')
}
