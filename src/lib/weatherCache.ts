import type { WeatherData } from "./ai.functions";

const WEATHER_CACHE_KEY = "mr_weather_cache_v1";

export function saveCachedWeather(data: WeatherData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      WEATHER_CACHE_KEY,
      JSON.stringify({ data, savedAt: Date.now() }),
    );
  } catch {
    // ignore
  }
}

export function loadCachedWeather(): WeatherData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data?: WeatherData };
    return parsed.data || null;
  } catch {
    return null;
  }
}

export function getOfflineFallbackWeather(): WeatherData {
  const cached = loadCachedWeather();
  if (cached) return cached;

  const today = new Date();
  const daily = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return {
      date: d.toISOString().slice(0, 10),
      tmax: 32 - (i % 3),
      tmin: 24 - (i % 2),
      rain: i === 2 ? 4 : 0,
      code: 2,
    };
  });

  return {
    current: { temp: 29, humidity: 68, wind: 6, code: 2, time: today.toISOString() },
    daily,
    risk: "Medium",
    advice: "Offline cached baseline: Moderate humidity. Inspect leaf undersides for thrips/mites before spraying.",
    sprayWindow: "06:00 – 08:30 AM (Calm wind)",
  };
}
