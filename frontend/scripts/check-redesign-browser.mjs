import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { seed } from './check-learning-browser.mjs'

const widths = [375, 390, 768, 1024, 1440, 1920]
const screens = new Map([
  ['/', '.home-hero'],
  ['/dashboard', '.dashboard-overview'],
  ['/vocabulary', '.vocabulary-entry'],
  ['/goals', '.goals-progress progress'],
  ['/study-sessions', '.study-entry'],
  ['/profile', '.profile-settings__details'],
])

export async function checkRedesign({ page, instance }) {
  const fixture = seed(instance)
  const directory = new URL('../../docs/qa/ui-01/screenshots/', import.meta.url)

  async function go(path, ready) {
    await page.go(path)
    await page.wait(`Open ${path}`, `Boolean(document.querySelector(${JSON.stringify(ready)}))`)
  }

  function view(width) {
    return page.call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 1024 })
  }

  function reducedMotion(value) {
    return page.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] })
  }

  await page.call('Page.addScriptToEvaluateOnNewDocument', {
    source: `window.ui01LayoutShift = 0;
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.ui01LayoutShift += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });`,
  })

  async function capture(name) {
    if (process.env.QA_CAPTURE_UI01 !== '1') return
    await mkdir(directory, { recursive: true })
    const { data } = await page.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
    await writeFile(new URL(`${name}.png`, directory), Buffer.from(data, 'base64'))
  }

  await reducedMotion('reduce')
  await view(1440)
  await go('/', '.home-hero')
  await page.wait('Home image rendered', 'document.querySelector(".home-hero__art").naturalWidth > 0')
  assert.equal(await page.evaluate('document.querySelector(".home-hero__actions a").getAttribute("href")'), '/register')
  await capture('home-after-1440')
  const desktopShift = await page.evaluate('window.ui01LayoutShift')
  await view(390)
  await go('/', '.home-hero')
  await page.wait('Mobile Home image rendered', 'document.querySelector(".home-hero__art").naturalWidth > 0')
  await capture('home-after-390')
  const mobileShift = await page.evaluate('window.ui01LayoutShift')
  assert.ok(desktopShift <= 0.1 && mobileShift <= 0.1)
  console.log(`PASS Home load layout-shift sums at 1440/390px: ${desktopShift.toFixed(3)} / ${mobileShift.toFixed(3)}`)

  await go('/dashboard', '#login-email')
  await page.fill('#login-email', fixture.emailA)
  await page.fill('#login-password', fixture.password)
  await page.click('.login-form__submit')
  await page.wait('Dashboard after sign in', 'Boolean(document.querySelector(".dashboard-overview"))')

  for (const width of widths) {
    await view(width)
    for (const [path, ready] of screens) {
      await go(path, ready)
      assert.ok(await page.evaluate('innerWidth === ' + width + ' && document.documentElement.scrollWidth <= innerWidth'), `${path} at ${width}px`)
      assert.equal(await page.evaluate('document.querySelectorAll("main").length'), 1)
      assert.equal(await page.evaluate('document.querySelectorAll("h1").length'), 1)
    }
  }
  await go('/', '.home-hero')
  await page.wait('Home displays signed-in CTA', 'document.querySelector(".home-hero__actions a").pathname === "/dashboard"')
  console.log('PASS Six routes × six viewport widths and both Home CTA states')

  await view(1440)
  await go('/dashboard', '.dashboard-overview')
  assert.equal(await page.evaluate('getComputedStyle(document.querySelector(".tracker-banner")).animationDuration'), '0s')
  assert.equal(await page.evaluate('getComputedStyle(document.querySelector(".tracker-progress__value")).transitionDuration'), '0s')
  assert.equal(await page.evaluate('document.querySelector(".dashboard-metric-value__number").getAttribute("data-value")'), '25 phút')
  await page.evaluate('document.querySelector(".session-status strong").textContent = "Tài khoản QA"')
  await capture('dashboard-after-1440')
  await reducedMotion('no-preference')
  await go('/dashboard', '.dashboard-overview')
  assert.equal(await page.evaluate('getComputedStyle(document.querySelector(".tracker-banner")).animationDuration'), '0.28s')
  await page.wait('Dashboard count settles', 'document.querySelector(".dashboard-metric-value__number").getAttribute("data-value") === "25 phút"')
  console.log('PASS Reduced motion shows final values immediately and normal motion settles to API values')

  await go('/goals', '.goal-entry')
  await page.wait('Goals shares Dashboard progress', 'document.querySelector("#goal-progress")?.value === 62.5')
  await page.evaluate(`document.querySelector('.goals-filter [name=date_from]').value = ${JSON.stringify(fixture.dateA)}`)
  await page.click('.goals-filter button[type=submit]')
  await page.wait('Goal date filter applied', `new URLSearchParams(location.search).get('date_from') === ${JSON.stringify(fixture.dateA)}`)
  assert.ok(await page.evaluate('document.activeElement === document.querySelector(".goals-history-title")'))
  await go('/goals?date_from=' + fixture.dateA, '.goal-entry')
  assert.equal(await page.evaluate('document.querySelector(".goals-filter [name=date_from]").value'), fixture.dateA)

  await page.click('.goal-entry button:first-child')
  await page.wait('Goal editor open', 'Boolean(document.querySelector("dialog[open]"))')
  await page.evaluate('document.querySelector("dialog [name=target_minutes]").value = "20"')
  await page.click('dialog button[type=submit]')
  await page.wait('Goal reaches 100 percent after confirmed save', 'document.querySelector("#goal-progress")?.value === 100 && Boolean(document.querySelector(".goals-complete--celebrate"))')
  await go('/goals', '.goals-complete')
  assert.ok(await page.evaluate('!document.querySelector(".goals-complete--celebrate")'))
  console.log('PASS Goals persists the date filter and celebrates confirmed completion once')

  await go('/study-sessions', '.study-entry')
  await page.click('.study-entry button:first-child')
  await page.wait('Study editor open', 'Boolean(document.querySelector("dialog[open]"))')
  await page.fill('dialog [name=notes]', 'Luyện đọc QA UI01')
  await page.click('dialog button[type=submit]')
  await page.wait('Saved study notes', 'Boolean(document.querySelector(".study-entry__notes")?.textContent.includes("QA UI01"))')
  await page.fill('.study-filters [name=search]', 'QA UI01')
  await page.click('.study-filters button[type=submit]')
  await page.wait('Study search returns the saved note', 'new URLSearchParams(location.search).has("search") && document.querySelectorAll(".study-entry").length === 1 && document.querySelector(".study-entry__notes")?.textContent.includes("QA UI01")')
  await go('/study-sessions?search=' + encodeURIComponent('QA UI01'), '.study-entry')
  assert.equal(await page.evaluate('document.querySelectorAll(".study-entry").length'), 1)
  assert.equal(page.exceptions(), 0)
  console.log('PASS Study note search queries Django and survives reload')

  await view(390)
  await page.call('Page.navigate', { url: new URL('../../docs/design/ui-01-previews.html', import.meta.url).href })
  await page.wait('Design preview loaded', 'document.querySelectorAll(".preview").length === 3')
  assert.ok(await page.evaluate('innerWidth === 390 && document.documentElement.scrollWidth <= innerWidth'))
  assert.notEqual(await page.evaluate('getComputedStyle(document.querySelector(".hero")).backgroundImage'), 'none')
  await view(1440)
  await capture('future-previews-1440')
  console.log('PASS All three standalone previews render with the shared theme at 390px')
}
