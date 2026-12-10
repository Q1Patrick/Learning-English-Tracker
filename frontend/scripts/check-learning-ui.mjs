import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { seed } from './check-learning-browser.mjs'

const screenshotDir = new URL('../../docs/qa/fe-04.8/screenshots/', import.meta.url)
const loginForm = 'location.pathname === "/login" && Boolean(document.querySelector("#login-email"))'
const modal = 'dialog[open]'
const submit = `${modal} button[type=submit]`
const sidebar = (route) => `#app-sidebar a[href="${route}"]`
const screens = [
  { route: '/dashboard', endpoint: '/api/v1/statistic/dashboard/', ready: '.dashboard-overview' },
  { route: '/vocabulary', endpoint: '/api/v1/vocabulary/*', ready: '.vocabulary-entry', add: '.vocabulary-toolbar button', edit: '.vocabulary-entry button:first-child', remove: '.vocabulary-entry button:last-child' },
  { route: '/goals', endpoint: '/api/v1/goals/*', ready: '.goal-entry', add: '.goals-actions button', edit: '.goal-entry button:first-child', remove: '.goal-entry button:last-child' },
  { route: '/study-sessions', endpoint: '/api/v1/study-sessions/*', ready: '.study-entry', add: '.study-filters + .study-actions button', edit: '.study-entry button:first-child', remove: '.study-entry button:last-child' },
]

export async function checkLearningUi({ page, hold, instance }) {
  const fixture = seed(instance)

  async function capture(name) {
    if (process.env.QA_CAPTURE_FE048 !== '1') return
    const { data } = await page.call('Page.captureScreenshot', { format: 'png' })
    await mkdir(screenshotDir, { recursive: true })
    await writeFile(new URL(`${name}.png`, screenshotDir), Buffer.from(data, 'base64'))
  }

  async function login(email) {
    await page.wait('Login form', loginForm)
    await page.fill('#login-email', email)
    await page.fill('#login-password', fixture.password)
    await page.click('.login-form__submit')
  }

  async function view(width) {
    await page.call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 1024 })
    await page.wait('Requested viewport width', `innerWidth === ${width}`)
  }

  async function key(key, virtualCode) {
    const input = { key, code: key, windowsVirtualKeyCode: virtualCode }
    await page.call('Input.dispatchKeyEvent', { ...input, type: 'keyDown', ...(key === 'Enter' && { text: '\r' }) })
    await page.call('Input.dispatchKeyEvent', { ...input, type: 'keyUp' })
  }

  async function navigate(screen, viaSidebar = false) {
    if (viaSidebar) await page.click(sidebar(screen.route))
    else await page.go(screen.route)
    await page.wait(`Open ${screen.route}`, `location.pathname === '${screen.route}' && Boolean(document.querySelector('${screen.ready}'))`)
  }

  async function activate(selector) {
    assert.ok(await page.evaluate(`(() => {
      const control = document.querySelector(${JSON.stringify(selector)});
      control.focus();
      return document.activeElement === control;
    })()`), `${selector} receives focus before Enter`)
    await key('Enter', 13)
  }

  async function openModal(selector) {
    await activate(selector)
    await page.wait(`Modal opens by keyboard from ${selector}`, 'Boolean(document.querySelector("dialog[open]"))')
    assert.ok(await page.evaluate(`(() => {
      const dialog = document.querySelector('dialog[open]');
      const title = document.getElementById(dialog.getAttribute('aria-labelledby'));
      return Boolean(title?.textContent.trim()) && dialog.contains(document.activeElement)
        && dialog.scrollWidth <= dialog.clientWidth
        && Array.from(dialog.querySelectorAll('input, select, textarea')).every(control => control.labels.length > 0);
    })()`))
  }

  async function focusRestored(selector) {
    await page.wait('Modal closes', '!document.querySelector("dialog[open]")')
    return page.evaluate(`new Promise(resolve => requestAnimationFrame(() => resolve(document.activeElement === document.querySelector(${JSON.stringify(selector)}))))`)
  }

  await page.go('/dashboard')
  await login(fixture.emailA)
  await page.wait('A dashboard', 'Boolean(document.querySelector(".dashboard-overview"))')
  for (const width of [1440, 768, 375]) {
    await view(width)
    for (const screen of screens) {
      await navigate(screen)
      assert.ok(await page.evaluate('document.documentElement.scrollWidth <= innerWidth'), `${screen.route} at ${width} px`)
      if (screen.route === '/dashboard') await capture(`dashboard-${width}`)
      if (!screen.add) continue
      for (const trigger of [screen.add, screen.edit, screen.remove]) {
        await openModal(trigger)
        if (width === 375 && trigger === screen.remove && screen.route === '/study-sessions') await capture('confirm-delete-375')
        await key('Escape', 27)
        assert.ok(await focusRestored(trigger), `Escape restores focus to ${trigger} at ${width} px`)
        if (width === 375) {
          await openModal(trigger)
          await activate(`${modal} button[type=button]`)
          assert.ok(await focusRestored(trigger), `Cancel restores focus to ${trigger} at ${width} px`)
        }
      }
    }
  }
  console.log('PASS Four screens and all nine editor modes fit 375, 768 and 1440 px; keyboard opens and dismisses the modals')
  console.log('PASS Focus returns to the modal trigger in all 27 Escape and 9 Cancel checks')

  await navigate(screens[1])
  await page.evaluate('document.activeElement.blur()')
  await key('Tab', 9)
  assert.ok(await page.evaluate(`document.activeElement.matches('.skip-link:focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none'`))
  await key('Enter', 13)
  assert.equal(await page.evaluate('document.activeElement.id'), 'main-content')
  await activate('button[aria-controls=app-sidebar]')
  await page.wait('Mobile menu focuses active route', 'document.activeElement.matches("#app-sidebar [aria-current=page]")')
  await key('Escape', 27)
  await page.wait('Menu closes and restores focus on Escape', 'document.activeElement.matches("button[aria-controls=app-sidebar][aria-expanded=false]")')
  console.log('PASS Visible keyboard focus, skip link and mobile menu navigation')

  await view(768)
  await openModal(screens[1].add)
  await activate(submit)
  await page.wait('Required Vocabulary field error is focused', 'document.activeElement.id === "vocabulary-edit-word" && Boolean(document.querySelector("#vocabulary-edit-word-error"))')
  await page.evaluate('document.querySelector("#vocabulary-edit-word").value = "sample-21"; document.querySelector("#vocabulary-edit-meaning").value = "QA validation"')
  const invalidPost = page.count('/api/v1/vocabulary/', 'POST')
  await activate(submit)
  await page.wait('Django rejects the duplicate and preserves the draft', 'document.querySelector("#vocabulary-edit-word-error")?.textContent.includes("đã có") && document.querySelector("#vocabulary-edit-meaning").value === "QA validation"')
  assert.equal(page.count('/api/v1/vocabulary/', 'POST'), invalidPost + 1)
  assert.equal(await page.evaluate('document.querySelector("#vocabulary-edit-word").getAttribute("aria-describedby")'), 'vocabulary-edit-word-error')
  await capture('vocabulary-validation-768')

  const pending = await hold(page, '/api/v1/vocabulary/', 'Response')
  const before = page.count('/api/v1/vocabulary/', 'POST')
  await page.evaluate('document.querySelector("#vocabulary-edit-word").value = "qa-ui-keyboard"; const form = document.querySelector("dialog form"); form.requestSubmit(); form.requestSubmit()')
  assert.equal((await pending()).responseStatusCode, 201)
  assert.ok(await page.evaluate('document.querySelector("dialog form").getAttribute("aria-busy") === "true" && document.querySelector("dialog button[type=submit]").disabled && document.querySelector("dialog button[type=button]").disabled'))
  await key('Escape', 27)
  assert.ok(await page.evaluate('Boolean(document.querySelector("dialog[open]"))'), 'Escape leaves a pending write open')
  assert.equal(page.count('/api/v1/vocabulary/', 'POST'), before + 1)
  await capture('vocabulary-saving-768')
  await page.call('Fetch.disable')
  await page.wait('Successful write closes editor and shows feedback', '!document.querySelector("dialog") && document.querySelector(".vocabulary-toolbar [role=status]")?.textContent === "Đã lưu từ."')
  console.log('PASS Client and Django validation, field accessibility, pending state and one POST for a double submit')

  await view(1440)
  for (const screen of screens) {
    const alternate = screen.route === '/dashboard' ? screens[1] : screens[0]
    await navigate(alternate, true)
    const loading = await hold(page, screen.endpoint, 'Request')
    await page.click(sidebar(screen.route))
    const { requestId } = await loading()
    await page.wait('Initial loading status', `document.querySelector('.learning-page [role=status]')?.textContent.includes('Đang tải') && !document.querySelector('${screen.ready}')`)
    if (screen.route === '/dashboard') await capture('dashboard-loading-1440')
    await page.call('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' })
    await page.wait('Useful error without fabricated data', `document.querySelector('.learning-state [role=alert]')?.textContent.includes('Không thể kết nối') && !document.querySelector('${screen.ready}')`)
    if (screen.route === '/dashboard') await capture('dashboard-error-1440')
    await page.call('Fetch.disable')
    await activate('.learning-state button')
    await page.wait('Retry renders server data', `Boolean(document.querySelector('${screen.ready}'))`)
  }
  console.log('PASS Loading, connection failure and recovery in Dashboard, Vocabulary, Goals and Study Sessions')

  await page.click('.session-status button')
  await page.wait('A signs out', loginForm)
  await page.go('/dashboard')
  await login(fixture.emailB)
  await page.wait('B has empty Dashboard', 'document.querySelector(".dashboard-activity [role=status]")?.textContent.includes("chưa có buổi học")')
  for (const [route, text] of [['/vocabulary', 'chưa có từ vựng'], ['/goals', 'chưa có mục tiêu'], ['/study-sessions', 'chưa ghi buổi học']]) {
    await page.click(sidebar(route))
    await page.wait(`B has no records in ${route}`, `document.querySelector('.learning-panel[role=status]')?.textContent.includes(${JSON.stringify(text)})`)
  }
  await view(375)
  await capture('study-sessions-empty-375')
  await page.call('Network.deleteCookies', { name: 'let_sessionid', url: await page.evaluate('location.origin') })
  await page.call('Page.reload')
  await page.wait('Missing session returns to Login and clears private UI', `(${loginForm}) && !document.querySelector('.study-list')`)
  await capture('session-required-375')
  assert.equal(page.exceptions(), 0)
  console.log('PASS Empty account states and recovery to Login when its session is gone')
}
