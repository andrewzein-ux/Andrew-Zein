// Open-Meteo weather API — free, no key required
// Fetches current + 7-day hourly wind at Heathrow coordinates

const HEATHROW_LAT = 51.477;
const HEATHROW_LON = -0.454;

export interface WindReading {
  date: Date;
  windDirectionDeg: number;
  windSpeedKnots: number;
}

export interface WeatherData {
  current: WindReading;
  // Representative midday wind for each of the next 7 days
  forecast: WindReading[];
}

export async function fetchHeathrowWeather(): Promise<WeatherData> {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${HEATHROW_LAT}&longitude=${HEATHROW_LON}` +
    `&current=wind_speed_10m,wind_direction_10m` +
    `&hourly=wind_speed_10m,wind_direction_10m` +
    `&wind_speed_unit=kn` +
    `&timezone=Europe%2FLondon` +
    `&forecast_days=8`;

  const res = await fetch(url, { next: { revalidate: 1800 } });
  if (!res.ok) throw new Error(`Weather API error: ${res.status}`);
  const data = await res.json();

  const current: WindReading = {
    date: new Date(data.current.time),
    windDirectionDeg: data.current.wind_direction_10m,
    windSpeedKnots: data.current.wind_speed_10m,
  };

  // Build a forecast using the median wind across 09:00–15:00 for each future day
  const times: string[] = data.hourly.time;
  const speeds: number[] = data.hourly.wind_speed_10m;
  const dirs: number[] = data.hourly.wind_direction_10m;

  const dailyMap: Record<string, { dirs: number[]; speeds: number[] }> = {};
  times.forEach((t, i) => {
    const dt = new Date(t);
    const hour = dt.getHours();
    const day = t.slice(0, 10);
    if (hour >= 9 && hour <= 15) {
      if (!dailyMap[day]) dailyMap[day] = { dirs: [], speeds: [] };
      dailyMap[day].dirs.push(dirs[i]);
      dailyMap[day].speeds.push(speeds[i]);
    }
  });

  const today = current.date.toISOString().slice(0, 10);
  const forecast: WindReading[] = [];
  for (const day of Object.keys(dailyMap).sort()) {
    if (day === today) continue; // skip today, we use current
    const vals = dailyMap[day];
    const avgDir = circularMean(vals.dirs);
    const avgSpeed = vals.speeds.reduce((a: number, b: number) => a + b, 0) / vals.speeds.length;
    forecast.push({
      date: new Date(day + "T12:00:00"),
      windDirectionDeg: Math.round(avgDir),
      windSpeedKnots: Math.round(avgSpeed * 10) / 10,
    });
    if (forecast.length >= 6) break;
  }

  return { current, forecast };
}

// Circular mean for wind directions (handles 359°→1° wrap-around)
function circularMean(angles: number[]): number {
  const sinSum = angles.reduce((s, a) => s + Math.sin((a * Math.PI) / 180), 0);
  const cosSum = angles.reduce((s, a) => s + Math.cos((a * Math.PI) / 180), 0);
  const mean = (Math.atan2(sinSum, cosSum) * 180) / Math.PI;
  return (mean + 360) % 360;
}
