import assert from 'node:assert/strict'
import { captureQA } from './capture-qa.mjs'
import { seed } from './check-learning-browser.mjs'

const dashboard = '/api/v1/statistic/dashboard/'
const vocabulary = '/api/v1/statistic/vocabulary/'
const history = '/api/v1/vocabulary/review/history/'
const summary = '/api/v1/vocabulary/review/summary/'
const auth = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const exists = (selector) => `Boolean(document.querySelector('${selector}'))`
const content = (selector) => `document.querySelector('${selector}')?.textContent`
const ready = ['.stats-scores', '.stats-review', '.stats-mastery', '.stats-history__entries'].map(exists).join(' && ')
const link = (path) => `.app-sidebar a[href="${path}"]`
const score = (value) => value === null ? '—' : value.toLocaleString('vi-VN') + '%'

export async function checkStatistics({ page, newPage, hold, instance }) {
  const user = seed(instance)
  const read = (url) => page.evaluate(`fetch('${url}', { cache: 'no-store' }).then(r => r.json())`)
  const texts = (selector) => page.evaluate(`Array.from(document.querySelectorAll('${selector}'), item => item.textContent)`)

  async function login(email) {
    await page.wait('login', auth)
    await page.fill('#login-email', email)
    await page.fill('#login-password', user.password)
    await page.click('.login-form__submit')
    await page.wait('private layout', exists('.session-status'))
  }

  async function capture(name) {
    if (process.env.QA_CAPTURE_STATISTICS !== '1') return
    await captureQA(page, 'fe-05.8', name, { blur: true })
  }

  async function widths(name) {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 })
      assert.ok(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'), name + ' overflow at ' + width)
      if (name === 'statistics' && width === 390) await capture(name + '-mobile')
      if (width === 1440 && name !== 'month') await capture(name)
    }
  }

  async function compareQuiz() {
    const { data } = await read(dashboard)
    const quiz = data.quiz_statistics
    assert.deepEqual(await texts('.stats-scores dd'), [
      String(quiz.total_completed), score(quiz.average_score), score(quiz.best_score), score(quiz.recent_score),
    ])
    return data
  }

  await page.call('Emulation.setTimezoneOverride', { timezoneId: 'Pacific/Honolulu' })
  await page.go('/statistics')
  await page.wait('protected statistics route', `${auth} && history.state?.usr?.returnTo?.pathname === '/statistics'`)
  assert.equal(page.count(vocabulary), 0)
  await login(user.emailA)
  await page.wait('statistics', ready)
  assert.ok(await page.evaluate('document.title.startsWith("Thống kê") && document.querySelector(".app-sidebar [aria-current=page]").pathname === "/statistics"'))
  assert.equal(page.count(dashboard), 1)
  assert.equal(page.count(vocabulary), 1)
  assert.equal(page.count(history), 1)
  assert.equal(page.count('/api/v1/quizzes/attempts/'), 0)
  assert.equal(page.count('/api/v1/vocabulary/'), 0)
  const data = await compareQuiz()
  assert.equal(data.quiz_statistics.total_completed, 7)
  assert.equal(data.quiz_statistics.recent_score, 0)
  assert.equal(await page.evaluate('document.querySelector("#statistics-goal").value'), data.progress_percent)
  assert.equal(await page.evaluate('document.querySelector(".stats-today time").dateTime'), user.dateA)
  assert.equal(await page.evaluate(content('.stats-today label')), '38 / 40 phút · 3 buổi')
  assert.equal(await page.evaluate(content('.stats-today .stats-note strong')), user.weekMinutes + ' phút')
  assert.deepEqual(await texts('.stats-pair .stats-bars dd').then(values => values.slice(0, 3)),
    data.activity_breakdown.map(row => `${row.minutes} phút · ${row.sessions} buổi`))
  console.log('PASS Private route, one initial read per resource, profile date, activity, goal, week, all-time Quiz including a real zero')

  const { data: distribution } = await read(vocabulary)
  const { data: due } = await read(summary)
  assert.equal(distribution.total_words, 12)
  assert.deepEqual(await texts('.stats-mastery dd'), Object.values(distribution.mastery).map(n => n + ' từ'))
  assert.deepEqual(await texts('.stats-ratings dd'), Object.values(distribution.ratings).map(n => n + ' lượt'))
  assert.equal(await page.evaluate(content('.stats-review__total')), due.due_total + ' từ cần ôn')
  assert.equal(await page.evaluate(content('.stats-review .stats-note')), '2 đến hạn hôm nay · 1 quá hạn')
  assert.equal(await page.evaluate(content('.stats-review .stats-chip')), '6 từ đã ôn hôm nay')
  const first = await read(history + '?page=1&page_size=5')
  assert.equal(first.count, 6)
  assert.ok(await page.evaluate(`${content('.stats-history .stats-note')}.includes('Asia/Ho_Chi_Minh')`))
  assert.deepEqual(await texts('.stats-history li strong'), first.results.map(entry => entry.word))
  assert.deepEqual(await texts('.stats-history li .stats-chip'), ['Good', 'Good', 'Easy', 'Good', 'Hard'])
  await page.click('.stats-pagination button:last-child')
  await page.wait('second history page', `${content('.stats-pagination span')} === 'Trang 2/2'`)
  assert.deepEqual(await texts('.stats-history li strong'), ['discover'])
  assert.equal(page.count(vocabulary), 2)
  await page.click('.stats-pagination button:first-child')
  await page.wait('page one', `${content('.stats-pagination span')} === 'Trang 1/2'`)
  console.log('PASS Mastery, ratings, due vs overdue, distinct reviews today, five rows per history page')

  await widths('statistics')
  assert.equal(await page.evaluate('document.querySelectorAll(".stats-day").length'), 7)
  await page.click('.stats-day[data-score="0"]')
  assert.ok(await page.evaluate(`${content('.stats-detail')}.includes('Trung bình 0%')`))
  await page.click('.stats-day[data-score="empty"]')
  assert.ok(await page.evaluate(`${content('.stats-detail')}.includes('Chưa làm bài')`))
  await page.click('.stats-range button:last-child')
  await page.wait('30 days', 'document.querySelectorAll(".stats-day").length === 30')
  assert.deepEqual(await page.evaluate('Array.from(document.querySelectorAll(".stats-day"), el => [el.dataset.date, el.dataset.score])'),
    data.quiz_statistics.progress_over_time.map(day => [day.date, String(day.average_score ?? 'empty')]))
  await page.evaluate('document.querySelector(".stats-day").focus()')
  for (const type of ['keyDown', 'keyUp']) await page.call('Input.dispatchKeyEvent', { type, key: 'End', code: 'End', windowsVirtualKeyCode: 35 })
  assert.equal(await page.evaluate('document.activeElement.dataset.date'), user.dateA)
  await widths('month')
  await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  assert.equal(await page.evaluate('getComputedStyle(document.querySelector(".stats-day__track span")).animationDuration'), '0s')
  console.log('PASS 7/30-day chart matches every API date, missing vs zero, keyboard selection, reduced motion and five widths')

  const failed = await hold(page, vocabulary, 'Response')
  await page.click('.stats-page .tracker-banner button')
  const pending = await failed()
  await page.call('Fetch.failRequest', { requestId: pending.requestId, errorReason: 'InternetDisconnected' })
  await page.call('Fetch.disable')
  await page.wait('recoverable distribution error', exists('.stats-page .learning-state button'))
  assert.ok(await page.evaluate(ready))
  await page.click('.stats-page .learning-state button')
  await page.wait('independent retry', `!${exists('.stats-page .learning-state')} && ${ready}`)
  console.log('PASS One interrupted API response preserves verified sections and recovers independently')

  const peer = await newPage()
  await peer.go('/vocabulary/review')
  await peer.wait('peer can review', exists('.review-start:not(:disabled)'))
  await peer.click('.review-start')
  await peer.wait('peer card', exists('.flashcard'))
  await peer.click('.flashcard')
  await peer.wait('rating', exists('.review-choices button'))
  await peer.click('.review-choices button[data-rating="easy"]')
  await peer.wait('rating saved', 'document.querySelector("#review-progress")?.value > 0')
  await page.call('Page.bringToFront')
  await page.wait('updated summary and ratings', `${content('.stats-review__total')} === '2 từ cần ôn' && ${content('.stats-ratings .stats-heading span')} === '7 lượt ôn'`)
  await page.wait('latest review', `${content('.stats-history li strong')} === 'practice'`)
  assert.equal(await page.evaluate(content('.stats-review .stats-chip')), '7 từ đã ôn hôm nay')
  await page.click(link('/dashboard'))
  await page.wait('dashboard review update', `${exists('.dashboard-overview')} && ${content('.stats-review__total')} === '2 từ cần ôn'`)
  await compareQuiz()
  await widths('dashboard')
  await page.click('.dashboard-practice .stats-review .tracker-button')
  await page.wait('review CTA', `location.pathname === '/vocabulary/review' && ${exists('.review-start')}`)
  await page.click(link('/dashboard'))
  await page.wait('dashboard ready', exists('.stats-scores'))
  console.log('PASS Real rating updates statistics and history across tabs, Dashboard counts, CTA and responsive layout')

  await peer.call('Page.bringToFront')
  await peer.click(link('/quiz'))
  await peer.wait('quiz catalog', exists('.quiz-card'))
  await peer.evaluate(`Array.from(document.querySelectorAll('.quiz-card')).find(el => el.textContent.includes('Everyday Vocabulary')).querySelector('a').click()`)
  await peer.wait('question', exists('.quiz-choice input'))
  for (let index = 0; index < 3; index++) {
    await peer.click('.quiz-choice input')
    if (index < 2) {
      await peer.evaluate(`Array.from(document.querySelectorAll('button')).find(el => el.textContent.trim() === 'Câu sau').click()`)
      await peer.wait('next question', `document.querySelector('legend')?.textContent.includes('Câu ${index + 2}')`)
    }
  }
  await peer.click('.quiz-taking .learning-action--primary')
  await peer.wait('confirm quiz', exists('.quiz-confirm .learning-action--primary'))
  await peer.click('.quiz-confirm .learning-action--primary')
  await peer.wait('quiz result saved', exists('.quiz-result'))
  await page.call('Page.bringToFront')
  await page.wait('Dashboard receives quiz change', `${content('.stats-scores dd')} === '8'`)
  await compareQuiz()
  await page.click('.dashboard-practice a[href="/statistics"]')
  await page.wait('statistics reloaded', ready)
  const current = await compareQuiz()
  assert.equal(current.quiz_statistics.total_completed, 8)
  assert.equal(await page.evaluate('document.querySelector(".stats-day:last-child").dataset.score'),
    String(current.quiz_statistics.progress_over_time.at(-1).average_score))
  console.log('PASS Real Quiz submission refreshes Dashboard across tabs and changes the daily plot and all-time figures')

  await page.click('.session-status button')
  await page.wait('logout removes statistics', `${auth} && !${exists('.stats-page')}`)
  await peer.wait('peer cleared', auth)
  await page.go('/statistics')
  await page.wait('second account destination', `${auth} && history.state?.usr?.returnTo?.pathname === '/statistics'`)
  await login(user.emailB)
  await page.wait('empty account', `${exists('.stats-mastery')} && ${exists('.stats-history .stats-note')} && ${exists('.stats-scores')}`)
  assert.deepEqual(await texts('.stats-scores dd'), ['0', '—', '—', '—'])
  assert.equal(await page.evaluate(exists('.stats-chart, .stats-history li, .stats-review a[href="/vocabulary/review"]')), false)
  assert.equal(await page.evaluate(content('.stats-mastery a')), '0 từ')
  assert.equal(await page.evaluate('document.querySelector("#statistics-goal").value'), 0)
  assert.equal(await page.evaluate('localStorage.length + sessionStorage.length'), 0)
  assert.equal(page.exceptions() + peer.exceptions(), 0)
  await capture('empty')
  console.log('PASS Cross-tab logout, second empty account, no invented points or leaked activity, no uncaught errors')
}
