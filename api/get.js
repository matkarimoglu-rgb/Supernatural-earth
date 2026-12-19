const ALLOW = [
  'opensky-network.org',
  'api.gdeltproject.org',
  'earthquake.usgs.gov',
  'eonet.gsfc.nasa.gov',
  'meri.digitraffic.fi',
  'rata.digitraffic.fi',
]

export default async function handler(req, res) {
  let u
  try {
    u = new URL(String(req.query.url || ''))
  } catch {
    return res.status(400).json({ error: 'bad url' })
  }
  const ok = ALLOW.some((h) => u.hostname === h || u.hostname.endsWith('.' + h))
  if (u.protocol !== 'https:' || !ok) return res.status(403).json({ error: 'host not allowed' })
  try {
    const r = await fetch(u.href, { headers: { 'User-Agent': 'OBSIDIAN/0.1' } })
    const text = await r.text()
    const left = r.headers.get('x-rate-limit-remaining')
    if (left) res.setHeader('x-rate-limit-remaining', left)
    res.setHeader('Content-Type', r.headers.get('content-type') || 'application/json')
    res.setHeader('Cache-Control', 's-maxage=10')
    res.status(r.status).send(text)
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) })
  }
}
