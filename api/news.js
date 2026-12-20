const FEEDS = {
  bbc: 'https://feeds.bbci.co.uk/news/world/rss.xml',
  bbcru: 'https://feeds.bbci.co.uk/russian/rss.xml',
  cnn: 'http://rss.cnn.com/rss/edition_world.rss',
  aljazeera: 'https://www.aljazeera.com/xml/rss/all.xml',
}

const decode = (s) => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'").replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const clean = (s) => decode(s).replace(/<[^>]+>/g, '').trim()
const tag = (b, n) => { const m = b.match(new RegExp('<' + n + '[^>]*>([\\s\\S]*?)</' + n + '>')); return m ? m[1] : '' }

function image(b) {
  const m = b.match(/<media:thumbnail[^>]*url="([^"]+)"/) ||
    b.match(/<media:content[^>]*url="([^"]+)"/) ||
    b.match(/<enclosure[^>]*url="([^"]+)"[^>]*type="image/)
  return m ? m[1].replace(/&amp;/g, '&') : ''
}

function parse(xml, origin) {
  const blocks = xml.match(/<item[ >][\s\S]*?<\/item>/g) || []
  return blocks.map((b) => ({
    title: clean(tag(b, 'title')),
    link: clean(tag(b, 'link')),
    date: clean(tag(b, 'pubDate')),
    source: clean(tag(b, 'source')) || origin,
    image: image(b),
  }))
}

function googleUrl(q, lang) {
  const loc = lang === 'en' ? 'hl=en-US&gl=US&ceid=US:en' : 'hl=ru&gl=RU&ceid=RU:ru'
  return q ? 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&' + loc
           : 'https://news.google.com/rss?' + loc
}

async function fetchItems(url, origin) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 OBSIDIAN' } })
    if (!r.ok) return []
    return parse(await r.text(), origin)
  } catch {
    return []
  }
}

export default async function handler(req, res) {
  const src = String(req.query.src || 'google')
  const q = String(req.query.q || '').slice(0, 100)
  const lang = String(req.query.lang || 'ru')

  let jobs
  if (src === 'all') {
    jobs = [
      fetchItems(googleUrl(q, lang), 'Google News'),
      fetchItems(FEEDS.bbc, 'BBC World'),
      fetchItems(FEEDS.bbcru, 'BBC Русская'),
      fetchItems(FEEDS.cnn, 'CNN'),
      fetchItems(FEEDS.aljazeera, 'Al Jazeera'),
    ]
  } else {
    const url = src === 'google' ? googleUrl(q, lang) : FEEDS[src]
    if (!url) return res.status(400).json({ error: 'unknown source' })
    jobs = [fetchItems(url, src)]
  }

  let items = (await Promise.all(jobs)).flat()

  // Для фильтра по месту берём слова длиннее 2 букв, без служебных
  const words = q.toLowerCase().split(/[\s,]+/).filter((w) => w.length > 2)
  if (src === 'all' && words.length) {
    const hit = items.filter((a) => words.some((w) => a.title.toLowerCase().includes(w)))
    if (hit.length >= 5) items = hit
  }

  const seen = new Set()
  items = items
    .filter((a) => a.title && !seen.has(a.title) && seen.add(a.title))
    .sort((a, b) => (+new Date(b.date) || 0) - (+new Date(a.date) || 0))
    .slice(0, 30)

  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600')
  res.status(200).json({ source: src, items })
}
