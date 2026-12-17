import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const [browserPath, baseUrl = 'http://127.0.0.1:5196', learningInstance, suite] = process.argv.slice(2)
const origin = new URL(baseUrl).origin
assert.ok(browserPath && /^http:\/\/127\.0\.0\.1:\d+$/.test(origin), 'Use a browser executable and isolated loopback QA server')

async function waitFor(description, condition, timeout = 10_000) {
  const deadline = performance.now() + timeout
  while (performance.now() < deadline) {
    const result = await condition()
    if (result) return result
    await delay(60)
  }
  throw new Error(`Timed out: ${description}`)
}

async function connect(url) {
  const socket = new WebSocket(url)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', reject, { once: true })
  })
  const pending = new Map()
  const handlers = new Map()
  let sequence = 0
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    const request = pending.get(message.id)
    if (request) {
      pending.delete(message.id)
      clearTimeout(request.timer)
      if (message.error) request.reject(new Error(`Browser command failed: ${request.method}`))
      else request.resolve(message.result)
    } else {
      handlers.get(message.method)?.(message.params)
    }
  })
  return {
    close: () => socket.close(),
    on: (event, handler) => handlers.set(event, handler),
    call(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++sequence
        const timer = setTimeout(() => {
          pending.delete(id)
          reject(new Error(`Browser command timed out: ${method}`))
        }, 10_000)
        pending.set(id, { method, resolve, reject, timer })
        socket.send(JSON.stringify({ id, method, params }))
      })
    },
  }
}

const directory = await mkdtemp(join(tmpdir(), 'let-fe03-browser-'))
const browser = spawn(browserPath, [
  '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--disable-gpu', '--no-proxy-server', '--remote-debugging-port=0', `--user-data-dir=${directory}`, 'about:blank',
], { stdio: 'ignore', windowsHide: true })
let startupError
browser.once('error', (error) => { startupError = error })
let debuggerUrl
const connections = []
const sessionPath = '/api/v1/auth/session/'
const logoutPath = `${sessionPath}logout/`
const profilePath = '/api/v1/auth/me/'

try {
  const port = await waitFor('browser debugger', async () => {
    if (startupError) throw startupError
    if (browser.exitCode !== null) throw new Error('Browser exited before debugger startup')
    const file = await readFile(join(directory, 'DevToolsActivePort'), 'utf8').catch(() => '')
    return file.split(/\r?\n/)[0]
  })
  debuggerUrl = `http://127.0.0.1:${port}`
  const version = await (await fetch(`${debuggerUrl}/json/version`)).json()
  console.log(`Browser ${version.Browser} | ${version['User-Agent'].match(/Edg\/[\d.]+/)?.[0] ?? 'Chromium'} | production bundle on loopback`)

  async function newPage(useInitialPage = false) {
    const target = useInitialPage
      ? (await (await fetch(`${debuggerUrl}/json/list`)).json()).find(({ type }) => type === 'page')
      : await (await fetch(`${debuggerUrl}/json/new?about:blank`, { method: 'PUT' })).json()
    const page = await connect(target.webSocketDebuggerUrl)
    connections.push(page)
    const requests = []
    let exceptions = 0
    page.on('Network.requestWillBeSent', ({ request }) => {
      const url = new URL(request.url)
      if (url.origin === origin && url.pathname.startsWith('/api/v1/')) {
        requests.push({ path: url.pathname, method: request.method })
      }
    })
    page.on('Runtime.exceptionThrown', () => { exceptions += 1 })
    await page.call('Page.enable')
    await page.call('Network.enable')
    await page.call('Runtime.enable')
    const evaluate = async (expression) => {
      const result = await page.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (result.exceptionDetails) throw new Error('Browser evaluation failed')
      return result.result.value
    }
    return {
      ...page, evaluate, exceptions: () => exceptions,
      count: (path, method = 'GET') => requests.filter((entry) => entry.path === path && entry.method === method).length,
      wait: (description, expression, timeout) => waitFor(description, () => evaluate(expression), timeout),
      go: (path) => page.call('Page.navigate', { url: `${origin}${path}` }),
      click: (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`),
      async fill(selector, value) {
        await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`)
        await page.call('Input.insertText', { text: value })
      },
    }
  }

  // Pause a real request or its real Django response. One-shot, so the confirmation GET can proceed.
  async function hold(page, path, stage) {
    let paused
    page.on('Fetch.requestPaused', (event) => {
      if (!paused) paused = event
      else void page.call('Fetch.continueRequest', { requestId: event.requestId }).catch(() => {})
    })
    await page.call('Fetch.enable', { patterns: [{ urlPattern: `${origin}${path}`, requestStage: stage }] })
    return () => waitFor(`paused ${stage} on ${path}`, () => paused)
  }

  const page = await newPage(true)
  if (learningInstance?.startsWith('fe059-') && suite === '--integration') {
    const { checkIntegration } = await import('./check-integration-browser.mjs')
    await checkIntegration({ page, newPage, hold, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe058-') && suite === '--statistics') {
    const { checkStatistics } = await import('./check-statistics-browser.mjs')
    await checkStatistics({ page, newPage, hold, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe057-') && suite === '--reminder') {
    const { checkReminder } = await import('./check-reminder-browser.mjs')
    await checkReminder({ page, newPage, hold, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe056-') && suite === '--review') {
    const { checkReview } = await import('./check-review-browser.mjs')
    await checkReview({ page, newPage, hold, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe053-') && suite === '--ai-feedback') {
    const { checkWritingFeedback } = await import('./check-ai-feedback-browser.mjs')
    await checkWritingFeedback({ page, newPage, hold, origin })
  } else if (learningInstance?.startsWith('fe052-') && suite === '--quiz') {
    const { checkQuiz } = await import('./check-quiz-browser.mjs')
    await checkQuiz({ page, hold })
  } else if (learningInstance?.startsWith('fe047-') && suite === '--redesign') {
    const { checkRedesign } = await import('./check-redesign-browser.mjs')
    await checkRedesign({ page, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe047-') && suite === '--security') {
    const { checkLearningSecurity } = await import('./check-learning-security.mjs')
    await checkLearningSecurity({ page, origin, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe047-') && suite === '--ui') {
    const { checkLearningUi } = await import('./check-learning-ui.mjs')
    await checkLearningUi({ page, hold, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe047-') && !suite) {
    const { checkLearningSync } = await import('./check-learning-sync.mjs')
    await checkLearningSync({ page, hold, origin, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe046-') && !suite) {
    const { checkDashboardBrowser } = await import('./check-dashboard-browser.mjs')
    await checkDashboardBrowser({ page, hold, origin, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe045-') && (!suite || suite === '--legacy-list')) {
    const { checkStudySessions } = await import('./check-study-sessions-browser.mjs')
    await checkStudySessions({ page, origin, instance: learningInstance, legacyList: suite === '--legacy-list' })
  } else if (learningInstance?.startsWith('fe044-') && !suite) {
    const { checkVocabularyFilters } = await import('./check-vocabulary-filters.mjs')
    await checkVocabularyFilters({ page, hold, origin, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe043-') && suite === '--draft') {
    const { checkGoalDraftSession } = await import('./check-goals-browser.mjs')
    await checkGoalDraftSession({ page, instance: learningInstance })
  } else if (learningInstance?.startsWith('fe043-') && !suite) {
    const { checkGoalsBrowser } = await import('./check-goals-browser.mjs')
    await checkGoalsBrowser({ page, hold, origin, instance: learningInstance })
  } else if (learningInstance && (suite === '--writes' || (learningInstance.startsWith('fe042-') && !suite))) {
    const { checkVocabularyWrites } = await import('./check-vocabulary-writes.mjs')
    await checkVocabularyWrites({ page, hold, origin, instance: learningInstance })
  } else if (learningInstance) {
    const { checkLearningBrowser } = await import('./check-learning-browser.mjs')
    await checkLearningBrowser({ page, newPage, hold, origin, instance: learningInstance })
  } else {
    await checkAuth({ page, newPage, hold })
  }
} finally {
  connections.forEach((connection) => connection.close())
  try {
    if (debuggerUrl) {
      const version = await (await fetch(`${debuggerUrl}/json/version`)).json()
      const control = await connect(version.webSocketDebuggerUrl)
      try { await control.call('Browser.close') } finally { control.close() }
    }
  } catch {
    // Browser startup or close may already have terminated the process.
  } finally {
    if (browser.exitCode === null) browser.kill()
  }
}

async function checkAuth({ page, newPage, hold }) {
  const loginVisible = 'Boolean(document.querySelector("#login-email"))'
  const logoutButton = '.session-status button'
  const profileShows = (email) => `Array.from(document.querySelectorAll(".profile-settings dd")).some(e => e.textContent === ${JSON.stringify(email)})`
  const emailA = `qa-${randomUUID()}@example.com`
  const emailB = `qa-${randomUUID()}@example.com`
  const password = `Qa-${randomBytes(18).toString('hex')}!`

  async function register(email, { checkRequired = false, duplicate = false } = {}) {
    await page.go('/register')
    await page.wait('Register form', 'Boolean(document.querySelector("#register-email"))')
    if (checkRequired) {
      const before = page.count('/api/v1/auth/register/', 'POST')
      await page.click('.register-form__submit')
      await page.wait('focus on required email', 'document.activeElement.id === "register-email"')
      assert.equal(page.count('/api/v1/auth/register/', 'POST'), before)
    }
    await page.fill('#register-email', email)
    await page.fill('#register-password', password)
    await page.fill('#register-password-confirm', password)
    await page.click('.register-form__submit')
    if (duplicate) await page.wait('duplicate remains on Register', 'location.pathname === "/register" && document.querySelector("#register-email").getAttribute("aria-invalid") === "true"')
    else await page.wait('Login with registration notice', 'Boolean(document.querySelector(".auth-registration-notice"))')
  }

  async function login(email, { remember = true, badPassword = false, destination = '/profile' } = {}) {
    await page.wait('Login form', loginVisible)
    await page.fill('#login-email', email)
    await page.fill('#login-password', badPassword ? `${password}wrong` : password)
    if (remember) await page.click('.login-form__remember input')
    await page.click('.login-form__submit')
    if (badPassword) await page.wait('incorrect credentials message', 'Boolean(document.querySelector(".login-form [role=alert]"))')
    else await page.wait('authenticated destination', `location.pathname + location.search + location.hash === ${JSON.stringify(destination)} && Boolean(document.querySelector('.session-status'))`)
  }

  await register(emailA, { checkRequired: true })
  await register(emailA, { duplicate: true })
  await register(emailB)
  console.log('PASS REG-01–03 registration, required field, duplicate and success notice')

  for (const path of ['/dashboard', '/vocabulary', '/study-sessions', '/goals', '/profile', '/daily-goals?qa=1#alias']) {
    await page.go(path)
    await page.wait('protected route and internal return address', `location.pathname === '/login' && history.state?.usr?.returnTo?.pathname === ${JSON.stringify(path.split('?')[0].replace('/daily-goals', '/goals'))}`)
    assert.equal(await page.evaluate('Boolean(document.querySelector(".session-status"))'), false)
  }
  await page.wait('alias query and fragment', 'history.state?.usr?.returnTo?.search === "?qa=1" && history.state?.usr?.returnTo?.hash === "#alias"')
  await page.go('/')
  await page.wait('Home', 'Boolean(document.querySelector("#home-title"))')
  await page.go('/qa-missing-route')
  await page.wait('404', 'Boolean(document.querySelector("#not-found-title"))')
  await page.go('/profile?qa=1#profile')
  await page.wait('Login from Profile', 'history.state?.usr?.returnTo?.hash === "#profile"')
  await login(emailA, { badPassword: true, remember: false })
  await page.go('/profile?qa=1#profile')
  await page.wait('fresh Login form', 'Boolean(document.querySelector("#login-email")) && document.querySelector("#login-email").value === ""')
  await login(emailA, { destination: '/profile?qa=1#profile' })
  await page.wait('Profile A', profileShows(emailA))
  console.log('PASS LOG-01–02, RT-01–03 protected routes, URL restore, wrong password and public pages')

  const cookie = async () => (await page.call('Network.getCookies', { urls: [origin] })).cookies.find(({ name }) => name === 'let_sessionid')
  const remembered = await cookie()
  assert.ok(remembered?.httpOnly && !remembered.session && remembered.sameSite === 'Lax')
  assert.equal(await page.evaluate('localStorage.length + sessionStorage.length'), 0)
  await page.call('Page.addScriptToEvaluateOnNewDocument', { source: `
    Object.defineProperty(AbortSignal, 'any', { value: undefined });
    Object.defineProperty(AbortSignal, 'timeout', { value: undefined });
  ` })
  await page.go('/profile')
  await page.wait('Profile A after reload without both AbortSignal methods', `location.search === '' && ${profileShows(emailA)}`)
  assert.equal(await page.evaluate('typeof AbortSignal.any + "/" + typeof AbortSignal.timeout'), 'undefined/undefined')
  await page.call('Emulation.setDeviceMetricsOverride', { width: 320, height: 800, deviceScaleFactor: 1, mobile: false })
  assert.ok(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
  console.log('PASS COMP-01, SES-01, SEC-01, PRO-01, UI-01 reload, cookie and 320 px Profile without AbortSignal.any/timeout')

  const profileResponse = await hold(page, profilePath, 'Response')
  await page.go('/dashboard')
  await page.wait('Dashboard before profile timeout', 'Boolean(document.querySelector("#dashboard-title"))')
  await page.go('/profile')
  await profileResponse()
  await page.wait('Profile timeout feedback', 'document.querySelector(".profile-settings [role=alert]")?.textContent.includes("quá thời gian")', 12_000)
  await page.call('Fetch.disable')
  await page.click('.profile-settings button')
  await page.wait('Profile recovers', profileShows(emailA))
  console.log('PASS PRO-03 stalled Profile GET displays retry and recovers')

  const peer = await newPage()
  await peer.go('/profile')
  await peer.wait('Profile in second tab', profileShows(emailA))
  const logoutResponse = await hold(page, logoutPath, 'Response')
  let posts = page.count(logoutPath, 'POST')
  let reads = page.count(sessionPath)
  await page.click(logoutButton)
  assert.equal((await logoutResponse()).responseStatusCode, 200)
  await page.wait('Logout waits for confirmation, Profile is hidden', 'document.querySelector("[role=status]")?.textContent.includes("Đang đăng xuất") && !document.querySelector(".profile-settings")')
  await page.wait('Login after a withheld successful Logout response', 'location.pathname === "/login"', 12_000)
  await page.call('Fetch.disable')
  await peer.wait('Logout in second tab', 'location.pathname === "/login"')
  assert.equal(page.count(logoutPath, 'POST'), posts + 1)
  assert.ok(page.count(sessionPath) >= reads + 2)
  console.log('PASS OUT-01–03 withheld Django success is reconciled with GET and reaches both tabs, with one POST')

  await page.go('/profile?qa=2')
  await page.wait('Login with new destination', 'history.state?.usr?.returnTo?.search === "?qa=2"')
  await login(emailB, { destination: '/profile?qa=2' })
  await page.wait('Profile B', profileShows(emailB))
  assert.equal(await page.evaluate(profileShows(emailA)), false)
  const logoutRequest = await hold(page, logoutPath, 'Request')
  posts = page.count(logoutPath, 'POST')
  reads = page.count(sessionPath)
  await page.click(logoutButton)
  await logoutRequest()
  await page.wait('Existing session and retry after POST times out before reaching Django', `(${profileShows(emailB)}) && document.querySelector('.session-status [role=alert]')?.textContent.includes('Phiên vẫn còn hiệu lực')`, 14_000)
  await page.call('Fetch.disable')
  assert.ok(page.count(sessionPath) >= reads + 2)
  assert.equal(page.count(logoutPath, 'POST'), posts + 1)
  page.on('Fetch.requestPaused', ({ requestId }) => {
    void page.call('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }).catch(() => {})
  })
  await page.call('Fetch.enable', { patterns: [{ urlPattern: `${origin}${sessionPath}`, requestStage: 'Request' }] })
  await page.click(logoutButton)
  await page.wait('Logout preflight failure offers a session check', 'document.querySelector(".protected-route-status button")?.textContent === "Kiểm tra phiên"')
  assert.equal(await page.evaluate('Boolean(document.querySelector(".profile-settings"))'), false)
  assert.equal(page.count(logoutPath, 'POST'), posts + 1)
  await page.call('Fetch.disable')
  await page.click('.protected-route-status button')
  await page.wait('Session check recovers Profile B', profileShows(emailB))
  await page.click(logoutButton)
  await page.wait('Login after voluntary retry', 'location.pathname === "/login"')
  assert.equal(page.count(logoutPath, 'POST'), posts + 2)
  console.log('PASS OUT-02–03, PRO-02 withheld request keeps the correct session and allows one voluntary retry')
  console.log('PASS OUT-02 failed Logout preflight hides Profile and offers a working session check')

  await page.go('/profile?qa=3')
  await page.wait('Login for idle test', 'history.state?.usr?.returnTo?.search === "?qa=3"')
  await login(emailA, { destination: '/profile?qa=3', remember: false })
  assert.ok((await cookie())?.session)
  const sessionResponse = await hold(page, sessionPath, 'Response')
  await page.go('/profile?qa=4')
  await sessionResponse()
  await page.wait('Session GET timeout feedback', 'Boolean(document.querySelector(".protected-route-status button"))', 13_000)
  await page.call('Fetch.disable')
  await page.click('.protected-route-status button')
  await page.wait('Session recovered while still valid', profileShows(emailA))
  await page.wait('Idle expiry without reload', 'location.pathname === "/login"', 18_000)
  assert.equal(page.exceptions() + peer.exceptions(), 0)
  console.log('PASS SES-01/02/04 session cookie, GET timeout/retry, idle expiry and no uncaught browser errors')
}
