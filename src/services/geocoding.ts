import type { City } from '@/types';

/**
 * City search + browser geolocation wrappers (SPEC §4.3, §4.5.4, ADR-007).
 *
 * - `searchCities`: trims the query, returns `[]` without a request when the
 *   trimmed query is shorter than 2 characters, and rejects with a fixed Chinese
 *   message on network / HTTP / timeout / parse failures.
 * - `getCurrentPositionCity`: converts a geolocation fix into a fixed-format
 *   coordinate City and maps every failure class to a fixed, displayable Chinese
 *   message. `timezone` is deliberately omitted (the WeatherBundle carries it).
 */

const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';
const REQUEST_TIMEOUT_MS = 10_000;

const SEARCH_ERROR_MESSAGE = '城市搜索失败，请检查网络后重试';

const GEO_PERMISSION_DENIED_MESSAGE = '定位权限被拒绝，请在浏览器设置中允许定位后重试';
const GEO_UNAVAILABLE_MESSAGE = '定位不可用，请检查设备定位服务后重试';
const GEO_TIMEOUT_MESSAGE = '定位超时，请重试或手动搜索城市';
const GEO_UNSUPPORTED_MESSAGE = '当前浏览器不支持定位，请手动搜索城市';

const GEO_POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 10_000,
  maximumAge: 300_000,
};

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Map one Geocoding API result to a City; optional fields are only set when present. */
function mapGeocodingResult(value: unknown): City | null {
  const item = asRecord(value);
  if (item === null) return null;

  const rawId = item.id;
  const idPart =
    typeof rawId === 'number' && Number.isFinite(rawId)
      ? String(rawId)
      : nonEmptyString(rawId);
  const name = nonEmptyString(item.name);
  const latitude = finiteNumber(item.latitude);
  const longitude = finiteNumber(item.longitude);
  if (idPart === null || name === null || latitude === null || longitude === null) {
    return null;
  }

  const admin1 = nonEmptyString(item.admin1);
  const country = typeof item.country === 'string' ? item.country : '';
  const countryCode = nonEmptyString(item.country_code);
  const timezone = nonEmptyString(item.timezone);

  return {
    id: `geo:${idPart}`,
    name,
    ...(admin1 !== null ? { admin1 } : {}),
    country,
    ...(countryCode !== null ? { countryCode } : {}),
    latitude,
    longitude,
    ...(timezone !== null ? { timezone } : {}),
  };
}

function mapGeocodingResponse(payload: unknown): City[] {
  const root = asRecord(payload);
  if (root === null || !Array.isArray(root.results)) return [];
  const cities: City[] = [];
  for (const item of root.results) {
    const city = mapGeocodingResult(item);
    if (city !== null) cities.push(city);
  }
  return cities;
}

/**
 * Search cities by name (Open-Meteo Geocoding API).
 * - `query.trim().length < 2` → resolve `[]` and do NOT call fetch;
 * - no matches → `[]`;
 * - network / HTTP non-2xx / timeout / parse failure → reject
 *   `Error("城市搜索失败，请检查网络后重试")`.
 */
export async function searchCities(query: string): Promise<City[]> {
  const normalized = typeof query === 'string' ? query.trim() : '';
  if (normalized.length < 2) return [];

  const params = new URLSearchParams({
    name: normalized,
    count: '8',
    language: 'zh',
    format: 'json',
  });
  const url = `${GEOCODING_ENDPOINT}?${params.toString()}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`geocoding request failed with HTTP ${response.status}`);
    }
    const payload: unknown = await response.json();
    return mapGeocodingResponse(payload);
  } catch {
    throw new Error(SEARCH_ERROR_MESSAGE);
  } finally {
    clearTimeout(timeoutId);
  }
}

function geolocationErrorMessage(error: GeolocationPositionError): string {
  switch (error?.code) {
    case 1:
      return GEO_PERMISSION_DENIED_MESSAGE;
    case 2:
      return GEO_UNAVAILABLE_MESSAGE;
    case 3:
      return GEO_TIMEOUT_MESSAGE;
    default:
      // Unknown / unspecified PositionError codes: treat as location unavailable.
      return GEO_UNAVAILABLE_MESSAGE;
  }
}

/**
 * Resolve the user's browser location as a fixed-format coordinate City:
 * `{ id: 'coord:<lat.toFixed(2)>_<lon.toFixed(2)>', name: '当前位置',
 *    country: '当前定位', latitude, longitude }`
 * (`admin1` / `countryCode` / `timezone` are intentionally omitted).
 *
 * Error messages (SPEC §4.5.4):
 * - permission denied → "定位权限被拒绝，请在浏览器设置中允许定位后重试"
 * - position unavailable → "定位不可用，请检查设备定位服务后重试"
 * - timeout → "定位超时，请重试或手动搜索城市"
 * - unsupported browser → "当前浏览器不支持定位，请手动搜索城市"
 */
export function getCurrentPositionCity(): Promise<City> {
  return new Promise<City>((resolve, reject) => {
    let geolocation: Geolocation | null = null;
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.geolocation &&
        typeof navigator.geolocation.getCurrentPosition === 'function'
      ) {
        geolocation = navigator.geolocation;
      }
    } catch {
      geolocation = null;
    }

    if (geolocation === null) {
      reject(new Error(GEO_UNSUPPORTED_MESSAGE));
      return;
    }

    try {
      geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          resolve({
            id: `coord:${latitude.toFixed(2)}_${longitude.toFixed(2)}`,
            name: '当前位置',
            country: '当前定位',
            latitude,
            longitude,
          });
        },
        (error) => {
          reject(new Error(geolocationErrorMessage(error)));
        },
        GEO_POSITION_OPTIONS,
      );
    } catch {
      reject(new Error(GEO_UNAVAILABLE_MESSAGE));
    }
  });
}
