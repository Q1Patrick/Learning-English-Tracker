import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { seed } from './check-learning-browser.mjs'
import { captureQA } from './capture-qa.mjs'

const dashboard = '/api/v1/statistic/dashboard/'
const vocabulary = '/api/v1/statistic/vocabulary/'
const quizHistory = '/api/v1/quizzes/attempts/'
const feedbackHistory = '/api/v1/ai-feedback/history/'
const login = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const exists = selector => `Boolean(document.querySelector('${selector}'))`
const content = selector => `document.querySelector('${selector}')?.textContent`
const link = path => `.app-sidebar a[href="${path}"]`
const stats = `${exists('.stats-scores')} && ${exists('.stats-mastery')} && ${exists('.stats-history li')}`

async function save(tab, selector, values, confirmation) {
  await tab.wait('editor trigger', exists(selector))
  await tab.click(selector)
  await tab.wait('editor opened', exists('dialog[open]'))
  await tab.evaluate(`Object.entries(${JSON.stringify(values)}).forEach(([name, value]) => {
    document.querySelector('dialog [name=' + name + ']').value = value
  })`)
  await tab.click('dialog button[type=submit]')
  await tab.wait('write confirmed', `!${exists('dialog[open]')} && (${confirmation})`)
}

async function checkContrast(page) {
  const ratios = await page.evaluate(`(() => {
    function luminance(rgb) {
      const [r, g, b] = rgb.match(/\\d+/g).slice(0, 3).map(n => Number(n) / 255)
        .map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
      return .2126 * r + .7152 * g + .0722 * b
    }
    return Array.from(document.querySelectorAll('.stats-scores dt, .stats-scores dd, .stats-chip, .stats-range [aria-pressed=true], .stats-detail, .stats-heading a, .stats-review .tracker-button'), node => {
      let parent = node
      while (getComputedStyle(parent).backgroundColor === 'rgba(0, 0, 0, 0)') parent = parent.parentElement
      const text = luminance(getComputedStyle(node).color)
      const surface = luminance(getComputedStyle(parent).backgroundColor)
      return (Math.max(text, surface) + .05) / (Math.min(text, surface) + .05)
    })
  })()`)
  assert.ok(ratios.length >= 15 && Math.min(...ratios) >= 4.5)
  console.log('PASS Contrast sample ' + ratios.length + ' text elements, minimum ' + Math.min(...ratios).toFixed(2) + ':1')
}

export async function checkIntegration({ page, newPage, hold, instance }) {
  const user = seed(instance)
  const cancellations = new Set()
  page.on('Network.loadingFailed', event => { if (event.canceled) cancellations.add(event.requestId) })
  const read = route => page.evaluate(`fetch('${route}', {cache:'no-store'}).then(r => r.json())`)
  const focus = tab => tab.call('Page.bringToFront')
  async function evidence(tab, name, width) {
    if (process.env.QA_CAPTURE_INTEGRATION !== '1') return
    await tab.call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
    assert.ok(await tab.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    await captureQA(tab, 'fe-05.10', name, { blur: true })
    await tab.call('Emulation.clearDeviceMetricsOverride')
  }
  async function signIn(email) {
    await page.wait('protected route redirects', login)
    await page.fill('#login-email', email)
    await page.fill('#login-password', user.password)
    await page.click('.login-form__submit')
    await page.wait('session visible', exists('.session-status'))
  }

  await page.go('/statistics')
  await signIn(user.emailA)
  await page.wait('statistics A', stats)
  await checkContrast(page)
  const withheld = await hold(page, dashboard, 'Response')
  await page.click('.stats-page .tracker-banner button')
  const old = await withheld()
  assert.equal(old.responseStatusCode, 200)
  assert.ok(Object.keys(old.request.headers).some(key => key.toLowerCase() === 'x-app-user-id'))
  const before = page.count(dashboard)
  const editor = await newPage()
  await editor.go('/goals')
  await page.wait('old request held in hidden tab', 'document.hidden')
  await save(editor, '.goal-entry button:first-child', { target_minutes: 60 },
    `${content('.goal-entry__minutes')} === '60 phút'`)
  await editor.click(link('/study-sessions'))
  await save(editor, '.study-filters + .study-actions button:not(:disabled)', {
    activity_type: 'writing', duration_minutes: 10, studied_at_local: user.dateA + 'T00:01', notes: 'QA integration',
  }, `Array.from(document.querySelectorAll('.study-entry__notes')).some(el => el.textContent === 'QA integration')`)
  assert.equal(page.count(dashboard), before)
  await focus(page)
  await page.wait('one refresh for two changes', `${content('.stats-today label')} === '48 / 60 phút · 4 buổi'`)
  await page.call('Fetch.disable')
  assert.ok(cancellations.has(old.networkId), 'the pre-write dashboard read was aborted')
  assert.equal(page.count(dashboard), before + 1)
  assert.equal(await page.evaluate('document.querySelector("#statistics-goal").value'), 80)
  console.log('PASS Goal and Study Session writes coalesce on return, stale 200 canceled, progress 48/60')

  await focus(editor)
  await editor.click(link('/vocabulary'))
  await save(editor, '.vocabulary-toolbar button:not(:disabled)', { word: 'resilient', meaning: 'able to recover' },
    `Array.from(document.querySelectorAll('.vocabulary-entry h2')).some(el => el.textContent === 'resilient')`)
  const heldSummary = await hold(page, '/api/v1/vocabulary/review/summary/', 'Response')
  await focus(page)
  const oldSummary = await heldSummary()
  assert.equal(oldSummary.responseStatusCode, 200)
  await page.wait('new word appears in totals', `${content('.stats-mastery a')} === '13 từ'`)
  assert.equal(await page.evaluate(content('.stats-review__total')), '3 từ cần ôn')
  assert.equal((await read('/api/v1/vocabulary/review/due/')).results.some(row => row.word === 'resilient'), false)
  const countsBefore = page.count(vocabulary)
  await focus(editor)
  await editor.click(link('/vocabulary/review'))
  await editor.wait('ready to review', exists('.review-start:not(:disabled)'))
  await editor.click('.review-start')
  for (let i = 0; i < 3; i++) {
    await editor.wait('front of card', exists('.flashcard[aria-expanded="false"]'))
    await editor.click('.flashcard')
    await editor.wait('choices', exists('.review-choices button'))
    await editor.click('.review-choices button[data-rating="good"]')
    await editor.wait('confirmed rating', i === 2 ? exists('.review-finish') : `document.querySelector('#review-progress')?.value > ${i * 34}`)
  }
  await focus(page)
  await page.wait('all cards done and history updated',
    `${content('.stats-ratings .stats-heading span')} === '9 lượt ôn' && !${exists('.review-notice__badge')} && ${content('.stats-review .stats-chip')} === '9 từ đã ôn hôm nay'`)
  assert.ok(cancellations.has(oldSummary.networkId), 'the pre-review bell response was aborted')
  await page.call('Fetch.disable')
  assert.equal(page.count(vocabulary), countsBefore + 1)
  assert.equal((await read('/api/v1/vocabulary/review/history/?page_size=1')).count, 9)
  await page.click(link('/dashboard'))
  await page.wait('dashboard no due words', `${content('.stats-review__total')} === 'Không còn từ đến hạn'`)
  assert.equal(await page.evaluate(content('.dashboard-metrics dd')), '48 phút')
  console.log('PASS New vocabulary stays out of today’s queue, three ratings update history, statistics, bell and Dashboard')

  await page.go('/quiz/history')
  await page.wait('seven initial attempts', 'document.querySelectorAll(".quiz-card").length === 7')
  const beforeQuiz = page.count(quizHistory)
  await focus(editor)
  await editor.click(link('/quiz'))
  await editor.wait('quiz catalog', exists('.quiz-card'))
  await editor.evaluate(`Array.from(document.querySelectorAll('.quiz-card')).find(el => el.textContent.includes('Everyday Vocabulary')).querySelector('a').click()`)
  for (let i = 1; i <= 3; i++) {
    await editor.wait('question ' + i, `document.querySelector('legend')?.textContent.includes('Câu ${i}')`)
    await editor.click('.quiz-choice input')
    if (i < 3) await editor.evaluate(`Array.from(document.querySelectorAll('button')).find(el => el.textContent.trim() === 'Câu sau').click()`)
  }
  await editor.click('.quiz-taking .learning-action--primary')
  await editor.wait('confirmation', exists('.quiz-confirm .learning-action--primary'))
  await editor.click('.quiz-confirm .learning-action--primary')
  await editor.wait('result', exists('.quiz-metrics dd'))
  const resultPath = await editor.evaluate('location.pathname')
  const score = await editor.evaluate(content('.quiz-metrics dd'))
  await evidence(editor, 'quiz-result', 1440)
  await focus(page)
  await page.wait('eighth attempt', 'document.querySelectorAll(".quiz-card").length === 8')
  assert.equal(page.count(quizHistory), beforeQuiz + 1)
  assert.equal(await page.evaluate('document.querySelector(".quiz-card a").pathname'), resultPath)
  assert.equal(await page.evaluate(content('.quiz-card .quiz-badge')), score)
  const afterQuiz = (await read(dashboard)).data
  assert.deepEqual([afterQuiz.studied_minutes, afterQuiz.sessions_count, afterQuiz.quiz_statistics.total_completed], [48, 4, 8])
  console.log('PASS Quiz result matches the first history entry and Dashboard, no study minutes invented')

  await page.go('/ai-feedback/history')
  await page.wait('AI history initially empty', `${content('.feedback-page [role=status]')}?.includes('chưa gửi bài')`)
  const beforeFeedback = page.count(feedbackHistory)
  await focus(editor)
  await editor.click(link('/ai-feedback'))
  await editor.wait('writing form', exists('#feedback-writing'))
  await editor.fill('#feedback-writing', 'I go to school yesterday.')
  await editor.click('.writing-form button[type=submit]')
  await editor.wait('QA provider feedback', `${content('.feedback-correction')}?.includes('I went to school yesterday.')`)
  const feedbackPath = await editor.evaluate('location.pathname')
  await focus(page)
  await page.wait('AI history updated', `${content('.feedback-history__excerpt')} === 'I go to school yesterday.'`)
  assert.equal(page.count(feedbackHistory), beforeFeedback + 1)
  assert.equal(await page.evaluate('document.querySelector(".feedback-history__item a").pathname'), feedbackPath)
  await page.click('.feedback-history__item a')
  await page.wait('same detail', exists('.feedback-correction'))
  const previousDocument = await page.evaluate('performance.timeOrigin')
  await page.call('Page.reload')
  await page.wait('detail restored after reload',
    `performance.timeOrigin !== ${previousDocument} && ${content('.feedback-correction')}?.includes('I went to school yesterday.')`)
  console.log('PASS QA-only AI submission refreshes peer history, detail ID and correction survive reload')
  await evidence(page, 'writing-qa', 390)

  await page.click(link('/statistics'))
  await page.wait('refreshed statistics', stats)
  await evidence(page, 'statistics-after-sync', 1440)
  const reads = page.count(dashboard)
  await delay(500)
  assert.equal(page.count(dashboard), reads)
  await page.wait('idle expiry clears page', `${login} && !${exists('.stats-page, .review-notice')}`, 21_000)
  await editor.wait('idle expiry clears peer', `${login} && !${exists('.feedback-correction')}`, 21_000)
  await signIn(user.emailB)
  await page.wait('B has no words, history or quiz score', `${content('.stats-mastery a')} === '0 từ' && ${content('.stats-scores dd')} === '0' && !${exists('.stats-history li')}`)
  assert.equal(await page.evaluate('localStorage.length + sessionStorage.length'), 0)
  assert.equal(page.exceptions() + editor.exceptions(), 0)
  console.log('PASS No refresh loop, server-confirmed idle expiry in both tabs and clean account switch')
}
