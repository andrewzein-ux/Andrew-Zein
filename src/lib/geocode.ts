// Nominatim geocoding — free, no key required (OpenStreetMap)
// Rate limit: 1 request/second; suitable for user-initiated searches

export interface GeoLocation {
  lat: number;
  lon: number;
  displayName: string;
}

export async function geocodeAddress(query: string): Promise<GeoLocation | null> {
  const url =
    `https://nominatim.openstreetmap.org/search` +
    `?q=${encodeURIComponent(query)}` +
    `&format=json&limit=1&countrycodes=gb`;

  const res = await fetch(url, {
    headers: { "Accept-Language": "en", "User-Agent": "HeathrowFlightTracker/1.0" },
  });
  if (!res.ok) return null;
  const results = await res.json();
  if (!results.length) return null;

  return {
    lat: parseFloat(results[0].lat),
    lon: parseFloat(results[0].lon),
    displayName: results[0].display_name,
  };
}
