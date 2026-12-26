import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { serialize } from 'next-mdx-remote/serialize'

const posts = 'app/blog/posts'
const manifest = 'node_modules/.cache/code-font.json'
const output = 'public/code-font.woff2'

// Collect only Markdown code, using the same parser as the article renderer.
const lines = new Set()
function collect(node) {
  if (node.type === 'code' || node.type === 'inlineCode') {
    for (const line of node.value.split('\n')) {
      if (line.trim()) lines.add(line)
    }
  }
  node.children?.forEach(collect)
}

async function prepare() {
  if (existsSync(posts)) {
    for (const file of readdirSync(posts).filter((name) => name.endsWith('.mdx'))) {
      await serialize(readFileSync(`${posts}/${file}`, 'utf8'), {
        parseFrontmatter: true,
        mdxOptions: { remarkPlugins: [() => collect] },
      })
    }
  }
  if (!lines.size) return

  mkdirSync('public', { recursive: true })
  const result = spawnSync('uv', ['run', '--script', 'scripts/code-font.py', output], {
    input: JSON.stringify([...lines]),
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'inherit'],
  })
  if (result.status !== 0) {
    console.warn('Code font cache unavailable. Using the original Geist Mono Highlight.')
    return
  }
  mkdirSync('node_modules/.cache', { recursive: true })
  writeFileSync(manifest, result.stdout)
}

// A build without posts or without uv must never serve a previous post's cache.
for (const file of [manifest, output]) {
  if (existsSync(file)) rmSync(file)
}
await prepare()
