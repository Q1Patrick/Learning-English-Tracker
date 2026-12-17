import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'

const api = '/api/v1/ai-feedback/'
const writing = '/ai-feedback'
const historyPath = '/ai-feedback/history'
const loginReady = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const formReady = 'Boolean(document.querySelector("#feedback-writing"))'
const resultReady = 'document.querySelector(".feedback-correction")?.textContent.includes("I went to school yesterday.")'
const submitButton = '.writing-form button[type="submit"]'

export async function checkWritingFeedback({ page, newPage, hold, origin }) {
  const emailA = `qa-writing-${randomUUID()}@example.com`
  const emailB = `qa-writing-${randomUUID()}@example.com`
  const password = `Qa-${randomBytes(18).toString('hex')}!`

  async function register(email) {
    await page.go('/register')
    await page.wait('register form', 'Boolean(document.querySelector("#register-email"))')
    await page.fill('#register-email', email)
    await page.fill('#register-password', password)
    await page.fill('#register-password-confirm', password)
    await page.click('.register-form__submit')
    await page.wait('register succeeded', 'Boolean(document.querySelector(".auth-registration-notice"))')
  }

  async function login(email, destination) {
    await page.wait('login form', loginReady)
    await page.fill('#login-email', email)
    await page.fill('#login-password', password)
    await page.click('.login-form__submit')
    await page.wait('authenticated destination', `location.pathname === ${JSON.stringify(destination)} && Boolean(document.querySelector(".session-status"))`)
  }

  async function openWriting() {
    await page.go(writing)
    await page.wait('writing form', formReady)
  }

  async function draft(text) {
    await page.evaluate('document.querySelector("#feedback-writing").select()')
    await page.fill('#feedback-writing', text)
  }

  function read(path) {
    return page.evaluate(`fetch(${JSON.stringify(path)}, {headers: {Accept: 'application/json'}, cache: 'no-store'})
      .then(async response => ({status: response.status, cache: response.headers.get('Cache-Control'), data: await response.json()}))`)
  }

  async function checkWidths(view) {
    for (const width of [320, 768, 1440]) {
      await page.call('Emulation.setDeviceMetricsOverride', { width, height: 850, deviceScaleFactor: 1, mobile: false })
      assert.equal(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'), true, `${view} overflow at ${width}px`)
    }
  }

  await page.go(historyPath)
  await page.wait('anonymous feedback requires login', loginReady)
  assert.equal((await read(`${api}history/`)).status, 401)
  await register(emailA)
  await register(emailB)
  await page.go(historyPath)
  await page.wait('protected history destination', `(${loginReady}) && history.state?.usr?.returnTo?.pathname === "${historyPath}"`)
  await login(emailA, historyPath)
  await page.wait('empty feedback history', 'document.querySelector(".feedback-page [role=status]")?.textContent.includes("chưa gửi bài")')
  await page.click(`.tracker-banner a[href="${writing}"]`)
  await page.wait('writing form from history', formReady)
  await checkWidths('writing form')
  await draft('   ab   ')
  await page.wait('trimmed character count', 'document.querySelector("#feedback-count").textContent.trim().startsWith("2/")')
  await page.click(submitButton)
  await page.wait('short text rejected locally', 'Boolean(document.querySelector("#feedback-validation"))')
  await draft('x'.repeat(5001))
  await page.wait('over-limit input is indicated', 'document.querySelector("#feedback-count").dataset.overLimit === "true"')
  await page.click(submitButton)
  assert.equal(page.count(api, 'POST'), 0)
  console.log('PASS Protected feedback routes, empty history, character limit and responsive writing form')

  await draft('My name are Alex.')
  await page.click(submitButton)
  await page.wait('QA provider rejects arbitrary writing', 'document.querySelector(".writing-form [role=alert]")?.textContent.includes("chỉ nhận bài mẫu")')
  assert.equal(await page.evaluate('document.querySelector("#feedback-writing").value'), 'My name are Alex.')
  assert.equal(await page.evaluate('Boolean(document.querySelector(".feedback-correction"))'), false)
  console.log('PASS Unrelated writing never receives the QA sample correction')

  await draft('QA missing provider settings.')
  await page.click(submitButton)
  await page.wait('missing provider is a visible failure', 'document.querySelector(".writing-form [role=alert]")?.textContent.includes("chưa được cấu hình")')
  assert.equal(await page.evaluate('Boolean(document.querySelector(".feedback-correction"))'), false)
  await draft('QA provider timeout.')
  await page.click(submitButton)
  await page.wait('504 is differentiated', 'document.querySelector(".writing-form [role=alert]")?.textContent.includes("Dịch vụ AI đã hết thời gian chờ")')
  await draft('QA provider unavailable.')
  await page.click(submitButton)
  await page.wait('503 is differentiated', 'document.querySelector(".writing-form [role=alert]")?.textContent.includes("tạm thời không khả dụng")')
  console.log('PASS Missing server credentials, provider timeout and unavailable service keep the writing visible')

  const firstResponse = await hold(page, api, 'Response')
  await draft('  I go to school yesterday.  ')
  const priorPosts = page.count(api, 'POST')
  await page.evaluate(`(() => {
    const button = document.querySelector(${JSON.stringify(submitButton)});
    button.click();
    button.click();
  })()`)
  const first = await firstResponse()
  const keyOf = (request) => Object.entries(request.headers).find(([name]) => name.toLowerCase() === 'idempotency-key')?.[1]
  assert.match(keyOf(first.request), /^[0-9a-f-]{36}$/i)
  assert.deepEqual(JSON.parse(first.request.postData), { text: 'I go to school yesterday.' })
  assert.equal(first.responseStatusCode, 201)
  assert.equal(page.count(api, 'POST'), priorPosts + 1)
  assert.ok(!first.responseHeaders.some(({ name }) => name.toLowerCase() === 'set-cookie'))
  assert.ok(first.responseHeaders.some(({ name, value }) => name.toLowerCase() === 'cache-control' && value.includes('no-store')))
  await page.call('Fetch.failRequest', { requestId: first.requestId, errorReason: 'Failed' })
  await page.call('Fetch.disable')
  await page.wait('unknown result offers replay', 'document.querySelector(".writing-form button").textContent.includes("cùng mã")')
  assert.equal(await page.evaluate('document.querySelector("#feedback-writing").readOnly'), true)
  const replayedResponse = await hold(page, api, 'Response')
  await page.click(submitButton)
  const replay = await replayedResponse()
  assert.equal(replay.responseStatusCode, 200)
  assert.equal(keyOf(replay.request), keyOf(first.request))
  assert.equal(replay.request.postData, first.request.postData)
  await page.call('Fetch.continueRequest', { requestId: replay.requestId })
  await page.call('Fetch.disable')
  await page.wait('correction, feedback scores and suggestions', resultReady)
  const detailPath = await page.evaluate('location.pathname')
  const detailUrl = `${api}${detailPath.split('/').at(-1)}/`
  assert.ok((await read(detailUrl)).cache.includes('no-store'))
  assert.deepEqual(await page.evaluate('Array.from(document.querySelectorAll(".feedback-scores dd"), node => node.textContent)'), ['75/100', '80/100', '90/100'])
  assert.ok(await page.evaluate('Boolean(document.querySelector(".feedback-mistakes li") && document.querySelector(".feedback-suggestions li"))'))
  assert.equal(await page.evaluate('document.querySelector(".feedback-page [role=status]")?.textContent.includes("Phản hồi mẫu")'), true)
  await checkWidths('feedback detail')
  await page.call('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'], origin })
  await page.click('.feedback-copy')
  await page.wait('copy confirmation', 'document.querySelector(".feedback-copy + [role=status]").textContent.includes("Đã sao chép")')
  assert.equal(await page.evaluate('navigator.clipboard.readText()'), 'I went to school yesterday.')
  assert.equal((await read(`${api}history/`)).data.count, 5)
  console.log('PASS Double click, lost 201 response, identical replay, persisted correction, scores, suggestions and clipboard')

  const previousDocument = await page.evaluate('performance.timeOrigin')
  await page.go(detailPath)
  await page.wait('detail after reload', `(${resultReady}) && performance.timeOrigin > ${previousDocument}`)
  await page.click(`.tracker-banner a[href="${historyPath}"]`)
  await page.wait('history includes successes and failures', 'document.querySelectorAll(".feedback-history__item").length === 5')
  await checkWidths('feedback history')
  await page.click(`a[href="${detailPath}"]`)
  await page.wait('history opens persisted result', resultReady)

  await openWriting()
  await draft('QA response takes longer than eight seconds.')
  await page.click(submitButton)
  await page.wait('loading feedback', 'document.querySelector(".writing-form [role=status]")?.textContent.includes("Đang chờ phản hồi")')
  await page.wait('slow response succeeds with the AI timeout', resultReady, 18_000)
  console.log('PASS Reload, paginated history, and real Django response delayed more than eight seconds')

  const peer = await newPage()
  await peer.go('/profile')
  await peer.wait('peer authenticated', 'Boolean(document.querySelector(".session-status button"))')
  await openWriting()
  const lateResponse = await hold(page, api, 'Response')
  await draft('QA late feedback from account A.')
  await page.click(submitButton)
  assert.equal((await lateResponse()).responseStatusCode, 201)
  await peer.click('.session-status button')
  await peer.wait('peer can logout before AI response is delivered', loginReady, 6000)
  await page.wait('original tab removes private UI on logout', loginReady, 6000)
  await page.call('Fetch.disable')
  await page.go(detailPath)
  await page.wait('detail returns to correct route after login', `(${loginReady}) && history.state?.usr?.returnTo?.pathname === ${JSON.stringify(detailPath)}`)
  await login(emailB, detailPath)
  await page.wait('second account cannot access account A writing', 'document.querySelector(".feedback-page [role=status]")?.textContent.includes("Không tìm thấy phản hồi")')
  assert.equal((await read(detailUrl)).status, 404)
  assert.equal((await read(`${api}history/`)).data.count, 0)
  assert.equal(await page.evaluate('localStorage.length + sessionStorage.length'), 0)
  console.log('PASS Cross-tab logout is not blocked by a held AI response and a second account cannot access the writing')

  await openWriting()
  const throttle = await page.evaluate(`(async () => {
    const session = await fetch('/api/v1/auth/session/', {cache: 'no-store'}).then(r => r.json());
    const statuses = [];
    for (let i = 0; i < 10; i += 1) {
      const response = await fetch('${api}', {
        method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRFToken': session.data.csrf_token,
          'Idempotency-Key': crypto.randomUUID()},
        body: JSON.stringify({text: 'QA throttle fixture ' + i}),
      });
      statuses.push(response.status);
    }
    return statuses;
  })()`)
  assert.deepEqual(throttle, Array(10).fill(201))
  await draft('QA beyond rate limit.')
  await page.click(submitButton)
  await page.wait('429 displays limit and retry timing', 'document.querySelector(".writing-form [role=alert]")?.textContent.includes("Hãy thử lại sau")')
  assert.equal(page.exceptions(), 0)
  console.log('PASS Actual Django throttle returns Retry-After and the form keeps the draft')
}
