import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../..', import.meta.url))
const vocabularyPath = '/api/v1/vocabulary/'
const dashboardPath = '/api/v1/statistic/dashboard/'
const firstPage = 'document.querySelectorAll(".vocabulary-entry").length === 20'
const secondPage = 'document.querySelectorAll(".vocabulary-entry").length === 1 && document.querySelector(".vocabulary-entry h2")?.textContent === "sample-01"'

export function seed(instance, { baseline = false } = {}) {
  const python = process.env.QA_PYTHON ?? (process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
  try {
    const args = ['frontend/scripts/seed-learning-qa.py', '--instance', instance]
    if (baseline) args.push('--baseline')
    return JSON.parse(execFileSync(python, args, {
      cwd: root, encoding: 'utf8', windowsHide: true,
    }))
  } catch {
    throw new Error('Could not seed the requested FE-04 QA instance. Start the QA backend with --init first.')
  }
}

export async function checkLearningBrowser({ page, newPage, hold, origin, instance }) {
  const fixture = seed(instance, { baseline: true })
  const confirm = (condition, message) => assert.equal(condition, true, message)
  const linkTo = (path) => `#app-sidebar a[href="${path}"]`
  const loginForm = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'

  async function login(email) {
    await page.wait('Login form', loginForm)
    await page.fill('#login-email', email)
    await page.fill('#login-password', fixture.password)
    await page.click('.login-form__remember input')
    await page.click('.login-form__submit')
    await page.wait('authenticated route', 'Boolean(document.querySelector(".session-status"))')
  }

  async function open(path, description, ready) {
    await page.go(path)
    await page.wait(description, `location.pathname + location.search + location.hash === ${JSON.stringify(path)} && (${ready})`)
  }

  async function assertNoOverflow() {
    await page.call('Emulation.setDeviceMetricsOverride', { width: 320, height: 800, deviceScaleFactor: 1, mobile: false })
    confirm(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Page fits 320 px')
  }

  async function key(key, code, windowsVirtualKeyCode) {
    const params = { key, code, windowsVirtualKeyCode }
    await page.call('Input.dispatchKeyEvent', { type: 'keyDown', ...params })
    await page.call('Input.dispatchKeyEvent', { type: 'keyUp', ...params })
  }

  await page.go('/dashboard?qa=initial')
  await page.wait('protected Dashboard', `(${loginForm}) && history.state?.usr?.returnTo?.search === '?qa=initial'`)
  await login(fixture.emailA)
  await page.wait('Dashboard uses actual API', 'document.querySelector("#dashboard-progress")?.value === 62.5')
  assert.deepEqual(await page.evaluate('Array.from(document.querySelectorAll(".dashboard-metrics dd"), el => el.textContent)'), [
    '25 phút', '40 phút', '15 phút', '1',
  ])
  assert.equal(await page.evaluate('document.querySelector(".dashboard-week p").textContent'), `${fixture.weekMinutes} phút`)
  assert.equal(await page.evaluate('document.querySelector(".dashboard-today time").dateTime'), fixture.dateA)
  confirm(await page.evaluate('document.querySelector(".dashboard-today__date").textContent.includes("Asia/Ho_Chi_Minh")'), 'Profile timezone')
  confirm(await page.evaluate('Boolean(document.querySelector("label[for=dashboard-progress]"))'), 'Progress has a label')
  await assertNoOverflow()
  console.log('PASS Dashboard shows Django date, timezone, daily goal, 25/40, 62.5%, session count and weekly total at 320 px')

  await open('/vocabulary', 'first Vocabulary page', firstPage)
  const titles = 'Array.from(document.querySelectorAll(".vocabulary-entry h2"), el => el.textContent)'
  const names = await page.evaluate(titles)
  assert.equal(new Set(names).size, 20)
  assert.equal(names.includes('sample-01'), false)
  confirm(await page.evaluate('document.querySelector(".vocabulary-entry").textContent.includes("Nghĩa thử") && document.querySelector(".vocabulary-entry").textContent.includes("This is an example.")'), 'Optional entry fields are shown')
  await assertNoOverflow()
  await page.evaluate('Array.from(document.querySelectorAll(".vocabulary-entry button")).at(-1).focus()')
  await key('Tab', 'Tab', 9)
  confirm(await page.evaluate('document.activeElement.textContent === "Trang sau"'), 'Tab reaches next page')
  await key('Enter', 'Enter', 13)
  await page.wait('second Vocabulary page', `location.search === '?page=2' && (${secondPage})`)
  assert.equal(await page.evaluate('document.activeElement.id'), 'vocabulary-title')
  await page.evaluate('history.back()')
  await page.wait('Back restores first Vocabulary page', `location.search === '' && (${firstPage})`)
  await page.evaluate('history.forward()')
  await page.wait('Forward restores second Vocabulary page', `location.search === '?page=2' && (${secondPage})`)
  await page.call('Page.reload')
  await page.wait('reload preserves second Vocabulary page', `location.search === '?page=2' && (${secondPage})`)
  await page.go('/vocabulary?page=bad&keep=yes#vocabulary-title')
  await page.wait('invalid page is normalized and keeps other URL parts', `location.search === '?keep=yes' && location.hash === '#vocabulary-title' && (${firstPage})`)
  await open('/vocabulary?page=3', 'out of range real page', 'document.querySelector(".learning-state a")?.textContent === "Về trang 1"')
  await page.click('.learning-state a')
  await page.wait('recover to first page', firstPage)
  console.log('PASS Vocabulary uses 20 + 1 distinct entries, keyboard, history, reload and recovery from invalid or missing pages')

  await page.call('Emulation.clearDeviceMetricsOverride')
  const delayedDashboard = await hold(page, dashboardPath, 'Response')
  await page.click(linkTo('/dashboard'))
  assert.equal((await delayedDashboard()).responseStatusCode, 200)
  await page.wait('Dashboard GET times out', 'document.querySelector(".learning-state [role=alert]")?.textContent.includes("Quá thời gian")', 12_000)
  assert.equal(await page.evaluate('Boolean(document.querySelector(".dashboard-overview"))'), false)
  await page.call('Fetch.disable')
  await page.click('.learning-state button')
  await page.wait('Dashboard retry recovers', 'document.querySelector("#dashboard-progress")?.value === 62.5')

  page.on('Fetch.requestPaused', ({ requestId }) => {
    void page.call('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }).catch(() => {})
  })
  await page.call('Fetch.enable', { patterns: [{ urlPattern: `${origin}${vocabularyPath}*`, requestStage: 'Request' }] })
  await page.click(linkTo('/vocabulary'))
  await page.wait('Vocabulary network error', 'document.querySelector(".learning-state [role=alert]")?.textContent.includes("Không thể kết nối")')
  assert.equal(await page.evaluate('Boolean(document.querySelector(".vocabulary-list"))'), false)
  await page.call('Fetch.disable')
  await page.click('.learning-state button')
  await page.wait('Vocabulary retry recovers', firstPage)
  console.log('PASS Held Dashboard response and failed Vocabulary request both show recoverable errors')

  const peer = await newPage()
  const heldOldAccount = await hold(peer, dashboardPath, 'Response')
  await peer.go('/dashboard')
  assert.equal((await heldOldAccount()).responseStatusCode, 200)
  await page.click('.session-status button')
  await page.wait('Logout removes Vocabulary', `(${loginForm}) && !document.querySelector('.vocabulary-list')`)
  await peer.wait('Logout removes pending Dashboard', 'location.pathname === "/login" && !document.querySelector(".dashboard-overview")')
  await page.go('/dashboard?qa=account-b')
  await page.wait('protected Dashboard for B', `(${loginForm}) && history.state?.usr?.returnTo?.search === '?qa=account-b'`)
  await login(fixture.emailB)
  await peer.call('Fetch.disable')
  await page.wait('Dashboard B has zero progress', 'document.querySelector("#dashboard-progress")?.value === 0')
  assert.deepEqual(await page.evaluate('Array.from(document.querySelectorAll(".dashboard-metrics dd"), el => el.textContent)'), [
    '0 phút', '30 phút', '30 phút', '0',
  ])
  assert.equal(await page.evaluate('document.querySelector(".dashboard-week p").textContent'), '0 phút')
  assert.equal(await page.evaluate('document.querySelector(".dashboard-today time").dateTime'), fixture.dateB)
  await peer.go('/dashboard?qa=peer-b')
  await peer.wait('Second tab also fetches only B data', 'location.search === "?qa=peer-b" && document.querySelector("#dashboard-progress")?.value === 0')
  await page.click(linkTo('/vocabulary'))
  await page.wait('Vocabulary B has no entries', 'document.querySelector(".learning-page .learning-panel[role=status]")?.textContent.includes("Bạn chưa có từ vựng nào")')
  assert.equal(await page.evaluate('document.body.textContent.includes("sample-21")'), false)
  console.log('PASS Logout hides data across tabs and account B has its own empty vocabulary, zero totals and default goal')

  // Uỷ quyền browser có thể mất giữa hai lần chuyển trang. Django trả 401 thật cho GET kế tiếp.
  await page.call('Network.deleteCookies', { name: 'let_sessionid', url: origin })
  await page.click(linkTo('/dashboard'))
  await page.wait('401 rechecks session and returns to Login', `(${loginForm}) && history.state?.usr?.returnTo?.pathname === '/dashboard'`)
  assert.equal(page.exceptions() + peer.exceptions(), 0)
  console.log('PASS Loss of the session cookie triggers Django 401 and returns to Login without exposing Dashboard data')
}
