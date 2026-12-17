import assert from 'node:assert/strict'
import { seed } from './check-learning-browser.mjs'

const session = '/api/v1/auth/session/'
const dashboard = '/api/v1/statistic/dashboard/'
const loginForm = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const dashboardReady = 'location.pathname === "/dashboard" && Boolean(document.querySelector(".dashboard-overview"))'

export async function checkLearningSecurity({ page, origin, instance }) {
  const fixture = seed(instance)
  const resources = [
    { url: '/api/v1/vocabulary/', change: { meaning: 'QA ownership check' }, invalid: { word: '', meaning: '' }, field: 'word' },
    { url: '/api/v1/goals/', change: { target_minutes: 50 }, invalid: { target_date: fixture.dateA, target_minutes: 4 }, field: 'target_minutes' },
    { url: '/api/v1/study-sessions/', change: { duration_minutes: 50 }, invalid: { activity_type: 'writing', duration_minutes: 0 }, field: 'duration_minutes' },
  ]
  const messages = []
  const sensitive = [fixture.password, fixture.emailA, fixture.emailB]
  page.on('Runtime.consoleAPICalled', ({ args }) => messages.push(JSON.stringify(args)))
  page.on('Log.entryAdded', ({ entry }) => messages.push(entry.text))
  await page.call('Log.enable')

  function browser(run, ...inputs) {
    async function invoke(callback, ...payloads) {
      async function request(url, method = 'GET', body, token) {
        const headers = { Accept: 'application/json' }
        if (body !== undefined) headers['Content-Type'] = 'application/json'
        if (token) headers['X-CSRFToken'] = token
        const response = await fetch(url, { method, headers, body: JSON.stringify(body), cache: 'no-store', credentials: 'same-origin' })
        const json = await response.json().catch(() => null)
        return { status: response.status, json, cache: response.headers.get('cache-control') ?? '', vary: response.headers.get('vary') ?? '' }
      }
      return callback(request, ...payloads)
    }

    return page.evaluate(`(${invoke})(${run}, ...${JSON.stringify(inputs)})`)
  }

  async function login(email) {
    await page.wait('Login form', loginForm)
    await page.fill('#login-email', email)
    await page.fill('#login-password', fixture.password)
    await page.click('.login-form__submit')
    await page.wait('Dashboard for QA account', dashboardReady)

    const { cookies } = await page.call('Network.getCookies', { urls: [origin] })
    const sessionCookie = cookies.find((cookie) => cookie.name === 'let_sessionid')
    const csrfCookie = cookies.find((cookie) => cookie.name === 'csrftoken')
    assert.ok(sessionCookie?.value && sessionCookie.httpOnly && sessionCookie.sameSite === 'Lax', 'HttpOnly/Lax session cookie')
    assert.ok(csrfCookie?.value && csrfCookie.httpOnly && csrfCookie.sameSite === 'Lax', 'HttpOnly/Lax CSRF cookie')
    sensitive.push(sessionCookie.value, csrfCookie.value)
    const state = await browser((request, url) => request(url), session)
    assert.ok(state.status === 200 && state.json?.data?.user?.email === email, 'Session endpoint identifies this account')
    assert.ok(state.cache.includes('no-store') && !Object.hasOwn(state.json.data, 'access') && !Object.hasOwn(state.json.data, 'refresh'), 'Session is not cached and has no bearer tokens')
    assert.ok(typeof state.json.data.csrf_token === 'string' && state.json.data.csrf_token.length > 0, 'Session supplies a CSRF token')
    sensitive.push(state.json.data.csrf_token)
    assert.ok(await page.evaluate(`document.cookie.split(';').every(cookie => !['let_sessionid', 'csrftoken'].includes(cookie.trim().split('=')[0]))`),
      'Session cookies are not readable by JavaScript')
  }

  async function logout() {
    await page.click('.session-status button')
    await page.wait('Logout removes authenticated UI', `(${loginForm}) && !document.querySelector('.dashboard-overview')`)
  }

  await page.go('/dashboard')
  await page.wait('Anonymous Dashboard redirects', loginForm)
  const anonymous = await browser(async (request, paths) => Promise.all(paths.map(async (url) => (await request(url)).status)),
    [...resources.map(({ url }) => url), dashboard])
  assert.deepEqual(anonymous, [401, 401, 401, 401])
  console.log('PASS Anonymous requests to all four learning endpoints return 401')

  await login(fixture.emailA)
  const a = await browser(async (request, items, statsUrl) => ({
    lists: await Promise.all(items.map(async ({ url, change }) => {
      const { status, json, cache, vary } = await request(url)
      const key = Object.keys(change)[0]
      const row = json?.results?.[0]
      return { status, id: row?.id, key, value: row?.[key], cache, vary }
    })),
    stats: await request(statsUrl),
  }), resources, dashboard)
  assert.ok(a.lists.every(({ status, id }) => status === 200 && typeof id === 'string'), 'Account A can read its own records')
  assert.equal(a.stats.status, 200)
  assert.ok([...a.lists, a.stats].every(({ cache }) => cache.includes('private') && cache.includes('no-store')))
  assert.equal(a.stats.json?.data?.studied_minutes, 25)
  assert.equal(a.stats.json?.data?.target_minutes, 40)

  const writeChecks = await browser(async (request, items, stateUrl) => {
    const { json } = await request(stateUrl)
    const csrf = json.data.csrf_token
    return Promise.all(items.map(async ({ url, invalid, change, field, id }) => {
      const detail = `${url}${id}/`
      const missing = await request(detail, 'PATCH', change)
      const mismatched = await request(detail, 'PATCH', change, csrf.split('').reverse().join(''))
      const rejected = await request(url, 'POST', invalid, csrf)
      return [missing.status, missing.json?.error?.code, mismatched.status, mismatched.json?.error?.code,
        rejected.status, Array.isArray(rejected.json?.error?.details?.[field])]
    }))
  }, resources.map((resource, index) => ({ ...resource, id: a.lists[index].id })), session)
  for (const check of writeChecks) assert.deepEqual(check, [403, 'csrf_failed', 403, 'csrf_failed', 400, true])
  console.log('PASS All three learning write APIs reject missing or wrong CSRF with 403 and return field validation with valid CSRF')

  await logout()
  const afterLogout = await browser(async (request, url) => (await request(url)).status, dashboard)
  assert.equal(afterLogout, 401)
  await login(fixture.emailB)
  const ownership = await browser(async (request, items, stateUrl, statsUrl) => {
    const { json } = await request(stateUrl)
    const csrf = json.data.csrf_token
    const results = await Promise.all(items.map(async ({ url, id, change }) => {
      const { status, json: list } = await request(url)
      const detail = `${url}${id}/`
      return [status, list?.count, (await request(detail)).status, (await request(detail, 'PATCH', change, csrf)).status,
        (await request(detail, 'DELETE', undefined, csrf)).status]
    }))
    const stats = (await request(statsUrl)).json?.data
    return { results, studied: stats?.studied_minutes, target: stats?.target_minutes, sessions: stats?.sessions_count }
  }, resources.map((resource, index) => ({ ...resource, id: a.lists[index].id })), session, dashboard)
  for (const result of ownership.results) assert.deepEqual(result, [200, 0, 404, 404, 404])
  assert.deepEqual([ownership.studied, ownership.target, ownership.sessions], [0, 30, 0])
  await logout()
  await login(fixture.emailA)
  const original = await browser(async (request, rows) => Promise.all(rows.map(async ({ path, key }) => {
    const { status, json } = await request(path)
    return [status, json?.[key]]
  })), a.lists.map(({ id, key }, index) => ({ path: `${resources[index].url}${id}/`, key })))
  assert.deepEqual(original, a.lists.map(({ value }) => [200, value]))
  console.log('PASS B lists are empty, Dashboard is independent, nine cross-account operations return 404 and A records stay intact')

  const storage = await page.evaluate('JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])')
  const bearerPattern = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/
  assert.ok(sensitive.every((value) => !storage.includes(value) && messages.every((message) => !message.includes(value))),
    'Console and browser storage contain no known QA credentials or account emails')
  assert.ok(!bearerPattern.test(storage) && messages.every((message) => !bearerPattern.test(message)), 'No JWT detected')
  assert.equal(page.exceptions(), 0)
  console.log('PASS HttpOnly/Lax web session, Logout 401, no uncaught errors or credential exposure detected in Console or storage')

  console.log(`OBSERVED Explicit Cache-Control on private learning responses: ${[...a.lists, a.stats].filter(({ cache }) => cache).length}/4. Vary Cookie: ${[...a.lists, a.stats].filter(({ vary }) => /\bcookie\b/i.test(vary)).length}/4`)
}
