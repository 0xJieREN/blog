// After "playwright-cli open http://127.0.0.1:3000/", run
// playwright-cli run-code --filename=scripts/check-mobile.js
async (page) => {
  await page.setViewportSize({ width: 390, height: 740 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto(new URL('/', page.url()).href)
  await page.waitForLoadState('networkidle')

  const problems = []
  // A second tap must reach the live link before the first transition ends.
  const language = page.locator('.site-nav a[lang]')
  await language.click()
  const hit = await page.waitForFunction(() => {
    if (document.querySelector('.identity').textContent !== 'Jared') return
    if (!document.getAnimations().some((a) => a.animationName === 'page-out')) return
    const link = document.querySelector('.site-nav a[lang]')
    const rect = link.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    return { x, y, clickable: link.contains(document.elementFromPoint(x, y)) }
  }, null, { timeout: 3000 })
  const { x, y, clickable } = await hit.jsonValue()
  if (!clickable) throw Error('Transition blocked the language switch')
  await page.mouse.click(x, y)
  await page.waitForFunction(() => document.querySelector('.identity').textContent === '愚人节',
    null, { timeout: 3000 })
  await page.waitForFunction(() => !document.getAnimations().some((a) =>
    a.animationName === 'page-out' || a.transitionProperty === 'opacity'))

  // Exercise article styles and a scrolled navigation even without local posts.
  const { overflow, gaps } = await page.evaluate(() => {
    const article = document.createElement('article')
    article.className = 'prose'
    article.style.minHeight = '150vh'
    const paragraph = document.createElement('p')
    paragraph.textContent = '这段中文用来检查手机正文的右侧边距。'.repeat(4)
    const link = document.createElement('a')
    link.textContent = link.href = 'https://example.com/' + 'a'.repeat(120)
    article.append(paragraph, link)
    document.querySelector('.section-label').before(article)
    const range = document.createRange()
    range.selectNodeContents(paragraph)
    const right = article.getBoundingClientRect().right
    const gaps = Array.from(range.getClientRects(), (line) => right - line.right)
    return {
      overflow: document.documentElement.scrollWidth > innerWidth,
      gaps: gaps.slice(0, -1),
    }
  })
  if (!gaps.length || gaps.some((gap) => Math.abs(gap) > 2)) {
    problems.push(`Uneven paragraph edges: ${gaps}`)
  }

  const archive = page.locator('.section-label a')
  await archive.scrollIntoViewIfNeeded()
  await archive.click()
  const result = await page.waitForFunction(() => {
    const animations = document.getAnimations()
    if (!animations.some((a) => a.animationName === 'page-out')) return
    const main = document.querySelector('.site-main')
    const link = main.querySelector('a')
    if (link) {
      const rect = link.getBoundingClientRect()
      const target = document.elementFromPoint(rect.left + 8, rect.top + rect.height / 2)
      if (!link.contains(target)) return 'blocked'
    }
    const moving = animations.some((a) => {
      if (!a.animationName?.includes('view-transition-group')) return false
      const [start, end] = a.effect.getKeyframes()
      return start.transform !== end.transform || start.height !== end.height
    })
    return moving ? 'moving' : 'still'
  }, null, { timeout: 3000 })
  const transition = await result.jsonValue()
  if (overflow) problems.push('Long link overflow')
  if (transition === 'blocked') problems.push('Transition blocked the article list')
  if (transition === 'moving') problems.push('Page moved during navigation')
  if (problems.length) throw Error(problems.join('\n'))
}
