// Heathrow flight path logic
// Runway coords (approximate WGS84 degrees, negative = West)
//   Northern runway: 27R/09L, centerline ~51.477°N
//   Southern runway: 27L/09R, centerline ~51.464°N
// Westerly ops (~70% of time): planes land heading west (runway 27), approach from east
// Easterly ops (~30% of time): planes land heading east (runway 09), approach from west

export type OperationsType = "westerly" | "easterly";
export type RunwayPosition = "north" | "south";

interface Corridor {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

// Approach corridors for arrivals only (±~2.5km either side of ILS centerline)
// Longitude range covers the approach path (arrivals only, not departures)
const ARRIVAL_CORRIDORS: Record<OperationsType, Record<RunwayPosition, Corridor>> = {
  westerly: {
    // 27R: northern runway, planes fly west from east London over the Thames
    north: { minLat: 51.454, maxLat: 51.500, minLon: -0.455, maxLon: 0.30 },
    // 27L: southern runway, slightly south of 27R track
    south: { minLat: 51.441, maxLat: 51.487, minLon: -0.455, maxLon: 0.30 },
  },
  easterly: {
    // 09L: northern runway eastward, approach from Windsor/Slough area (west of Heathrow)
    north: { minLat: 51.454, maxLat: 51.500, minLon: -1.10, maxLon: -0.435 },
    // 09R: southern runway eastward, approach from west
    south: { minLat: 51.441, maxLat: 51.487, minLon: -1.10, maxLon: -0.435 },
  },
};

export function isInArrivalCorridor(
  lat: number,
  lon: number,
  ops: OperationsType,
  runway: RunwayPosition
): boolean {
  const c = ARRIVAL_CORRIDORS[ops][runway];
  return lat >= c.minLat && lat <= c.maxLat && lon >= c.minLon && lon <= c.maxLon;
}

// Heathrow's runway alternation scheme:
//   Under westerly ops, one runway handles morning arrivals (06:00–15:00)
//   the other handles afternoon arrivals (15:00–23:00), swapping weekly.
//   The weekly pattern uses ISO week parity as an approximation — the official
//   calendar is published at heathrow.com/noise/runway-alternation.
export function getMorningArrivalRunway(date: Date): RunwayPosition {
  const isoWeek = getISOWeek(date);
  // Odd week → north runway has morning arrivals
  // Even week → south runway has morning arrivals
  return isoWeek % 2 === 1 ? "north" : "south";
}

// Changeover from morning to afternoon period is at 15:00 London time
export function getCurrentPeriod(date: Date): "morning" | "afternoon" | "night" {
  const londonHour = getLondonHour(date);
  if (londonHour < 6) return "night";
  if (londonHour < 15) return "morning";
  if (londonHour < 23) return "afternoon";
  return "night";
}

export interface PeriodStatus {
  period: "morning" | "afternoon";
  overhead: boolean;
  runway: RunwayPosition | null; // which runway's arrivals (if overhead)
  operationsType: OperationsType;
}

export interface DayForecast {
  date: Date;
  operationsType: OperationsType;
  morning: PeriodStatus;
  afternoon: PeriodStatus;
  windSpeedKnots: number;
  windDirectionDeg: number;
  isEstimated: boolean; // true if ops type is forecasted (not current)
}

export function computeDayForecast(
  lat: number,
  lon: number,
  date: Date,
  windDeg: number,
  windSpeedKnots: number,
  isEstimated: boolean,
  morningRunwayOverride?: RunwayPosition | null
): DayForecast {
  const ops = getOperationsType(windDeg, windSpeedKnots);
  const morningRunway = morningRunwayOverride ?? getMorningArrivalRunway(date);
  const afternoonRunway: RunwayPosition = morningRunway === "north" ? "south" : "north";

  function periodStatus(period: "morning" | "afternoon", runway: RunwayPosition): PeriodStatus {
    const overhead = isInArrivalCorridor(lat, lon, ops, runway);
    return { period, overhead, runway: overhead ? runway : null, operationsType: ops };
  }

  return {
    date,
    operationsType: ops,
    morning: periodStatus("morning", morningRunway),
    afternoon: periodStatus("afternoon", afternoonRunway),
    windSpeedKnots,
    windDirectionDeg: windDeg,
    isEstimated,
  };
}

// Wind direction (meteorological degrees) → operations type
// Westerly ops: wind from ~180°–360° and 0°–45° (tail/side wind from south/west/north)
// Easterly ops: wind from ~45°–180° (tail wind from east)
// Threshold: Heathrow prefers westerly ops; switches to easterly when wind > ~5kts from east
export function getOperationsType(windDeg: number, windSpeedKnots: number): OperationsType {
  if (windSpeedKnots < 3) return "westerly"; // calm, default to westerly
  const fromEast = windDeg >= 45 && windDeg <= 135;
  return fromEast ? "easterly" : "westerly";
}

// ISO week number (Monday-based)
function getISOWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

// Get the current hour in London local time (handles GMT/BST)
function getLondonHour(date: Date): number {
  const londonStr = date.toLocaleString("en-GB", { timeZone: "Europe/London", hour: "2-digit", hour12: false });
  return parseInt(londonStr, 10);
}

export function formatWindDirection(deg: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round(deg / 22.5) % 16];
}
