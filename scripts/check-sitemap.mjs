// node scripts/check-sitemap.mjs <public origin> [local server origin]
import assert from 'node:assert/strict'

const origin = new URL(process.argv[2]).origin
const server = process.argv[3] || origin

async function read(path) {
  const response = await fetch(new URL(path, server))
  assert.equal(response.status, 200, path)
  return response.text()
}

const xml = await read('/sitemap.xml')
const urls = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), ([, url]) => new URL(url))
assert.ok(urls.some((url) => url.pathname === '/'), 'Missing homepage')
for (const url of urls) assert.equal(url.origin, origin, url.href)

const robots = await read('/robots.txt')
assert.equal(robots.match(/^Sitemap: (.+)$/m)?.[1], `${origin}/sitemap.xml`)
