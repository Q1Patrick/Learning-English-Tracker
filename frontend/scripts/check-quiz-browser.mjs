import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'

const quizApi = '/api/v1/quizzes/'
const attemptsApi = `${quizApi}attempts/`
const loginReady = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const resultsReady = 'Boolean(document.querySelector(".quiz-result"))'
const question = '.quiz-question'
const quizSubmit = '.quiz-taking .learning-action--primary'
const confirmSubmit = '.quiz-confirm .learning-action--primary'
const explanation = 'Borrow means receive something temporarily and return it later.'

export async function checkQuiz({ page, hold }) {
  const emailA = `qa-quiz-${randomUUID()}@example.com`
  const emailB = `qa-quiz-${randomUUID()}@example.com`
  const password = `Qa-${randomBytes(18).toString('hex')}!`

  async function register(email) {
    await page.go('/register')
    await page.wait('registration form', 'Boolean(document.querySelector("#register-email"))')
    await page.fill('#register-email', email)
    await page.fill('#register-password', password)
    await page.fill('#register-password-confirm', password)
    await page.click('.register-form__submit')
    await page.wait('registration succeeded', 'Boolean(document.querySelector(".auth-registration-notice"))')
  }

  async function login(email, destination) {
    await page.wait('login form', loginReady)
    await page.fill('#login-email', email)
    await page.fill('#login-password', password)
    await page.click('.login-form__submit')
    await page.wait('authenticated destination', `location.pathname === ${JSON.stringify(destination)} && Boolean(document.querySelector(".session-status"))`)
  }

  async function clickButton(label) {
    await page.evaluate(`Array.from(document.querySelectorAll("button")).find(node => node.textContent.trim() === ${JSON.stringify(label)}).click()`)
  }

  function jsonAt(path) {
    return page.evaluate(`fetch(${JSON.stringify(path)}, { headers: { Accept: 'application/json' }, cache: 'no-store' })
      .then(async response => ({ status: response.status, data: await response.json() }))`)
  }

  async function checkWidths(view) {
    for (const width of [320, 768, 1440]) {
      await page.call('Emulation.setDeviceMetricsOverride', { width, height: 850, deviceScaleFactor: 1, mobile: false })
      assert.equal(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'), true, `${view} overflow at ${width}px`)
    }
  }

  await page.go('/quiz/history')
  await page.wait('anonymous Quiz history requires login', loginReady)
  assert.equal((await jsonAt(attemptsApi)).status, 401)
  await register(emailA)
  await register(emailB)
  await page.go('/quiz')
  await page.wait('Quiz destination recorded', `(${loginReady}) && history.state?.usr?.returnTo?.pathname === "/quiz"`)
  await login(emailA, '/quiz')
  await page.wait('real quiz catalog', 'document.querySelector(".quiz-card-list")?.textContent.includes("Everyday Vocabulary")')
  await checkWidths('Quiz catalog')
  assert.ok(await page.evaluate(`document.querySelector('.app-sidebar a[href="/quiz"]')?.getAttribute('aria-current') === 'page'`))
  const { data: collection } = await jsonAt(quizApi)
  const quiz = collection.results.find(({ title }) => title === 'Everyday Vocabulary')
  assert.equal(quiz.difficulty, 'beginner')
  assert.equal(quiz.question_count, 3)
  await page.click('.tracker-banner a[href="/quiz/history"]')
  await page.wait('empty history state', 'document.querySelector(".quiz-empty")?.textContent.includes("chưa nộp bài")')
  await page.click('.tracker-banner a[href="/quiz"]')
  await page.wait('catalog reopened', 'Boolean(document.querySelector(".quiz-card-list"))')
  await page.click(`.quiz-card a[href="/quiz/${quiz.id}"]`)
  await page.wait('question visible', `Boolean(document.querySelector(${JSON.stringify(question)}))`)

  const { data: detail } = await jsonAt(`${quizApi}${quiz.id}/`)
  assert.equal(detail.data.questions.length, 3)
  for (const item of detail.data.questions) {
    assert.equal(Object.hasOwn(item, 'explanation'), false)
    assert.ok(item.choices.every((choice) => !Object.hasOwn(choice, 'is_correct')))
  }
  assert.ok(!(await page.evaluate('document.querySelector(".quiz-taking").textContent')).includes(explanation))
  assert.equal(await page.evaluate('document.title.startsWith("Làm bài Quiz")'), true)
  console.log('PASS Protected catalog and empty history, real quiz metadata and no pre-submission answer disclosure')

  await page.click(quizSubmit)
  await page.wait('incomplete submission is blocked', 'document.querySelector(".quiz-taking [role=alert]")?.textContent.includes("câu còn thiếu")')
  assert.equal(await page.evaluate('Boolean(document.querySelector("dialog[open]"))'), false)
  await page.click('.quiz-choice:nth-child(1) input')
  await clickButton('Câu sau')
  await page.wait('next question and keyboard focus', 'document.activeElement.tagName === "LEGEND" && document.activeElement.textContent.includes("Câu 2")')
  await page.click('.quiz-choice:nth-child(1) input')
  await clickButton('Câu trước')
  await page.wait('previous choice is retained', 'document.querySelector(".quiz-choice:nth-child(1) input")?.checked')
  await page.evaluate(`(() => {
    const select = document.querySelector('.quiz-jump select');
    select.value = '2';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`)
  await page.wait('jump to question three', 'document.querySelector("legend").textContent.includes("Câu 3")')
  await page.click('.quiz-choice:nth-child(3) input')
  await page.wait('all questions answered', 'document.querySelector("#quiz-progress")?.value === 100')
  await page.click(quizSubmit)
  await page.wait('confirmation initially focuses cancel', 'document.activeElement.textContent.includes("Tiếp tục làm bài")')
  const submitPath = `${quizApi}${quiz.id}/submit/`
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await page.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await page.wait('Escape closes confirmation and returns focus', 'document.activeElement.textContent.trim() === "Nộp bài"')
  assert.equal(page.count(submitPath, 'POST'), 0)
  console.log('PASS Unanswered validation, navigation, preserved choices, progress and keyboard confirmation')

  await checkWidths('Quiz taking')
  await page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  assert.equal(await page.evaluate('getComputedStyle(document.querySelector(".quiz-options")).animationDuration'), '0s')
  console.log('PASS Quiz taking at 320, 768 and 1440px, and reduced motion')

  const holdFirst = await hold(page, submitPath, 'Response')
  await page.click(quizSubmit)
  await page.evaluate(`(() => {
    const confirm = document.querySelector(${JSON.stringify(confirmSubmit)});
    confirm.click();
    confirm.click();
  })()`)
  const first = await holdFirst()
  const keyOf = (request) => Object.entries(request.headers).find(([name]) => name.toLowerCase() === 'idempotency-key')?.[1]
  assert.match(keyOf(first.request), /^[0-9a-f-]{36}$/i)
  assert.equal(first.responseStatusCode, 201)
  assert.equal(page.count(submitPath, 'POST'), 1)
  await page.call('Fetch.failRequest', { requestId: first.requestId, errorReason: 'Failed' })
  await page.call('Fetch.disable')
  await page.wait('failed response exposes explicit retry', 'document.querySelector(".quiz-submit-status [role=alert]")?.textContent.includes("Chưa xác nhận")')
  assert.ok(await page.evaluate('Array.from(document.querySelectorAll(".quiz-options input")).every(input => input.matches(":disabled"))'))

  const holdReplay = await hold(page, submitPath, 'Response')
  await clickButton('Thử nộp lại')
  const replay = await holdReplay()
  assert.equal(keyOf(replay.request), keyOf(first.request))
  assert.equal(replay.request.postData, first.request.postData)
  assert.equal(replay.responseStatusCode, 200)
  await page.call('Fetch.continueRequest', { requestId: replay.requestId })
  await page.call('Fetch.disable')
  await page.wait('Django result displayed', resultsReady)
  await checkWidths('Quiz result')
  assert.deepEqual(await page.evaluate('Array.from(document.querySelectorAll(".quiz-metrics dd"), node => node.textContent)'), ['67%', '2/3', '1'])
  assert.equal(await page.evaluate('document.querySelectorAll(".quiz-review__list li").length'), 3)
  assert.ok((await page.evaluate('document.querySelector(".quiz-review").textContent')).includes(explanation))
  assert.equal((await jsonAt(attemptsApi)).data.count, 1)
  const resultPath = await page.evaluate('location.pathname')
  console.log('PASS Lost 201 response, one POST per confirmation, identical retry gets 200, server score and one saved attempt')

  const beforeReload = await page.evaluate('performance.timeOrigin')
  await page.go(resultPath)
  await page.wait('result retains score after reload', `${resultsReady} && performance.timeOrigin > ${beforeReload}`)
  await page.click('.tracker-banner a[href="/quiz/history"]')
  await page.wait('history contains the saved attempt', 'document.querySelectorAll(".quiz-card-list li").length === 1')
  await checkWidths('Quiz history')
  assert.equal(await page.evaluate('document.querySelector(".quiz-card a").getAttribute("href")'), resultPath)
  await page.click('.quiz-card a')
  await page.wait('history opens saved result', resultsReady)
  await page.click('.session-status button')
  await page.wait('logout returns to login', loginReady)
  await page.go(resultPath)
  await page.wait('protected result preserves its internal destination',
    `(${loginReady}) && history.state?.usr?.returnTo?.pathname === ${JSON.stringify(resultPath)}`)
  await login(emailB, resultPath)
  await page.wait('another account cannot read result', 'document.querySelector(".quiz-page [role=status]")?.textContent.includes("Không tìm thấy kết quả")')
  assert.equal((await jsonAt(attemptsApi)).data.count, 0)
  assert.equal((await jsonAt(`${resultPath.replace('/quiz/history/', attemptsApi)}/`)).status, 404)
  assert.equal(await page.evaluate('localStorage.length + sessionStorage.length'), 0)
  assert.equal(page.exceptions(), 0)
  console.log('PASS Result reload, history navigation, protected return URL, cross-account 404 and no browser storage')
}
