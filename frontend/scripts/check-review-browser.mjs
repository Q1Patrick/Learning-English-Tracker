import assert from 'node:assert/strict'
import { captureQA } from './capture-qa.mjs'
import { seed } from './check-learning-browser.mjs'

const route = '/vocabulary/review'
const api = '/api/v1/vocabulary/'
const loginForm = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const overview = 'Boolean(document.querySelector(".review-start:not(:disabled)"))'
const front = 'document.querySelector(".flashcard")?.getAttribute("aria-expanded") === "false"'
const back = 'Boolean(document.querySelector(".review-choices"))'
const term = 'document.querySelector(".flashcard__word")?.textContent'
const progress = 'document.querySelector("#review-progress")?.value'
const error = 'Boolean(document.querySelector(".review-failure [role=alert]"))'
const metrics = 'Array.from(document.querySelectorAll(".review-metrics dd"), el => Number(el.textContent))'
const rating = (value) => `.review-choices button[data-rating="${value}"]`

export async function checkReview({ page, newPage, hold, instance }) {
  const user = seed(instance)
  const read = (endpoint) => page.evaluate(`fetch("${api}review/${endpoint}/",{cache:'no-store'}).then(r=>r.json())`)
  const keyOf = ({ request }) => Object.entries(request.headers).find(([name]) => name.toLowerCase() === 'idempotency-key')?.[1]

  async function login(email) {
    await page.wait('protected route returns here', `${loginForm} && history.state?.usr?.returnTo?.pathname === "${route}"`)
    await page.fill('#login-email', email)
    await page.fill('#login-password', user.password)
    await page.click('.login-form__submit')
    await page.wait('Flashcard session', `location.pathname === "${route}" && Boolean(document.querySelector(".review-overview"))`)
  }

  async function key(key, code, windowsVirtualKeyCode) {
    for (const type of ['keyDown', 'keyUp']) {
      await page.call('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode })
    }
  }

  async function widths(description) {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
      assert.ok(await page.evaluate('innerWidth === ' + width + ' && document.documentElement.scrollWidth <= innerWidth'),
        `${description} at ${width}px`)
      assert.ok(await page.evaluate('Array.from(document.querySelectorAll(".review-page button")).every(el => el.offsetHeight >= 44)'))
      if (width === 390 || width === 1440) await capture(`${description}-${width}`)
    }
  }

  async function capture(name) {
    if (process.env.QA_CAPTURE_REVIEW !== '1' || name.startsWith('long')) return
    await captureQA(page, 'fe-05.6', name)
  }

  await page.go(route)
  await login(user.emailA)
  assert.deepEqual(await page.evaluate(metrics), [21, 3, 0])
  assert.equal(await page.evaluate('document.querySelector(".app-sidebar [aria-current=page]").pathname'), route)
  assert.equal(await page.evaluate('document.querySelectorAll(".app-sidebar [aria-current=page]").length'), 1)
  await widths('overview')
  await page.click('.review-page a[href="/vocabulary"]')
  await page.wait('Vocabulary list', 'Boolean(document.querySelector(".vocabulary-entry"))')
  await page.click(`.tracker-banner a[href="${route}"]`)
  await page.wait('Review from Vocabulary', overview)
  console.log('PASS Protected route, sidebar and Vocabulary link, overdue and due counts from Django')

  const initial = await read('due')
  const word = initial.results[0]
  assert.equal(initial.count, 24)
  assert.equal(initial.results.length, 20)
  assert.equal(word.word, 'accomplish')
  const path = `${api}${word.id}/review/`
  await page.click('.review-start')
  await page.wait('first card focused', `${front} && document.activeElement.matches(".flashcard")`)
  assert.equal(await page.evaluate(term), word.word)
  assert.equal(await page.evaluate('document.querySelector(".flashcard__category").textContent'), 'Động từ')
  assert.equal(await page.evaluate(progress), 0)
  assert.equal(await page.evaluate('document.querySelector(".flashcard__back").textContent'), '')
  await key('1', 'Digit1', 49)
  assert.equal(page.count(path, 'POST'), 0)
  await widths('front')
  await key(' ', 'Space', 32)
  await page.wait('Space reveals meaning and ratings', back)
  const answer = await page.evaluate('document.querySelector(".flashcard__back").textContent')
  for (const field of ['meaning', 'translation', 'example_sentence', 'notes']) assert.ok(answer.includes(word[field]))
  await widths('answer')
  await page.click('.flashcard')
  await page.wait('can hide the answer', front)
  await page.call('Emulation.setDeviceMetricsOverride', { width: 390, height: 740, deviceScaleFactor: 1, mobile: true })
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: true })
  await page.evaluate('Promise.all(document.getAnimations().map(a => a.finished))')
  const point = await page.evaluate(`(() => {
    const box = document.querySelector(".flashcard").getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  })()`)
  await page.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
  await page.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.wait('touch reveals ratings within viewport', `${back} && document.querySelector(".review-choices").getBoundingClientRect().bottom <= innerHeight`)
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: false })
  console.log('PASS Active recall, keyboard, touch, optional fields, two-way flip, five viewport widths')

  const first = await hold(page, path, 'Response')
  await page.evaluate(`(() => { const choice = document.querySelector('${rating('good')}'); choice.click(); choice.click() })()`)
  const saved = await first()
  assert.equal(page.count(path, 'POST'), 1)
  assert.equal(saved.responseStatusCode, 201)
  assert.match(keyOf(saved), /^[a-f\d-]{36}$/i)
  assert.equal(await page.evaluate(progress), 0)
  assert.ok(await page.evaluate('document.querySelector(".review-heading button").disabled'))
  await page.call('Fetch.failRequest', { requestId: saved.requestId, errorReason: 'Failed' })
  await page.call('Fetch.disable')
  await page.wait('lost response', error)
  assert.equal(await page.evaluate(progress), 0)
  assert.equal(await page.evaluate(term), word.word)
  assert.equal(await page.evaluate('document.activeElement.textContent'), 'Thử lưu lại')
  const replay = await hold(page, path, 'Response')
  await page.click('.review-failure button')
  const retried = await replay()
  assert.equal(retried.responseStatusCode, 200)
  assert.equal(keyOf(retried), keyOf(saved))
  assert.equal(retried.request.postData, saved.request.postData)
  await page.call('Fetch.continueRequest', { requestId: retried.requestId })
  await page.call('Fetch.disable')
  await page.wait('only saved result advances', `${front} && ${progress} > 0 && ${term} !== "accomplish"`)
  assert.equal((await read('history')).count, 1)
  console.log('PASS Duplicate click and lost 201 leave progress unchanged, same-key retry returns 200 and advances once')

  await widths('long-front')
  await page.click('.flashcard')
  await page.wait('long content', back)
  await widths('long-answer')
  await page.click('.review-heading button')
  await page.wait('pause refreshes summary', overview)
  assert.deepEqual(await page.evaluate(metrics), [21, 2, 1])
  const before = await page.evaluate('performance.timeOrigin')
  await page.go(route)
  await page.wait('reload retains session progress', `performance.timeOrigin > ${before} && ${overview}`)
  assert.deepEqual(await page.evaluate(metrics), [21, 2, 1])
  await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await page.click('.review-start')
  await page.wait('resume gives the next unreviewed card', `${front} && ${term} === ${JSON.stringify(initial.results[1].word)}`)
  assert.ok(await page.evaluate('getComputedStyle(document.querySelector(".flashcard__inner")).transitionDuration === "0s" && getComputedStyle(document.querySelector(".review-turn")).animationDuration === "0s"'))
  await page.click('.flashcard')
  await page.wait('revealed', back)
  console.log('PASS Long text at 320–1440px, pause, reload, resume and reduced motion')

  const peer = await newPage()
  await peer.go(route)
  await peer.wait('peer session', overview)
  await peer.click('.review-start')
  await peer.wait('same word in other tab', `${front} && ${term} === ${JSON.stringify(initial.results[1].word)}`)
  await peer.click('.flashcard')
  await peer.wait('other tab rating', back)
  await peer.click(rating('hard'))
  await peer.wait('saved on other tab', `${front} && ${progress} > 0`)
  await page.click(rating('easy'))
  await page.wait('stale version prompts refresh', error)
  assert.equal(await page.evaluate(progress), 0)
  assert.equal(await page.evaluate('document.activeElement.textContent'), 'Tải lại danh sách')
  await page.click('.review-failure button')
  await page.wait('conflict recovery', `${front} && ${term} === ${JSON.stringify(initial.results[2].word)}`)
  assert.equal((await read('history')).count, 2)
  console.log('PASS Concurrent tabs retain a single rating and recover from a stale version')

  const values = ['again', 'hard', 'good', 'easy']
  const seen = new Set()
  const reads = page.count(api + 'review/due/')
  for (let i = 0; i < 22; i++) {
    await page.wait('focus on next word ' + i, `${front} && document.activeElement.matches(".flashcard")`)
    const current = await page.evaluate(term)
    assert.ok(!seen.has(current))
    seen.add(current)
    await key(' ', 'Space', 32)
    await page.wait('answer ' + i, back)
    const digit = i % 4 + 1
    const pendingCheck = i === 21 ? await hold(page, api + 'review/due/*', 'Request') : null
    if (i < 4) await key(String(digit), 'Digit' + digit, 48 + digit)
    else await page.click(rating(values[i % 4]))
    if (pendingCheck) {
      const pending = await pendingCheck()
      await page.call('Fetch.failRequest', { requestId: pending.requestId, errorReason: 'InternetDisconnected' })
      await page.call('Fetch.disable')
      await page.wait('failed final check offers a read retry', 'Boolean(document.querySelector(".review-session .learning-state button"))')
      assert.equal(await page.evaluate('Boolean(document.querySelector(".review-finish, .flashcard"))'), false)
      await page.click('.review-session .learning-state button')
    }
    await page.wait('saved card ' + i, i < 21
      ? `${front} && ${term} !== ${JSON.stringify(current)}`
      : 'Boolean(document.querySelector(".review-finish"))')
  }
  assert.equal(page.count(api + 'review/due/') - reads, 3)
  assert.equal(await page.evaluate(progress), 100)
  assert.deepEqual(await page.evaluate('Array.from(document.querySelectorAll(".review-finish dd"), el => Number(el.textContent))'), [6, 6, 5, 5])
  assert.equal(await page.evaluate('document.activeElement.tagName'), 'H2')
  assert.equal((await read('history')).count, 24)
  assert.equal((await read('due')).count, 0)
  await widths('complete')
  await page.click('.review-finish button')
  await page.wait('no more cards', 'document.querySelector(".review-overview h2")?.textContent.includes("Chưa có từ")')
  assert.deepEqual(await page.evaluate(metrics), [0, 0, 24])
  console.log('PASS Keyboard 1–4, all ratings, no skipped words across batches, confirmed completion and empty queue')

  await page.click('.session-status button')
  await page.wait('logout', loginForm)
  await peer.wait('logout clears the peer card', `${loginForm} && !document.querySelector(".flashcard")`)
  await page.go(route)
  await login(user.emailB)
  assert.deepEqual(await page.evaluate(metrics), [0, 0, 0])
  assert.equal((await read('history')).count, 0)
  assert.equal(await page.evaluate('Boolean(document.querySelector(".review-start"))'), false)
  assert.equal(await page.evaluate('localStorage.length + sessionStorage.length'), 0)
  assert.equal(page.exceptions() + peer.exceptions(), 0)
  console.log('PASS Logout in both tabs, empty second account, no browser storage or uncaught exceptions')
}
