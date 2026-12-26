export default async function handler(req, res) {
  const token = process.env.MAPILLARY_TOKEN
  if (!token) {
    res.status(500).json({ error: 'MAPILLARY_TOKEN не задан в Vercel' })
    return
  }

  const { bbox, pano, seq } = req.query
  const fields = 'id,captured_at,computed_compass_angle,creator_username,is_pano,geometry,thumb_1024_url,sequence'
  const base = `https://graph.mapillary.com/images?access_token=${encodeURIComponent(token)}&fields=${fields}`

  let url
  if (seq) {
    // Все кадры одной последовательности (одна улица), для просмотра «проезда»
    url = `${base}&sequence_ids=${encodeURIComponent(String(seq))}&limit=500`
  } else {
    if (!bbox) {
      res.status(400).json({ error: 'нужен параметр bbox или seq' })
      return
    }
    const [w, s, e, n] = String(bbox).split(',').map(Number)
    const area = Math.abs(e - w) * Math.abs(n - s)
    if (!(area > 0) || area > 0.25) {
      res.status(400).json({ error: 'область слишком большая, приблизьте карту' })
      return
    }
    url = `${base}&bbox=${w},${s},${e},${n}&limit=200`
  }

  try {
    const r = await fetch(url)
    if (!r.ok) {
      res.status(r.status).json({ error: 'Mapillary HTTP ' + r.status })
      return
    }
    const j = await r.json()
    let items = (j.data || []).filter((x) => x.geometry?.coordinates)
    if (!seq && pano === '1') items = items.filter((x) => x.is_pano)
    if (seq) items.sort((a, b) => String(a.captured_at).localeCompare(String(b.captured_at)))

    const features = items.map((x) => ({
      type: 'Feature',
      geometry: x.geometry,
      properties: {
        id: x.id,
        captured: x.captured_at,
        track: x.computed_compass_angle,
        creator: x.creator_username,
        pano: !!x.is_pano,
        thumb: x.thumb_1024_url || '',
        sequence: x.sequence || '',
      },
    }))
    if (!seq) res.setHeader('Cache-Control', 's-maxage=300')
    res.status(200).json({ type: 'FeatureCollection', features })
  } catch (err) {
    res.status(502).json({ error: 'Mapillary недоступен: ' + err.message })
  }
}
