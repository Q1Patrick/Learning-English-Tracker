import assert from 'node:assert/strict'
import { seed } from './check-learning-browser.mjs'

const vocabulary = '/api/v1/vocabulary/'
const dashboard = '/api/v1/statistic/dashboard/'
const sidebar = (path) => `#app-sidebar a[href="${path}"]`
const loginForm = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const vocabularyTotal = (total) => `document.querySelector('.vocabulary-summary')?.textContent.startsWith('${total} kết quả')`
const wordVisible = (word) => `Array.from(document.querySelectorAll('.vocabulary-entry h2')).some(title => title.textContent === ${JSON.stringify(word)})`

export async function checkLearningSync({ page, hold, origin, instance }) {
  const fixture = seed(instance)

  async function login(email) {
    await page.wait('Login form', loginForm)
    await page.fill('#login-email', email)
    await page.fill('#login-password', fixture.password)
    await page.click('.login-form__submit')
  }

  async function save(selector, values, closed) {
    await page.click(selector)
    await page.wait('Editor is open', 'Boolean(document.querySelector("dialog[open]"))')
    await page.evaluate(`(() => {
      for (const [name, value] of Object.entries(${JSON.stringify(values)})) {
        document.querySelector('dialog [name=' + name + ']').value = value
      }
    })()`)
    await page.click('dialog button[type=submit]')
    await page.wait('Editor closed and server data is displayed', `!document.querySelector('dialog') && (${closed})`)
  }

  async function search(value) {
    await page.evaluate('document.querySelector("input[name=search]").select()')
    await page.fill('input[name=search]', value)
  }

  async function openDashboard(studied, target) {
    await page.click(sidebar('/dashboard'))
    await page.wait('Dashboard displays latest Study Session and Daily Goal', `location.pathname === '/dashboard'
      && document.querySelector('.dashboard-metrics dd')?.textContent === '${studied} phút'
      && document.querySelectorAll('.dashboard-metrics dd')[1]?.textContent === '${target} phút'`)
  }

  await page.go('/vocabulary?search=sample')
  await login(fixture.emailA)
  await page.wait('Existing filtered vocabulary', vocabularyTotal(21))
  const beforeWrite = page.count(vocabulary, 'POST')
  page.on('Fetch.requestPaused', ({ requestId, request }) => {
    const resume = request.method === 'GET'
      ? page.call('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' })
      : page.call('Fetch.continueRequest', { requestId })
    void resume.catch(() => {})
  })
  await page.call('Fetch.enable', { patterns: [{ urlPattern: `${origin}${vocabulary}*`, requestStage: 'Request' }] })
  await save('.vocabulary-toolbar button', { word: 'sample-fe047', meaning: 'Synchronization' },
    'document.querySelector(".learning-state [role=alert]")?.textContent.includes("lần tải thành công gần nhất")')
  assert.equal(page.count(vocabulary, 'POST'), beforeWrite + 1)
  assert.ok(await page.evaluate(`${vocabularyTotal(21)} && ${wordVisible('sample-21')} && !${wordVisible('sample-fe047')}`))
  assert.ok(await page.evaluate('document.querySelector(".vocabulary-toolbar [role=status]").textContent === "Đã lưu từ."'))
  assert.ok(await page.evaluate('Array.from(document.querySelectorAll(".vocabulary-toolbar button, .vocabulary-entry__actions button")).every(button => button.disabled)'))
  await page.call('Fetch.disable')

  const beforeRetry = page.count(vocabulary)
  const pausedRetry = await hold(page, `${vocabulary}*search=sample*`, 'Request')
  await page.evaluate('const retry = document.querySelector(".learning-state button"); retry.click(); retry.click()')
  const { requestId } = await pausedRetry()
  await page.wait('Retained list is visible during retry', `${vocabularyTotal(21)} && document.querySelector('.learning-page > [role=status]')?.textContent.includes('Đang cập nhật')`)
  await page.call('Fetch.continueRequest', { requestId })
  await page.call('Fetch.disable')
  await page.wait('Retry returns the real new word', `${vocabularyTotal(22)} && ${wordVisible('sample-fe047')}`)
  assert.equal(page.count(vocabulary), beforeRetry + 1, 'Double-click issues one GET and no automatic retry loop')
  console.log('PASS Failed post-write GET preserves valid rows and confirmation; two retry clicks produce one GET')

  await save('[aria-label="Sửa sample-fe047"]', { word: 'sample-fe047-edited' }, wordVisible('sample-fe047-edited'))
  await openDashboard(25, 40)
  await page.click(sidebar('/vocabulary'))
  await page.wait('Vocabulary edit survives route change', wordVisible('sample-fe047-edited'))
  await page.call('Page.reload')
  await page.wait('Vocabulary edit survives reload', wordVisible('sample-fe047-edited'))
  await save('[aria-label="Xóa sample-fe047-edited"]', {}, `!(${wordVisible('sample-fe047-edited')}) && document.querySelector('.vocabulary-summary')?.textContent.startsWith('21 từ vựng')`)
  console.log('PASS Vocabulary create, edit and delete use Django and stay correct across route changes and reload')

  const cancellations = new Set()
  page.on('Network.loadingFailed', ({ requestId: failedId, canceled }) => {
    if (canceled) cancellations.add(failedId)
  })
  const oldSearch = await hold(page, `${vocabulary}*search=sample-21*`, 'Response')
  await search('sample-21')
  const oldResponse = await oldSearch()
  assert.equal(oldResponse.responseStatusCode, 200)
  await search('sample-20')
  await page.wait('New query shows only its own row', `${vocabularyTotal(1)} && ${wordVisible('sample-20')}`)
  await page.call('Fetch.disable')
  assert.ok(cancellations.has(oldResponse.networkId), 'The old search is canceled when the list unmounts')
  assert.equal(await page.evaluate(wordVisible('sample-21')), false)
  console.log('PASS A slower older query is canceled and cannot replace newer search results')

  await page.click(sidebar('/goals'))
  await page.wait('Current Daily Goal loads', 'document.querySelector(".goal-entry__minutes")?.textContent === "40 phút"')
  await save(`.goal-entry:has(time[datetime="${fixture.dateA}"]) button:first-child`, { target_minutes: 50 },
    'document.querySelector(".goal-entry__minutes")?.textContent === "50 phút"')
  await openDashboard(25, 50)
  await page.click(sidebar('/study-sessions'))
  await page.wait('Study Sessions available', 'Boolean(document.querySelector(".study-filters + .study-actions button:not(:disabled)"))')
  await save('.study-filters + .study-actions button', {
    activity_type: 'writing', duration_minutes: 15, studied_at_local: `${fixture.dateA}T00:15`, notes: 'QA FE-04.7',
  }, 'Array.from(document.querySelectorAll(".study-entry__notes")).some(note => note.textContent === "QA FE-04.7")')
  await openDashboard(40, 50)
  await page.call('Page.reload')
  await page.wait('Reload keeps both changes', 'document.querySelector("#dashboard-progress")?.value === 80')
  console.log('PASS Daily Goal and Study Session changes both reach Dashboard and survive a reload')

  await page.click(sidebar('/vocabulary'))
  await page.wait('Vocabulary rendered for A', 'Boolean(document.querySelector(".vocabulary-entry"))')
  const delayed = await hold(page, dashboard, 'Response')
  await page.click(sidebar('/dashboard'))
  const pending = await delayed()
  assert.equal(pending.responseStatusCode, 200)
  await page.click('.session-status button')
  await page.wait('Logout hides previous account while its response is pending', `(${loginForm}) && !document.querySelector('.dashboard-overview')`)
  await page.call('Fetch.disable')
  assert.ok(cancellations.has(pending.networkId), 'Logout cancels the previous account’s GET')
  await page.go('/dashboard')
  await login(fixture.emailB)
  await page.wait('Account B has its profile goal and zero progress', `document.querySelector('#dashboard-progress')?.value === 0
    && document.querySelectorAll('.dashboard-metrics dd')[1]?.textContent === '30 phút'
    && document.querySelector('.dashboard-activity [role=status]')?.textContent.includes('chưa có buổi học')`)
  await page.click(sidebar('/vocabulary'))
  await page.wait('Account B has an empty vocabulary', 'document.querySelector(".learning-panel[role=status]")?.textContent.includes("chưa có từ vựng")')
  assert.equal(page.exceptions(), 0)
  console.log('PASS A pending Dashboard request is canceled on Logout and B sees only its own data')
}
