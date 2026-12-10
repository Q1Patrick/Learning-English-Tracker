import assert from 'node:assert/strict'
import { seed } from './check-learning-browser.mjs'

const endpoint = '/api/v1/vocabulary/'
const keywords = 'input[name=search]'
const summary = 'document.querySelector(".vocabulary-summary")?.textContent'
const titles = 'Array.from(document.querySelectorAll(".vocabulary-entry h2"), el => el.textContent)'
const loginForm = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'

export async function checkVocabularyFilters({ page, hold, origin, instance }) {
  const fixture = seed(instance)
  const total = (count, label = 'kết quả') => `${summary}?.startsWith(${JSON.stringify(`${count} ${label}`)})`
  const query = (key, value) => `new URLSearchParams(location.search).get(${JSON.stringify(key)}) === ${JSON.stringify(value)}`

  async function login(email) {
    await page.wait('Vocabulary redirects to Login', loginForm)
    await page.fill('#login-email', email)
    await page.fill('#login-password', fixture.password)
    await page.click('.login-form__submit')
    await page.wait('Vocabulary opens for the signed-in account', 'location.pathname === "/vocabulary" && Boolean(document.querySelector(".vocabulary-filters"))')
  }

  async function search(value) {
    await page.evaluate(`document.querySelector(${JSON.stringify(keywords)}).select()`)
    if (value) await page.fill(keywords, value)
    else await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Backspace', windowsVirtualKeyCode: 8 })
  }

  async function choose(name, value) {
    await page.evaluate(`(() => {
      const field = document.querySelector(${JSON.stringify(`select[name=${name}]`)})
      field.value = ${JSON.stringify(value)}
      field.dispatchEvent(new Event('change', { bubbles: true }))
    })()`)
  }

  async function reset() {
    await page.click('.vocabulary-filters button')
    await page.wait('All account A words', `${total(35, 'từ vựng')} && location.search === ''`)
  }

  await page.go('/vocabulary')
  await login(fixture.emailA)
  await page.wait('Account A has 35 total results', total(35, 'từ vựng'))
  assert.equal((await page.evaluate(titles)).length, 20)
  await page.call('Emulation.setDeviceMetricsOverride', { width: 320, height: 800, deviceScaleFactor: 1, mobile: false })
  assert.ok(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
  await page.call('Emulation.clearDeviceMetricsOverride')
  const initialRequests = page.count(endpoint)
  for (const character of 'study') await page.fill(keywords, character)
  await page.wait('Search matches the backend total', `${query('search', 'study')} && ${total(31)}`)
  assert.equal(page.count(endpoint), initialRequests + 1, 'Rapid typing sends one list request')
  console.log('PASS Initial list, 320 px layout, real Search and one request for a typing burst')

  await choose('mastery_level', 'learning')
  await page.wait('Mastery narrows search to 26', `${query('mastery_level', 'learning')} && ${total(26)}`)
  await choose('part_of_speech', 'noun')
  await page.wait('Both filters narrow search to 22', `${query('part_of_speech', 'noun')} && ${total(22)}`)
  const firstPage = await page.evaluate(titles)
  assert.equal(new Set(firstPage).size, 20)
  await page.click('.vocabulary-pagination a')
  await page.wait('Combined filters and total hold on page 2', `${query('page', '2')} && ${total(22)} && document.querySelectorAll('.vocabulary-entry').length === 2`)
  const secondPage = await page.evaluate(titles)
  assert.deepEqual(secondPage, ['study-02', 'study-01'])
  assert.ok(secondPage.every((word) => !firstPage.includes(word)))
  await page.call('Page.reload')
  await page.wait('Reload restores page 2 and every filter', `${query('page', '2')} && ${total(22)} && document.querySelector('input[name=search]').value === 'study' && document.querySelector('select[name=mastery_level]').value === 'learning' && document.querySelector('select[name=part_of_speech]').value === 'noun'`)
  await choose('part_of_speech', 'verb')
  await page.wait('Changing a filter resets the page', `${query('page', null)} && ${query('part_of_speech', 'verb')} && ${total(4)}`)
  await page.evaluate('history.back()')
  await page.wait('Back restores the previous filtered page', `${query('page', '2')} && ${query('part_of_speech', 'noun')} && ${total(22)}`)
  await page.evaluate('history.forward()')
  await page.wait('Forward restores the new filter', `${query('page', null)} && ${query('part_of_speech', 'verb')} && ${total(4)}`)
  console.log('PASS Combined filters, backend total, 20 + 2 pagination, reload and history restore')

  await reset()
  await choose('part_of_speech', 'adjective')
  await page.wait('Part of speech filter works independently', `${query('part_of_speech', 'adjective')} && ${total(4)}`)
  await reset()
  await choose('mastery_level', 'mastered')
  await page.wait('Mastery filter works independently', `${query('mastery_level', 'mastered')} && ${total(5)}`)
  await reset()
  await search('café & trà')
  await page.wait('Encoded query finds the backend translation', `${query('search', 'café & trà')} && ${total(1)}`)
  assert.deepEqual(await page.evaluate(titles), ['study-22'])
  assert.ok(await page.evaluate('document.querySelector(".vocabulary-entry").textContent.includes("This is an example.")'))
  await search('study-b-only')
  await page.wait('Account A cannot find the QA B word', `${query('search', 'study-b-only')} && ${total(0)} && document.querySelector('.learning-panel[role=status]')?.textContent.includes('Không tìm thấy')`)
  console.log('PASS Individual filters, encoded translation search and no matching results for account A')

  await reset()
  const delayed = await hold(page, `${endpoint}*search=study*`, 'Response')
  await search('study')
  assert.equal((await delayed()).responseStatusCode, 200)
  await search('review')
  await page.wait('Fresh query wins over the delayed response', `${query('search', 'review')} && ${total(4)}`)
  await page.call('Fetch.disable')
  assert.ok((await page.evaluate(titles)).every((word) => word.startsWith('review-')))
  await reset()
  page.on('Fetch.requestPaused', ({ requestId }) => {
    void page.call('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }).catch(() => {})
  })
  await page.call('Fetch.enable', { patterns: [{ urlPattern: `${origin}${endpoint}*search=review*`, requestStage: 'Request' }] })
  await search('review')
  await page.wait('Failed request shows an error and keeps the search', `${query('search', 'review')} && document.querySelector('.learning-state [role=alert]')?.textContent.includes('Không thể kết nối')`)
  await page.call('Fetch.disable')
  await page.click('.learning-state button')
  await page.wait('Retry loads the same filtered results', `${query('search', 'review')} && ${total(4)}`)
  console.log('PASS Stale response is discarded and a failed search can be retried with the same criteria')

  await page.click('.session-status button')
  await page.wait('Account A signed out', loginForm)
  await page.go('/vocabulary?search=study&mastery_level=learning&part_of_speech=noun')
  await page.wait('Protected filtered URL retained', 'history.state?.usr?.returnTo?.search.includes("mastery_level=learning")')
  await login(fixture.emailB)
  await page.wait('Account B has one matching result', total(1))
  assert.deepEqual(await page.evaluate(titles), ['study-b-only'])
  assert.equal(page.exceptions(), 0)
  console.log('PASS Account B sees its own matching term and none of account A’s results')
}
