export default async function handler(req, res) {
  const token = process.env.MAPILLARY_TOKEN
  if (!token) return res.status(503).json({ error: 'не задан ключ MAPILLARY_TOKEN в Vercel' })

  const w = Number(req.query.w), s = Number(req.query.s)
  const e = Number(req.query.e), n = Number(req.query.n)
  if (![w, s, e, n].every(Number.isFinite) || w >= e || s >= n || e - w > 1 || n - s > 1) {
    return res.status(400).json({ error: 'bad bbox' })
  }

  const u = new URL('https://graph.mapillary.com/images')
  u.search = new URLSearchParams({
    access_token: token,
    bbox: [w, s, e, n].join(','),
    fields: 'id,geometry,captured_at,compass_angle,creator',
    limit: '500',
  }).toString()

  try {
    const r = await fetch(u.href)
    const j = await r.json()
    if (!r.ok) return res.status(r.status).json({ error: j?.error?.message || 'HTTP ' + r.status })
    const features = (j.data || []).map((d) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: d.geometry.coordinates },
      properties: {
        id: d.id,
        captured: d.captured_at,
        track: d.compass_angle,
        creator: d.creator?.username || 'н/д',
      },
    }))
    res.setHeader('Cache-Control', 's-maxage=60')
    res.status(200).json({ features })
  } catch (err) {
    res.status(502).json({ error: String(err.message || err) })
  }
}
