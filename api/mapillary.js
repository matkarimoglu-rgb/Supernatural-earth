export default async function handler(req, res) {
  const token = process.env.MAPILLARY_TOKEN
  if (!token) {
    res.status(500).json({ error: 'MAPILLARY_TOKEN не задан в Vercel' })
    return
  }

  const { bbox, pano } = req.query
  if (!bbox) {
    res.status(400).json({ error: 'нужен параметр bbox' })
    return
  }

  const [w, s, e, n] = String(bbox).split(',').map(Number)
  const area = Math.abs(e - w) * Math.abs(n - s)
  if (!(area > 0) || area > 0.25) {
    res.status(400).json({ error: 'область слишком большая, приблизьте карту' })
    return
  }

  const fields = 'id,captured_at,computed_compass_angle,creator_username,is_pano,geometry'
  const panoFilter = pano === '1' ? '&is_pano=true' : ''
  const url =
    `https://graph.mapillary.com/images?access_token=${encodeURIComponent(token)}` +
    `&bbox=${w},${s},${e},${n}&fields=${fields}&limit=200${panoFilter}`

  try {
    const r = await fetch(url)
    if (!r.ok) {
      res.status(r.status).json({ error: 'Mapillary HTTP ' + r.status })
      return
    }
    const j = await r.json()
    const features = (j.data || [])
      .filter((x) => x.geometry?.coordinates)
      .map((x) => ({
        type: 'Feature',
        geometry: x.geometry,
        properties: {
          id: x.id,
          captured: x.captured_at,
          track: x.computed_compass_angle,
          creator: x.creator_username,
          pano: !!x.is_pano,
        },
      }))
    res.setHeader('Cache-Control', 's-maxage=300')
    res.status(200).json({ type: 'FeatureCollection', features })
  } catch (err) {
    res.status(502).json({ error: 'Mapillary недоступен: ' + err.message })
  }
}
