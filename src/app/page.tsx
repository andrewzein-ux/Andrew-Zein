"use client";

import { useState, useEffect, useCallback } from "react";
import { geocodeAddress, type GeoLocation } from "@/lib/geocode";
import { fetchHeathrowWeather, type WeatherData } from "@/lib/weather";
import { computeDayForecast, formatWindDirection, type DayForecast } from "@/lib/heathrow";

const DEFAULT_ADDRESS = "Thames View, Chiswick Mall, London W4 2PJ";

export default function Home() {
  const [addressInput, setAddressInput] = useState(DEFAULT_ADDRESS);
  const [location, setLocation] = useState<GeoLocation | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [forecasts, setForecasts] = useState<DayForecast[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualOpsOverride, setManualOpsOverride] = useState<"westerly" | "easterly" | null>(null);
  const [morningRunwayOverride, setMorningRunwayOverride] = useState<"north" | "south" | null>(null);

  // Recompute forecasts whenever location, weather, or overrides change
  useEffect(() => {
    if (!location || !weather) return;
    const now = new Date();
    const windDegFor = (deg: number) =>
      manualOpsOverride ? (manualOpsOverride === "westerly" ? 270 : 90) : deg;

    const todayForecast = computeDayForecast(
      location.lat,
      location.lon,
      now,
      windDegFor(weather.current.windDirectionDeg),
      weather.current.windSpeedKnots,
      false,
      morningRunwayOverride
    );
    const futureDays = weather.forecast.map((day) =>
      computeDayForecast(
        location.lat,
        location.lon,
        day.date,
        windDegFor(day.windDirectionDeg),
        day.windSpeedKnots,
        true,
        morningRunwayOverride
      )
    );
    setForecasts([todayForecast, ...futureDays]);
  }, [location, weather, manualOpsOverride, morningRunwayOverride]);

  const fetchWeatherAndGeo = useCallback(async (address: string) => {
    setLoading(true);
    setError(null);
    try {
      const [geo, wx] = await Promise.all([geocodeAddress(address), fetchHeathrowWeather()]);
      if (!geo) {
        setError("Address not found. Try a UK postcode like W4 2PJ.");
        setLoading(false);
        return;
      }
      setLocation(geo);
      setWeather(wx);
    } catch (e) {
      setError("Failed to load data. Please try again.");
      console.error(e);
    }
    setLoading(false);
  }, []);

  // Auto-run on first load
  useEffect(() => {
    fetchWeatherAndGeo(DEFAULT_ADDRESS);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const today = forecasts[0];
  const upcoming = forecasts.slice(1);

  return (
    <main className="max-w-2xl mx-auto px-4 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-2xl">✈</span>
          <h1 className="text-2xl font-bold text-slate-800">Heathrow Flight Path Tracker</h1>
        </div>
        <p className="text-slate-500 text-sm">
          Shows when Heathrow arrival flights will be over your house — morning (06:00–15:00) or afternoon (15:00–23:00).
        </p>
      </div>

      {/* Location input */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 mb-6">
        <label className="block text-sm font-medium text-slate-700 mb-2">Your address or postcode</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchWeatherAndGeo(addressInput)}
            placeholder="e.g. W4 2PJ"
            className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            onClick={() => fetchWeatherAndGeo(addressInput)}
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-50 transition"
          >
            {loading ? "Checking…" : "Check"}
          </button>
        </div>
        {location && (
          <p className="text-xs text-slate-400 mt-2 truncate">{location.displayName}</p>
        )}
        {error && <p className="text-xs text-red-500 mt-2">{error}</p>}
      </div>

      {/* Wind info + overrides */}
      {weather && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 mb-6">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">
                Wind at Heathrow (live)
              </p>
              <p className="text-slate-800 font-medium">
                {formatWindDirection(weather.current.windDirectionDeg)}&nbsp;
                {Math.round(weather.current.windSpeedKnots)} kts
              </p>
              <p className="text-sm text-slate-500 mt-0.5">
                {today?.operationsType === "westerly"
                  ? "Westerly ops — arrivals fly east → west"
                  : "Easterly ops — arrivals fly west → east"}
              </p>
            </div>

            {/* Manual overrides — take effect immediately */}
            <div className="flex flex-col gap-2 text-xs">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-slate-500 mr-1">Override ops:</span>
                {(["westerly", "easterly", null] as const).map((v) => (
                  <button
                    key={String(v)}
                    onClick={() => setManualOpsOverride(v)}
                    className={`px-2 py-0.5 rounded border text-xs font-medium transition ${
                      manualOpsOverride === v
                        ? "bg-blue-600 text-white border-blue-600"
                        : "border-slate-300 text-slate-600 hover:border-blue-400"
                    }`}
                  >
                    {v ?? "Auto"}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-slate-500 mr-1">Morning runway:</span>
                {(["north", "south", null] as const).map((v) => (
                  <button
                    key={String(v)}
                    onClick={() => setMorningRunwayOverride(v)}
                    className={`px-2 py-0.5 rounded border text-xs font-medium transition ${
                      morningRunwayOverride === v
                        ? "bg-blue-600 text-white border-blue-600"
                        : "border-slate-300 text-slate-600 hover:border-blue-400"
                    }`}
                  >
                    {v ?? "Auto"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Today's result — big card */}
      {today && (
        <div className="mb-6">
          <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">
            Today — {formatDate(today.date)}
          </h2>
          <div className="grid grid-cols-2 gap-4">
            <PeriodCard
              period="Morning"
              timeRange="06:00 – 15:00"
              overhead={today.morning.overhead}
              runway={today.morning.runway}
              ops={today.operationsType}
              isNow={getCurrentPeriodLabel() === "morning"}
            />
            <PeriodCard
              period="Afternoon"
              timeRange="15:00 – 23:00"
              overhead={today.afternoon.overhead}
              runway={today.afternoon.runway}
              ops={today.operationsType}
              isNow={getCurrentPeriodLabel() === "afternoon"}
            />
          </div>
        </div>
      )}

      {/* 6-day outlook */}
      {upcoming.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">
            Upcoming (forecast winds)
          </h2>
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            {upcoming.map((day, i) => (
              <div
                key={day.date.toISOString()}
                className={`flex items-center px-5 py-3.5 gap-4 ${
                  i < upcoming.length - 1 ? "border-b border-slate-100" : ""
                }`}
              >
                <div className="w-24 shrink-0">
                  <p className="text-sm font-medium text-slate-700">{formatShortDate(day.date)}</p>
                  <p className="text-xs text-slate-400">
                    {formatWindDirection(day.windDirectionDeg)} {Math.round(day.windSpeedKnots)}kts
                  </p>
                </div>
                <MiniPill overhead={day.morning.overhead} label="Morning" />
                <MiniPill overhead={day.afternoon.overhead} label="Afternoon" />
                <span className="text-xs text-slate-400 ml-auto shrink-0">
                  {day.operationsType === "westerly" ? "W" : "E"} ops
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer */}
      <p className="text-xs text-slate-400 mt-8 leading-relaxed">
        Alternation schedule estimated from ISO week parity — verify at{" "}
        <a
          href="https://www.heathrow.com/noise/heathrow-s-noise-scheme/runway-alternation"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-slate-600"
        >
          heathrow.com/noise
        </a>
        . Corridors based on published ILS approach paths. Actual operations may vary due to
        weather, ATC, or maintenance. Use the overrides above if the prediction doesn&apos;t match reality.
      </p>
    </main>
  );
}

function PeriodCard({
  period,
  timeRange,
  overhead,
  runway,
  ops,
  isNow,
}: {
  period: string;
  timeRange: string;
  overhead: boolean;
  runway: "north" | "south" | null;
  ops: "westerly" | "easterly";
  isNow: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 ${
        overhead ? "bg-amber-50 border-amber-200" : "bg-green-50 border-green-200"
      } ${isNow ? "ring-2 ring-blue-400 ring-offset-1" : ""}`}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-semibold text-slate-700">{period}</span>
        {isNow && (
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">
            Now
          </span>
        )}
      </div>
      <p className="text-xs text-slate-400 mb-4">{timeRange}</p>

      <div className="flex items-center gap-3">
        <span className="text-3xl">{overhead ? "✈" : "✓"}</span>
        <div>
          <p className={`text-base font-bold leading-tight ${overhead ? "text-amber-700" : "text-green-700"}`}>
            {overhead ? "Flights overhead" : "Clear skies"}
          </p>
          {overhead && runway && (
            <p className="text-xs text-amber-600 mt-0.5">
              {runway === "north" ? "North" : "South"} runway •{" "}
              {ops === "westerly" ? "heading west" : "heading east"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniPill({ overhead, label }: { overhead: boolean; label: string }) {
  return (
    <div
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
        overhead ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"
      }`}
    >
      <span>{overhead ? "✈" : "✓"}</span>
      <span>{label}</span>
    </div>
  );
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/London",
  });
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Europe/London",
  });
}

function getCurrentPeriodLabel(): "morning" | "afternoon" | "night" {
  const now = new Date();
  const hour = parseInt(
    now.toLocaleString("en-GB", {
      timeZone: "Europe/London",
      hour: "2-digit",
      hour12: false,
    }),
    10
  );
  if (hour >= 6 && hour < 15) return "morning";
  if (hour >= 15 && hour < 23) return "afternoon";
  return "night";
}
