// After "playwright-cli open http://127.0.0.1:3000/", run
// playwright-cli run-code --filename=scripts/check-sounds.js
async (page) => {
  for (const blocked of [false, true]) {
    const tab = await page.context().newPage()
    try {
      await tab.emulateMedia({ reducedMotion: 'no-preference' })
      // Install before hydration so the idle task also sees the simulated policy.
      await tab.addInitScript((blocked) => {
        window.contexts = 0
        window.starts = 0
        window.AudioContext = class extends OfflineAudioContext {
          constructor() {
            super(1, 4800, 48000)
            window.contexts++
          }
          get state() { return blocked ? 'suspended' : 'running' }
          async resume() { blocked = false }
          createBufferSource() {
            window.starts++
            return super.createBufferSource()
          }
        }
      }, blocked)
      await tab.goto(page.url(), { waitUntil: 'networkidle' })
      const counts = await tab.evaluate(async () => {
        if (window.requestIdleCallback) {
          await new Promise((resolve) => requestIdleCallback(resolve))
          if (window.contexts !== 1 || window.starts !== 0) {
            throw Error('Expected one silent audio context before the first gesture')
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
          return window.starts
        }
        const first = hover('featured-link')
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
        return [first, hover('post-year') - first]
      })
      if (counts[0] !== (blocked ? 0 : 1) || counts[1] !== 2) {
        throw Error(`Unexpected slide/year sources (blocked=${blocked}): ${counts}`)
      }
    } finally {
      await tab.close()
    }
  }
}
