import type {
  AirQualityPoint,
  City,
  CurrentWeather,
  DailyWeather,
  HourlyWeather,
  WeatherBundle,
} from '@/types';

/**
 * Safe localStorage access for RunCast (SPEC §7.1 / §4.5.3).
 *
 * Keys:
 * - `runcast:favorites:v1` → City[] (max 8)
 * - `runcast:last_city:v1` → City
 * - `runcast:weather_cache:v1:<cityId>` → { savedAt, bundle }
 *
 * Every read validates the shape of the stored value and falls back to an empty
 * value when localStorage is unavailable, access throws, or the JSON is damaged.
 * Every write swallows storage errors (quota exceeded / privacy mode) and reports
 * success via a boolean instead of throwing.
 */

export const MAX_FAVORITES = 8;

/** Weather cache TTL: 10 minutes (600,000 ms). */
export const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;

/** Stale weather caches older than 24 hours are pruned before writing new entries (ADR-014). */
export const WEATHER_CACHE_PRUNE_AGE_MS = 24 * 60 * 60 * 1000;

export const STORAGE_KEYS = {
  favorites: 'runcast:favorites:v1',
  lastCity: 'runcast:last_city:v1',
  weatherCachePrefix: 'runcast:weather_cache:v1:',
} as const;

export interface WeatherCacheEntry {
  /** Unix epoch milliseconds when the bundle was written. */
  savedAt: number;
  bundle: WeatherBundle;
}

/** Build the per-city weather cache key from SPEC §7.1. */
export function weatherCacheKey(cityId: string): string {
  return `${STORAGE_KEYS.weatherCachePrefix}${cityId}`;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isOptionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string';
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value);
}

function hasFiniteFields(record: UnknownRecord, fields: readonly string[]): boolean {
  return fields.every((field) => isFiniteNumber(record[field]));
}

function isCity(value: unknown): value is City {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    typeof value.country === 'string' &&
    isFiniteNumber(value.latitude) &&
    isFiniteNumber(value.longitude) &&
    isOptionalString(value.admin1) &&
    isOptionalString(value.countryCode) &&
    isOptionalString(value.timezone)
  );
}

function isAirQualityPoint(value: unknown): value is AirQualityPoint {
  if (!isRecord(value)) return false;
  return (
    isNullableNumber(value.usAqi) &&
    isNullableNumber(value.europeanAqi) &&
    isNullableNumber(value.pm25) &&
    isNullableNumber(value.pm10) &&
    isNullableNumber(value.ozone)
  );
}

function isNullableAirQuality(value: unknown): value is AirQualityPoint | null {
  return value === null || isAirQualityPoint(value);
}

const CURRENT_OR_HOURLY_NUMERIC_FIELDS = [
  'temperatureC',
  'apparentTemperatureC',
  'relativeHumidity',
  'dewPointC',
  'windSpeedKmh',
  'windGustsKmh',
  'windDirectionDeg',
  'precipitationMm',
  'precipitationProbability',
  'uvIndex',
  'weatherCode',
] as const;

function isCurrentWeather(value: unknown): value is CurrentWeather {
  if (!isRecord(value)) return false;
  return (
    typeof value.time === 'string' &&
    hasFiniteFields(value, CURRENT_OR_HOURLY_NUMERIC_FIELDS) &&
    typeof value.isDay === 'boolean' &&
    isNullableAirQuality(value.airQuality)
  );
}

function isHourlyWeather(value: unknown): value is HourlyWeather {
  if (!isRecord(value)) return false;
  return (
    typeof value.time === 'string' &&
    hasFiniteFields(value, CURRENT_OR_HOURLY_NUMERIC_FIELDS) &&
    typeof value.isDay === 'boolean' &&
    isNullableAirQuality(value.airQuality)
  );
}

const DAILY_NUMERIC_FIELDS = [
  'weatherCode',
  'tempMaxC',
  'tempMinC',
  'apparentTempMaxC',
  'apparentTempMinC',
  'uvIndexMax',
  'precipitationSumMm',
  'precipitationProbabilityMax',
  'windSpeedMaxKmh',
] as const;

function isDailyWeather(value: unknown): value is DailyWeather {
  if (!isRecord(value)) return false;
  return (
    typeof value.date === 'string' &&
    typeof value.sunrise === 'string' &&
    typeof value.sunset === 'string' &&
    hasFiniteFields(value, DAILY_NUMERIC_FIELDS)
  );
}

function isWeatherBundle(value: unknown): value is WeatherBundle {
  if (!isRecord(value)) return false;
  return (
    isCity(value.city) &&
    typeof value.timezone === 'string' &&
    isFiniteNumber(value.fetchedAt) &&
    typeof value.fromStaleCache === 'boolean' &&
    typeof value.airQualityAvailable === 'boolean' &&
    isCurrentWeather(value.current) &&
    Array.isArray(value.hourly) &&
    value.hourly.length > 0 &&
    value.hourly.every((hour) => isHourlyWeather(hour)) &&
    Array.isArray(value.daily) &&
    value.daily.length > 0 &&
    value.daily.every((day) => isDailyWeather(day))
  );
}

function getStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined') return null;
    const storage = globalThis.localStorage;
    if (!storage) return null;
    if (typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

function readRaw(key: string): string | null {
  const storage = getStorage();
  if (storage === null) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): boolean {
  const storage = getStorage();
  if (storage === null) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function readJson(key: string): unknown {
  const raw = readRaw(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/** Validate a City and copy only the contract fields (drops unknown extras). */
function normalizeCity(value: unknown): City | null {
  if (!isCity(value)) return null;
  return {
    id: value.id,
    name: value.name,
    ...(value.admin1 !== undefined ? { admin1: value.admin1 } : {}),
    country: value.country,
    ...(value.countryCode !== undefined ? { countryCode: value.countryCode } : {}),
    latitude: value.latitude,
    longitude: value.longitude,
    ...(value.timezone !== undefined ? { timezone: value.timezone } : {}),
  };
}

function normalizeCities(value: unknown): City[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: City[] = [];
  for (const item of value) {
    const city = normalizeCity(item);
    if (city === null || seen.has(city.id)) continue;
    seen.add(city.id);
    result.push(city);
    if (result.length >= MAX_FAVORITES) break;
  }
  return result;
}

/**
 * Load favorite cities. Invalid entries, duplicates and anything past the
 * 8-item cap are dropped; damaged or unavailable storage yields `[]`.
 */
export function loadFavorites(): City[] {
  return normalizeCities(readJson(STORAGE_KEYS.favorites));
}

/**
 * Persist favorite cities (deduplicated, invalid entries dropped, capped at 8).
 * Returns `false` when storage is unavailable or the write throws; never throws.
 */
export function saveFavorites(cities: readonly City[]): boolean {
  const normalized = normalizeCities(cities);
  return writeRaw(STORAGE_KEYS.favorites, JSON.stringify(normalized));
}

/** Load the last selected city, or `null` when absent / invalid / unavailable. */
export function loadLastCity(): City | null {
  return normalizeCity(readJson(STORAGE_KEYS.lastCity));
}

/** Persist the last selected city. Returns `false` on invalid input or write failure. */
export function saveLastCity(city: City): boolean {
  const normalized = normalizeCity(city);
  if (normalized === null) return false;
  return writeRaw(STORAGE_KEYS.lastCity, JSON.stringify(normalized));
}

/**
 * Read the weather cache entry for a city. A missing, malformed or structurally
 * incomplete entry is ignored and reported as `null` (treated as "no cache").
 */
export function readWeatherCache(cityId: string): WeatherCacheEntry | null {
  if (!isNonEmptyString(cityId)) return null;
  const payload = readJson(weatherCacheKey(cityId));
  if (!isRecord(payload)) return null;
  if (!isFiniteNumber(payload.savedAt)) return null;
  if (!isWeatherBundle(payload.bundle)) return null;
  return { savedAt: payload.savedAt, bundle: payload.bundle };
}

/**
 * Remove damaged or very old (>24h) weather cache slots before writing a new entry.
 * Recent stale entries (<24h) are preserved so offline fallback still works; favorites
 * and last-city keys are never touched.
 */
export function pruneExpiredWeatherCache(
  now: number = Date.now(),
  excludeKey?: string,
): number {
  const storage = getStorage();
  if (
    storage === null ||
    typeof storage.key !== 'function' ||
    typeof storage.removeItem !== 'function'
  ) {
    return 0;
  }

  let keys: string[] = [];
  try {
    const length = storage.length;
    for (let i = 0; i < length; i += 1) {
      const k = storage.key(i);
      if (k !== null && k.startsWith(STORAGE_KEYS.weatherCachePrefix) && k !== excludeKey) {
        keys.push(k);
      }
    }
  } catch {
    return 0;
  }

  let removed = 0;
  for (const key of keys) {
    const payload = readJson(key);
    const shouldRemove =
      !isRecord(payload) ||
      !isFiniteNumber(payload.savedAt) ||
      !isWeatherBundle(payload.bundle) ||
      now - payload.savedAt >= WEATHER_CACHE_PRUNE_AGE_MS;
    if (!shouldRemove) continue;
    try {
      storage.removeItem(key);
      removed += 1;
    } catch {
      // Ignore individual removal failures.
    }
  }
  return removed;
}

/**
 * Write `{ savedAt, bundle }` to the city's cache slot. `savedAt` defaults to
 * `bundle.fetchedAt`. Prunes >24h stale / damaged weather caches first to protect
 * storage quota. Returns `false` (without throwing) for invalid input or when
 * localStorage refuses the write.
 */
export function writeWeatherCache(
  cityId: string,
  bundle: WeatherBundle,
  savedAt?: number,
): boolean {
  if (!isNonEmptyString(cityId) || !isWeatherBundle(bundle)) return false;
  const stamp = savedAt ?? bundle.fetchedAt;
  if (!isFiniteNumber(stamp)) return false;
  const targetKey = weatherCacheKey(cityId);
  pruneExpiredWeatherCache(stamp, targetKey);
  return writeRaw(targetKey, JSON.stringify({ savedAt: stamp, bundle }));
}

/**
 * True while `0 <= now - savedAt < TTL` (10 minutes). At exactly 600,000 ms or
 * when the system clock rolled backwards (`now < savedAt`), the cache is treated
 * as expired (SPEC §4.5.3 / ADR-014).
 */
export function isWeatherCacheFresh(entry: WeatherCacheEntry, now: number = Date.now()): boolean {
  const age = now - entry.savedAt;
  return age >= 0 && age < WEATHER_CACHE_TTL_MS;
}
