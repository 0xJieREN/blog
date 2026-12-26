// After "playwright-cli open http://127.0.0.1:3000/", run
// playwright-cli run-code --filename=scripts/check-sounds.js
async (page) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  for (const blocked of [false, true]) {
    await page.reload()
    await page.waitForLoadState('networkidle')
    const counts = await page.evaluate((blocked) => {
      // Keep the real audio graph but control the browser's autoplay decision.
      let starts = 0
      window.AudioContext = class extends OfflineAudioContext {
        constructor() { super(1, 4800, 48000) }
        get state() { return blocked ? 'suspended' : 'running' }
        async resume() { blocked = false }
        createBufferSource() {
          starts++
          return super.createBufferSource()
        }
      }

      // Work on a clean checkout with no posts.
      function hover(className) {
        const row = document.createElement('div')
        row.className = className
        document.body.append(row)
        row.dispatchEvent(new PointerEvent('pointerover', {
          bubbles: true, pointerType: 'mouse',
        }))
        row.remove()
        return starts
      }
      const first = hover('featured-link')
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      return [first, hover('post-year') - first]
    }, blocked)
    if (counts[0] !== (blocked ? 0 : 1) || counts[1] !== 2) {
      throw Error(`Unexpected slide/year sources (blocked=${blocked}): ${counts}`)
    }
  }
  await page.reload()
}
