import { mkdir, writeFile } from 'node:fs/promises'

// Only the QA scripts supply the folder and image names. Do not capture account emails.
export async function captureQA(page, task, name, { fullPage = true, blur = false } = {}) {
  const directory = new URL(`../../docs/qa/${task}/screenshots/`, import.meta.url)
  await mkdir(directory, { recursive: true })
  await page.evaluate(`document.querySelector('.session-status strong').textContent = 'Tài khoản QA';
    if (${blur}) document.activeElement.blur();
    window.scrollTo(0, 0);
    Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity)
      .map(animation => animation.finished.catch(() => {})))`)
  if (await page.evaluate("document.body.innerText.includes('@')")) throw new Error('Possible email in QA screenshot')
  const { data } = await page.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: fullPage })
  await writeFile(new URL(`${name}.png`, directory), Buffer.from(data, 'base64'))
}
