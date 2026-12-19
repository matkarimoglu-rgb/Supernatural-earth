const yt = (id) => 'https://www.youtube.com/feeds/videos.xml?channel_id=' + id

const FEEDS = {
  bbc: 'https://feeds.bbci.co.uk/news/world/rss.xml',
  bbcru: 'https://feeds.bbci.co.uk/russian/rss.xml',
  cnn: 'http://rss.cnn.com/rss/edition_world.rss',
  aljazeera: 'https://www.aljazeera.com/xml/rss/all.xml',
  ytbbc: yt('UC16niRr50-MSBwiO3YDb3RA'),
  ytaj: yt('UCNye-wNBqNL5ZzHSJj3l8Bg'),
  ytdw: yt('UCknLrEdhRCp1aegoMqRaCZg'),
  ytcnn: yt('UCupvZG-5ko_eiXAupbDfxWw'),
  ytsky: yt('UCoMdktPbSTixAyNGwb-UYkQ'),
}

function decode(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function clean(s) {
  return decode(s).replace(/<[^>]+>/g, '').trim()
}

function tag(block, name) {
  const m = block.match(new RegExp('<' + name + '[^>]*>([\\s\\S]*?)</' + name + '>'))
  return m ? m[1] : ''
}

function image(b) {
  let m =
    b.match(/<media:thumbnail[^>]*url="([^"]+)"/) ||
    b.match(/<media:content[^>]*medium="image"[^>]*url="([^"]+)"/) ||
    b.match(/<media:content[^>]*url="([^"]+)"[^>]*medium="image"/) ||
    b.match(/<enclosure[^>]*url="([^"]+)"[^>]*type="image/)
  if (!m) m = decode(b).match(/<img[^>]+src="([^"]+)"/)
  return m ? m[1].replace(/&amp;/g, '&') : ''
}

function link(b) {
  const a = b.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/) || b.match(/<link[^>]*href="([^"]+)"/)
  return a ? a[1] : clean(tag(b, 'link'))
}

function parse(xml) {
  const blocks = xml.match(/<item[ >][\s\S]*?<\/item>/g) || xml.match(/<entry[ >][\s\S]*?<\/entry>/g) || []
  return blocks.map((b) => ({
    title: clean(tag(b, 'title')),
    link: link(b),
    date: clean(tag(b, 'pubDate') || tag(b, 'published')),
    source: clean(tag(b, 'source')),
    image: image(b),
  }))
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
    res.status(200).json({ source: src, kind: src.startsWith('yt') ? 'video' : 'news', items })
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) })
  }
}
