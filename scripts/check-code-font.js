// Open an article with code, then run:
// playwright-cli run-code --filename=scripts/check-code-font.js
async (page) => {
  await page.waitForLoadState('networkidle')
  const code = page.locator('.prose code')
  const count = await code.count()
  if (!await page.locator('.prose code[data-cached]').count()) {
    throw Error('No verified code font on this page')
  }

  for (let i = 0; i < count; i++) {
    const element = code.nth(i)
    if (!(await element.getAttribute('data-cached'))) continue
    const box = element.locator('..')
    await box.scrollIntoViewIfNeeded()
    const capture = async () => {
      await element.evaluate(async (node) => {
        const family = getComputedStyle(node).fontFamily.split(',')[0]
        const faces = await document.fonts.load('13px ' + family)
        if (!faces.length) throw Error('Missing font: ' + family)
        await document.fonts.ready
      })
      return box.screenshot({ animations: 'disabled' })
    }
    const cached = await capture()
    await element.evaluate((node) => node.removeAttribute('data-cached'))
    try {
      const original = await capture()
      if (!cached.equals(original)) throw Error(`Code rendering changed at index ${i}`)
    } finally {
      await element.evaluate((node) => node.setAttribute('data-cached', 'true'))
    }
  }
}
