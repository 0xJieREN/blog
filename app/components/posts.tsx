import Link from 'next/link'
import { getBlogPosts } from 'app/blog/utils'

function toDate(date: string) {
  return new Date(date.includes('T') ? date : `${date}T00:00:00`)
}

function formatMonthDay(date: Date) {
  let month = String(date.getMonth() + 1).padStart(2, '0')
  let day = String(date.getDate()).padStart(2, '0')
  return `${month}.${day}`
}

function formatFullDate(date: Date) {
  return `${date.getFullYear()}.${formatMonthDay(date)}`
}

function getSortedPosts(limit?: number) {
  return getBlogPosts()
    .map((post) => ({ ...post, date: toDate(post.metadata.publishedAt) }))
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, limit)
}

function EmptyPosts() {
  return (
    <p className="post-empty">
      这里暂时还是空的。第一篇文章正在整理，很快会有一些认真写下的东西。
    </p>
  )
}

// Homepage list: a few recent posts, one line each. Summaries stay on the
// post pages and in link previews.
export function FeaturedPosts({ limit }: { limit: number }) {
  let posts = getSortedPosts(limit)

  if (posts.length === 0) {
    return <EmptyPosts />
  }

  return (
    <ul className="featured-list">
      {posts.map((post) => (
        <li key={post.slug}>
          <Link className="featured-link" href={`/blog/${post.slug}`}>
            <span className="featured-title">{post.metadata.title}</span>
            <time dateTime={post.metadata.publishedAt}>
              {formatFullDate(post.date)}
            </time>
          </Link>
        </li>
      ))}
    </ul>
  )
}

// Archive list: every post, grouped by year, title and date only.
export function BlogPosts() {
  let posts = getSortedPosts()

  if (posts.length === 0) {
    return <EmptyPosts />
  }

  let years = new Map<number, typeof posts>()
  for (let post of posts) {
    let year = post.date.getFullYear()
    let group = years.get(year)
    if (group) group.push(post)
    else years.set(year, [post])
  }

  return (
    <div className="post-list">
      {Array.from(years, ([year, entries]) => (
        <div className="post-group" key={year}>
          <span className="post-year">{year}</span>
          <ul>
            {entries.map((post) => (
              <li key={post.slug}>
                <Link className="post-link" href={`/blog/${post.slug}`}>
                  <span className="post-title">{post.metadata.title}</span>
                  <time dateTime={post.metadata.publishedAt}>
                    {formatMonthDay(post.date)}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
