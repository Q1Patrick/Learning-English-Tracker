import assert from 'node:assert/strict'
import { seed } from './check-learning-browser.mjs'

const dashboardPath = '/api/v1/statistic/dashboard/'
const ready = 'location.pathname === "/dashboard" && Boolean(document.querySelector(".dashboard-overview"))'
const loginForm = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const link = (path) => `#app-sidebar a[href="${path}"]`
const minutes = (value) => `${value} phút`
const breakdown = (activity_type, minutes, sessions) => ({ activity_type, minutes, sessions })
const labels = { reading: 'Đọc', writing: 'Viết' }
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
const calendar = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' })

export async function checkDashboardBrowser({ page, hold, origin, instance }) {
  const fixture = seed(instance)
  const note = 'Buổi học kiểm chứng Dashboard FE-04.6'
  const base = { date: fixture.dateA, timezone: 'Asia/Ho_Chi_Minh', target_minutes: 40, target_source: 'daily_goal' }
  const initial = {
    ...base, studied_minutes: 25, remaining_minutes: 15, progress_percent: 62.5, sessions_count: 1,
    week_minutes: fixture.weekMinutes, activity_breakdown: [breakdown('reading', 25, 1)],
  }

  async function login(email) {
    await page.wait('Login form', loginForm)
    await page.fill('#login-email', email)
    await page.fill('#login-password', fixture.password)
    await page.click('.login-form__submit')
  }

  async function compareDashboard(expected) {
    await page.wait('Dashboard is ready', ready)
    const response = await page.evaluate(`(async () => {
      const result = await fetch(${JSON.stringify(dashboardPath)}, { cache: 'no-store' })
      return { status: result.status, body: await result.json() }
    })()`)
    assert.equal(response.status, 200)
    assert.equal(response.body.success, true)
    const data = response.body.data
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(data[key], value, key)

    const displayed = await page.evaluate(`(() => {
      const progress = document.querySelector('#dashboard-progress')
      const date = document.querySelector('.dashboard-today time')
      return {
        metrics: Array.from(document.querySelectorAll('.dashboard-metrics dd'), cell => cell.textContent),
        progress: [progress.value, progress.max, progress.getAttribute('aria-valuetext'), document.querySelector('.dashboard-progress strong').textContent],
        week: document.querySelector('.dashboard-week__total').textContent,
        date: [date.dateTime, date.textContent, date.parentElement.textContent],
        activity: Array.from(document.querySelectorAll('.dashboard-activity tbody tr'), row => Array.from(row.cells, cell => cell.textContent)),
        empty: document.querySelector('.dashboard-activity [role=status]')?.textContent ?? null,
      }
    })()`)
    assert.deepEqual(displayed.metrics, [
      minutes(data.studied_minutes), minutes(data.target_minutes), minutes(data.remaining_minutes), number.format(data.sessions_count),
    ])
    const percent = `${number.format(data.progress_percent)}%`
    assert.deepEqual(displayed.progress, [data.progress_percent, 100, percent, percent])
    assert.equal(displayed.week, minutes(data.week_minutes))
    const localDate = calendar.format(new Date(`${data.date}T00:00:00Z`))
    assert.deepEqual(displayed.date, [data.date, localDate, `${localDate} · ${data.timezone}`])
    assert.deepEqual(displayed.activity, data.activity_breakdown.map((row) => [
      labels[row.activity_type], minutes(row.minutes), number.format(row.sessions),
    ]))
    assert.equal(displayed.empty, data.activity_breakdown.length ? null : 'Bạn chưa có buổi học nào hôm nay.')
  }

  async function openSessions() {
    await page.click(link('/study-sessions'))
    await page.wait('Study Sessions loaded', 'Boolean(document.querySelector(".study-filters + .study-actions button:not(:disabled)"))')
  }

  async function saveSession(button, values) {
    await page.click(button)
    await page.wait('Study Session editor opens', 'Boolean(document.querySelector("dialog[open]"))')
    await page.evaluate(`(() => {
      for (const [name, value] of Object.entries(${JSON.stringify(values)})) {
        document.querySelector('dialog [name=' + name + ']').value = value
      }
    })()`)
    await page.click('dialog button[type=submit]')
    await page.wait('Finished writing a Study Session', '!document.querySelector("dialog") && Boolean(document.querySelector(".study-summary[role=status]"))')
  }

  await page.call('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Honolulu' })
  await page.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await page.go('/dashboard')
  await login(fixture.emailA)
  await page.wait('Dashboard opens after login', ready)
  await openSessions()
  const delayed = await hold(page, dashboardPath, 'Request')
  await page.click(link('/dashboard'))
  const { requestId } = await delayed()
  await page.wait('Dashboard shows loading before the Django response', 'document.querySelector(".learning-page [role=status]")?.textContent.includes("Đang tải") && !document.querySelector(".dashboard-overview")')
  await page.call('Fetch.continueRequest', { requestId })
  await page.call('Fetch.disable')
  await compareDashboard(initial)
  assert.ok(await page.evaluate('document.querySelector(".dashboard-week").offsetTop === document.querySelector(".dashboard-activity").offsetTop && document.documentElement.scrollWidth <= innerWidth'))
  console.log('PASS Dashboard loading and desktop cards match every Django statistic; local midnight excludes the previous day')

  await openSessions()
  await saveSession('.study-filters + .study-actions button', {
    activity_type: 'writing', duration_minutes: 20, studied_at_local: `${fixture.dateA}T00:15`, notes: note,
  })
  await page.click(link('/dashboard'))
  await compareDashboard({
    ...base, studied_minutes: 45, remaining_minutes: 0, progress_percent: 100, sessions_count: 2,
    week_minutes: fixture.weekMinutes + 20, activity_breakdown: [breakdown('reading', 25, 1), breakdown('writing', 20, 1)],
  })
  await page.call('Emulation.setDeviceMetricsOverride', { width: 320, height: 800, deviceScaleFactor: 1, mobile: true })
  assert.ok(await page.evaluate('innerWidth === 320 && document.documentElement.scrollWidth <= innerWidth && document.querySelector(".dashboard-week").getBoundingClientRect().bottom <= document.querySelector(".dashboard-activity").getBoundingClientRect().top'))
  await page.call('Emulation.clearDeviceMetricsOverride')
  console.log('PASS Create refreshes all statistics, caps progress at 100% and keeps the activity table readable at 320 px')

  await openSessions()
  await page.evaluate(`Array.from(document.querySelectorAll('.study-entry')).find(entry => entry.querySelector('.study-entry__notes')?.textContent === ${JSON.stringify(note)}).dataset.dashboardQa = 'entry'`)
  await saveSession('[data-dashboard-qa=entry] button:first-child', { activity_type: 'reading', duration_minutes: 10 })
  await page.click(link('/dashboard'))
  const edited = {
    ...base, studied_minutes: 35, remaining_minutes: 5, progress_percent: 87.5, sessions_count: 2,
    week_minutes: fixture.weekMinutes + 10, activity_breakdown: [breakdown('reading', 35, 2)],
  }
  await compareDashboard(edited)
  await page.call('Page.reload')
  await compareDashboard(edited)

  await openSessions()
  await page.evaluate(`Array.from(document.querySelectorAll('.study-entry')).find(entry => entry.querySelector('.study-entry__notes')?.textContent === ${JSON.stringify(note)}).dataset.dashboardQa = 'entry'`)
  await saveSession('[data-dashboard-qa=entry] button:last-child', {})
  await page.click(link('/dashboard'))
  await compareDashboard(initial)
  console.log('PASS Edit and delete update group totals and counts; reload preserves the Django numbers and the Daily Goal')

  await page.click('.session-status button')
  await page.wait('A signs out and its Dashboard is removed', `(${loginForm}) && !document.querySelector('.dashboard-overview')`)
  await page.go('/dashboard')
  await login(fixture.emailB)
  const empty = {
    date: fixture.dateB, timezone: 'America/Los_Angeles', target_minutes: 30, target_source: 'profile_default',
    studied_minutes: 0, remaining_minutes: 30, progress_percent: 0, sessions_count: 0, week_minutes: 0, activity_breakdown: [],
  }
  await compareDashboard(empty)
  console.log('PASS Account B uses its own local date, default goal, empty activity and zero totals')

  await openSessions()
  page.on('Fetch.requestPaused', ({ requestId }) => {
    void page.call('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }).catch(() => {})
  })
  await page.call('Fetch.enable', { patterns: [{ urlPattern: `${origin}${dashboardPath}`, requestStage: 'Request' }] })
  await page.click(link('/dashboard'))
  await page.wait('Dashboard network error', 'document.querySelector(".learning-state [role=alert]")?.textContent.includes("Không thể kết nối") && !document.querySelector(".dashboard-overview")')
  await page.call('Fetch.disable')
  await page.click('.learning-state button')
  await compareDashboard(empty)
  assert.equal(await page.evaluate('document.activeElement.id'), 'dashboard-title')
  assert.equal(page.exceptions(), 0)
  console.log('PASS Error state hides statistics and retry reloads the correct account')
}
