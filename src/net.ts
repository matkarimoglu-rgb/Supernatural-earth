const HOSTS = [
  'opensky-network.org', 'api.gdeltproject.org', 'earthquake.usgs.gov', 'eonet.gsfc.nasa.gov',
  'meri.digitraffic.fi', 'rata.digitraffic.fi', 'celestrak.org', 'api.adsb.lol', 'api.adsbdb.com',
  'api.planespotters.net',
]

const orig = window.fetch.bind(window)

window.fetch = async (input: any, init?: any) => {
  try {
    return await orig(input, init)
  } catch (e) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url || ''
    let host = ''
    try { host = new URL(url).hostname } catch {}
    if (HOSTS.some((h) => host === h || host.endsWith('.' + h))) {
      return orig('/api/get?url=' + encodeURIComponent(url), init)
    }
    throw e
  }
}
