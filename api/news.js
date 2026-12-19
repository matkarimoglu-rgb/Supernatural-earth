const FEEDS = {
  bbc: 'https://feeds.bbci.co.uk/news/world/rss.xml',
  bbcru: 'https://feeds.bbci.co.uk/russian/rss.xml',
  cnn: 'http://rss.cnn.com/rss/edition_world.rss',
  aljazeera: 'https://www.aljazeera.com/xml/rss/all.xml',
}

function clean(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim()
}

function tag(block, name) {
  const m = block.match(new RegExp('<' + name + '[^>]*>([\\s\\S]*?)</' + name + '>'))
  return m ? m[1] : ''
}

function parse(xml) {
  const out = []
  for (const block of xml.match(/<item[ >][\s\S]*?<\/item>/g) || []) {
    out.push({
      title: clean(tag(block, 'title')),
      link: clean(tag(block, 'link')),
      date: clean(tag(block, 'pubDate')),
      source: clean(tag(block, 'source')),
    })
  }
  return out
}

function googleUrl(q, lang) {
  const loc = lang === 'en' ? 'hl=en-US&gl=US&ceid=US:en' : 'hl=ru&gl=RU&ceid=RU:ru'
  return q
    ? 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&' + loc
    : 'https://news.google.com/rss?' + loc
}

export default async function handler(req, res) {
  const src = String(req.query.src || 'google')
  const q = String(req.query.q || '').slice(0, 100)
  const lang = String(req.query.lang || 'ru')
  const url = src === 'google' ? googleUrl(q, lang) : FEEDS[src]
  if (!url) return res.status(400).json({ error: 'unknown source' })
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 OBSIDIAN' } })
    if (!r.ok) throw new Error('HTTP ' + r.status)
    const items = parse(await r.text()).slice(0, 25)
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600')
    res.status(200).json({ source: src, items })
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) })
  }
}
