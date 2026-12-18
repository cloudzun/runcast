import type {
  AirQualityPoint,
  City,
  CurrentWeather,
  DailyWeather,
  HourlyWeather,
  WeatherBundle,
} from '@/types';
import { isWeatherCacheFresh, readWeatherCache, writeWeatherCache } from './storage';

/**
 * Open-Meteo Forecast + Air Quality service (SPEC §4.1, §4.2, §4.4, §4.5, ADR-007).
 *
 * - Both requests are issued in parallel with `Promise.allSettled`; each request
 *   owns an AbortController with a 10 second timeout.
 * - Air Quality failures degrade gracefully (weather still succeeds).
 * - Forecast failures fall back to any parseable cached bundle for the city
 *   (`fromStaleCache: true`, original `fetchedAt`, no cache write-back).
 * - A fresh cache (< 10 minutes) is returned without touching the network unless
 *   `forceRefresh` is set.
 * - City-local wall-clock strings from the API are compared as strings; no Date
 *   parsing or `toISOString()` is used for them.
 */

const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const AIR_QUALITY_ENDPOINT = 'https://air-quality-api.open-meteo.com/v1/air-quality';

const REQUEST_TIMEOUT_MS = 10_000;

const FORECAST_CURRENT_FIELDS =
  'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m';
const FORECAST_HOURLY_FIELDS =
  'temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day';
const FORECAST_DAILY_FIELDS =
  'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max';
const AIR_QUALITY_FIELDS = 'us_aqi,european_aqi,pm2_5,pm10,ozone';

/** Error thrown when weather data cannot be obtained from the network or cache. */
export class WeatherFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WeatherFetchError';
  }
}

/** Internal: non-2xx HTTP response. */
class HttpStatusError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.name = 'HttpStatusError';
    this.status = status;
  }
}

/** Internal: the per-request AbortController timer fired. */
class RequestTimeoutError extends Error {
  constructor() {
    super('请求超时');
    this.name = 'RequestTimeoutError';
  }
}

/** Internal: the Forecast payload failed structural validation. */
class InvalidForecastError extends Error {
  constructor() {
    super('预报数据无效');
    this.name = 'InvalidForecastError';
  }
}

type UnknownRecord = Record<string, unknown>;

interface ParsedForecast {
  timezone: string;
  /** Truncated current hour, e.g. "2026-12-18T14:00". */
  hourPrefix: string;
  /** Current weather without `airQuality`; that field is merged in afterwards. */
  currentBase: Omit<CurrentWeather, 'airQuality'>;
  hourly: HourlyWeather[];
  daily: DailyWeather[];
}

interface ParsedAirQuality {
  available: boolean;
  /** AQ `current` point when it carries at least one value; otherwise null. */
  current: AirQualityPoint | null;
  byHour: Map<string, AirQualityPoint>;
}

function buildForecastUrl(city: City): string {
  const params = new URLSearchParams({
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    current: FORECAST_CURRENT_FIELDS,
    hourly: FORECAST_HOURLY_FIELDS,
    daily: FORECAST_DAILY_FIELDS,
    timezone: 'auto',
    forecast_days: '7',
  });
  return `${FORECAST_ENDPOINT}?${params.toString()}`;
}

function buildAirQualityUrl(city: City): string {
  const params = new URLSearchParams({
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    current: AIR_QUALITY_FIELDS,
    hourly: AIR_QUALITY_FIELDS,
    timezone: 'auto',
    forecast_days: '5',
  });
  return `${AIR_QUALITY_ENDPOINT}?${params.toString()}`;
}

/** Fetch JSON with its own AbortController and a 10 second timeout. */
async function requestJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new HttpStatusError(response.status);
    }
    return (await response.json()) as unknown;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new RequestTimeoutError();
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

function describeFailure(reason: unknown): string {
  if (reason instanceof RequestTimeoutError) return '请求超时';
  if (reason instanceof HttpStatusError) return `服务返回 HTTP ${reason.status}`;
  if (reason instanceof InvalidForecastError) return '预报数据无效或缺失';
  if (reason instanceof SyntaxError) return '响应数据解析失败';
  return '网络请求失败';
}

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Read `record[key][index]` when `record[key]` is an array; otherwise undefined. */
function valueAt(record: UnknownRecord | null, key: string, index: number): unknown {
  if (record === null) return undefined;
  const array = record[key];
  return Array.isArray(array) ? array[index] : undefined;
}

function numberAt(record: UnknownRecord | null, key: string, index: number): number | null {
  return finiteNumber(valueAt(record, key, index));
}

/** Open-Meteo `is_day` is 0 or 1; anything else is treated as missing. */
function isDayFlag(value: unknown): boolean | null {
  if (value === 1) return true;
  if (value === 0) return false;
  return null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Validate and map a Forecast response to domain objects (SPEC §4.5.2).
 * Returns null when the response is structurally invalid:
 * - current core fields missing/null (or current.time / timezone missing),
 * - after filtering, hourly or daily is empty, or no current hour can be aligned.
 * Core hourly/daily rows with a null field are dropped (never fabricated);
 * auxiliary null fields map to 0.
 */
function parseForecast(payload: unknown): ParsedForecast | null {
  const root = asRecord(payload);
  if (root === null) return null;

  const timezone = nonEmptyString(root.timezone);
  const currentRaw = asRecord(root.current);
  if (timezone === null || currentRaw === null) return null;

  const currentTime = nonEmptyString(currentRaw.time);
  if (currentTime === null || currentTime.length < 13) return null;

  const currentTemperature = finiteNumber(currentRaw.temperature_2m);
  const currentApparentTemperature = finiteNumber(currentRaw.apparent_temperature);
  const currentHumidity = finiteNumber(currentRaw.relative_humidity_2m);
  const currentPrecipitation = finiteNumber(currentRaw.precipitation);
  const currentWeatherCode = finiteNumber(currentRaw.weather_code);
  const currentWindSpeed = finiteNumber(currentRaw.wind_speed_10m);
  const currentWindDirection = finiteNumber(currentRaw.wind_direction_10m);
  const currentWindGusts = finiteNumber(currentRaw.wind_gusts_10m);
  const currentIsDay = isDayFlag(currentRaw.is_day);
  if (
    currentTemperature === null ||
    currentApparentTemperature === null ||
    currentHumidity === null ||
    currentPrecipitation === null ||
    currentWeatherCode === null ||
    currentWindSpeed === null ||
    currentWindDirection === null ||
    currentWindGusts === null ||
    currentIsDay === null
  ) {
    return null;
  }

  // ---- Hourly rows: drop rows whose core fields are null, default auxiliary null to 0.
  const hourlyRaw = asRecord(root.hourly);
  const hourlyTimesValue = hourlyRaw?.time;
  const hourlyTimes: unknown[] = Array.isArray(hourlyTimesValue) ? hourlyTimesValue : [];
  const hourly: HourlyWeather[] = [];
  for (let i = 0; i < hourlyTimes.length; i += 1) {
    const time = hourlyTimes[i];
    if (typeof time !== 'string' || time.length === 0) continue;

    const temperature = numberAt(hourlyRaw, 'temperature_2m', i);
    const apparentTemperature = numberAt(hourlyRaw, 'apparent_temperature', i);
    const relativeHumidity = numberAt(hourlyRaw, 'relative_humidity_2m', i);
    const dewPoint = numberAt(hourlyRaw, 'dew_point_2m', i);
    const windSpeed = numberAt(hourlyRaw, 'wind_speed_10m', i);
    const windDirection = numberAt(hourlyRaw, 'wind_direction_10m', i);
    const weatherCode = numberAt(hourlyRaw, 'weather_code', i);
    const isDay = isDayFlag(valueAt(hourlyRaw, 'is_day', i));
    if (
      temperature === null ||
      apparentTemperature === null ||
      relativeHumidity === null ||
      dewPoint === null ||
      windSpeed === null ||
      windDirection === null ||
      weatherCode === null ||
      isDay === null
    ) {
      continue;
    }

    hourly.push({
      time,
      temperatureC: temperature,
      apparentTemperatureC: apparentTemperature,
      relativeHumidity,
      dewPointC: dewPoint,
      windSpeedKmh: windSpeed,
      windGustsKmh: numberAt(hourlyRaw, 'wind_gusts_10m', i) ?? 0,
      windDirectionDeg: windDirection,
      precipitationMm: numberAt(hourlyRaw, 'precipitation', i) ?? 0,
      precipitationProbability: numberAt(hourlyRaw, 'precipitation_probability', i) ?? 0,
      uvIndex: numberAt(hourlyRaw, 'uv_index', i) ?? 0,
      weatherCode,
      isDay,
      airQuality: null,
    });
  }

  // ---- Daily rows: drop rows whose core fields are null, default auxiliary null to 0.
  const dailyRaw = asRecord(root.daily);
  const dailyDatesValue = dailyRaw?.time;
  const dailyDates: unknown[] = Array.isArray(dailyDatesValue) ? dailyDatesValue : [];
  const daily: DailyWeather[] = [];
  for (let i = 0; i < dailyDates.length; i += 1) {
    const date = dailyDates[i];
    if (typeof date !== 'string' || date.length === 0) continue;

    const weatherCode = numberAt(dailyRaw, 'weather_code', i);
    const tempMax = numberAt(dailyRaw, 'temperature_2m_max', i);
    const tempMin = numberAt(dailyRaw, 'temperature_2m_min', i);
    const apparentTempMax = numberAt(dailyRaw, 'apparent_temperature_max', i);
    const apparentTempMin = numberAt(dailyRaw, 'apparent_temperature_min', i);
    const sunrise = nonEmptyString(valueAt(dailyRaw, 'sunrise', i));
    const sunset = nonEmptyString(valueAt(dailyRaw, 'sunset', i));
    if (
      weatherCode === null ||
      tempMax === null ||
      tempMin === null ||
      apparentTempMax === null ||
      apparentTempMin === null ||
      sunrise === null ||
      sunset === null
    ) {
      continue;
    }

    daily.push({
      date,
      weatherCode,
      tempMaxC: tempMax,
      tempMinC: tempMin,
      apparentTempMaxC: apparentTempMax,
      apparentTempMinC: apparentTempMin,
      sunrise,
      sunset,
      uvIndexMax: numberAt(dailyRaw, 'uv_index_max', i) ?? 0,
      precipitationSumMm: numberAt(dailyRaw, 'precipitation_sum', i) ?? 0,
      precipitationProbabilityMax: numberAt(dailyRaw, 'precipitation_probability_max', i) ?? 0,
      windSpeedMaxKmh: numberAt(dailyRaw, 'wind_speed_10m_max', i) ?? 0,
    });
  }

  if (hourly.length === 0 || daily.length === 0) return null;

  // ---- Align current.time (truncated to the hour) with the filtered hourly rows.
  const hourPrefix = `${currentTime.slice(0, 13)}:00`;
  let index = hourly.findIndex((hour) => hour.time === hourPrefix);
  if (index === -1) index = hourly.findIndex((hour) => hour.time >= hourPrefix);
  if (index === -1) index = 0;
  const alignedHour = hourly[index];
  if (alignedHour === undefined) return null;

  const currentBase: Omit<CurrentWeather, 'airQuality'> = {
    time: hourPrefix,
    temperatureC: currentTemperature,
    apparentTemperatureC: currentApparentTemperature,
    relativeHumidity: currentHumidity,
    dewPointC: alignedHour.dewPointC,
    windSpeedKmh: currentWindSpeed,
    windGustsKmh: currentWindGusts,
    windDirectionDeg: currentWindDirection,
    precipitationMm: currentPrecipitation,
    precipitationProbability: alignedHour.precipitationProbability,
    uvIndex: alignedHour.uvIndex,
    weatherCode: currentWeatherCode,
    isDay: currentIsDay,
  };

  return { timezone, hourPrefix, currentBase, hourly, daily };
}

function emptyAirQuality(): ParsedAirQuality {
  return { available: false, current: null, byHour: new Map<string, AirQualityPoint>() };
}

/** Build an AirQualityPoint from either AQ `current` (no index) or an hourly row (index). */
function buildAirQualityPoint(source: UnknownRecord | null, index?: number): AirQualityPoint {
  const read = (key: string): number | null =>
    index === undefined ? finiteNumber(source?.[key]) : numberAt(source, key, index);
  return {
    usAqi: read('us_aqi'),
    europeanAqi: read('european_aqi'),
    pm25: read('pm2_5'),
    pm10: read('pm10'),
    ozone: read('ozone'),
  };
}

function hasAirQualityValue(point: AirQualityPoint | null): point is AirQualityPoint {
  if (point === null) return false;
  return (
    point.usAqi !== null ||
    point.europeanAqi !== null ||
    point.pm25 !== null ||
    point.pm10 !== null ||
    point.ozone !== null
  );
}

const AIR_QUALITY_KEYS = ['us_aqi', 'european_aqi', 'pm2_5', 'pm10', 'ozone'] as const;

/**
 * Parse an Air Quality response (SPEC §4.5.1).
 * `available` is true only when the response contains at least one non-null
 * numeric value in `current` or `hourly`; partial nulls are preserved.
 */
function parseAirQuality(payload: unknown): ParsedAirQuality {
  const root = asRecord(payload);
  if (root === null) return emptyAirQuality();

  const currentRaw = asRecord(root.current);
  const hourlyRaw = asRecord(root.hourly);
  const currentPoint = currentRaw !== null ? buildAirQualityPoint(currentRaw) : null;

  const hourlyTimesValue = hourlyRaw?.time;
  const hourlyTimes: unknown[] = Array.isArray(hourlyTimesValue) ? hourlyTimesValue : [];
  const byHour = new Map<string, AirQualityPoint>();
  for (let i = 0; i < hourlyTimes.length; i += 1) {
    const time = hourlyTimes[i];
    if (typeof time !== 'string' || time.length === 0) continue;
    byHour.set(time, buildAirQualityPoint(hourlyRaw, i));
  }

  const hasCurrentValue = hasAirQualityValue(currentPoint);
  const hasHourlyValue =
    hourlyRaw !== null &&
    AIR_QUALITY_KEYS.some((key) => {
      const values = hourlyRaw[key];
      return Array.isArray(values) && values.some((value) => finiteNumber(value) !== null);
    });

  if (!hasCurrentValue && !hasHourlyValue) return emptyAirQuality();

  return {
    available: true,
    current: hasCurrentValue ? currentPoint : null,
    byHour,
  };
}

interface MergedAirQuality {
  available: boolean;
  current: AirQualityPoint | null;
  hourly: HourlyWeather[];
}

/**
 * Attach AQ points to current/hourly data:
 * - current prefers AQ `current`, falling back to the hourly Map at the aligned hour;
 * - each hour uses an exact `hourly.time` Map lookup (unmatched hours → null);
 * - when AQ is unavailable every `airQuality` becomes null.
 */
function mergeAirQuality(forecast: ParsedForecast, aq: ParsedAirQuality): MergedAirQuality {
  if (!aq.available) {
    return {
      available: false,
      current: null,
      hourly: forecast.hourly.map((hour) => ({ ...hour, airQuality: null })),
    };
  }
  const fallbackCurrent = aq.byHour.get(forecast.hourPrefix) ?? null;
  return {
    available: true,
    current: aq.current ?? fallbackCurrent,
    hourly: forecast.hourly.map((hour) => ({
      ...hour,
      airQuality: aq.byHour.get(hour.time) ?? null,
    })),
  };
}

/**
 * Fetch the merged weather bundle for a city.
 *
 * Cache policy (SPEC §4.4.4 / §4.5.3):
 * - not forced and `now - savedAt < 600_000` → return the cached bundle untouched
 *   (`fromStaleCache: false`), without any network request;
 * - forced or expired → fetch Forecast + Air Quality concurrently;
 * - Forecast failure with any parseable cache → return `{ ...cached.bundle,
 *   fromStaleCache: true }` keeping the original `fetchedAt`, without writing back;
 * - Forecast failure without cache → throw `WeatherFetchError` with a Chinese
 *   message that names the city and summarises the failure;
 * - Air Quality failure never blocks weather: `airQualityAvailable: false` and all
 *   `airQuality` null, while the fresh bundle is still cached.
 */
export async function fetchWeatherBundle(
  city: City,
  options: { forceRefresh?: boolean } = {},
): Promise<WeatherBundle> {
  const forceRefresh = options?.forceRefresh === true;
  const cached = readWeatherCache(city.id);

  if (!forceRefresh && cached !== null && isWeatherCacheFresh(cached, Date.now())) {
    return { ...cached.bundle, fromStaleCache: false };
  }

  const [forecastSettled, airQualitySettled] = await Promise.allSettled([
    requestJson(buildForecastUrl(city)),
    requestJson(buildAirQualityUrl(city)),
  ]);

  let forecast: ParsedForecast | null = null;
  let forecastFailure: unknown = null;
  if (forecastSettled.status === 'fulfilled') {
    const parsed = parseForecast(forecastSettled.value);
    if (parsed === null) {
      forecastFailure = new InvalidForecastError();
    } else {
      forecast = parsed;
    }
  } else {
    forecastFailure = forecastSettled.reason;
  }

  if (forecast === null) {
    // Any parseable cache (expired, or fresh-but-forceRefreshed) is a valid fallback.
    if (cached !== null) {
      return { ...cached.bundle, fromStaleCache: true };
    }
    throw new WeatherFetchError(
      `获取「${city.name}」的天气数据失败：${describeFailure(forecastFailure)}，且无可用本地缓存，请稍后重试`,
    );
  }

  const parsedAirQuality =
    airQualitySettled.status === 'fulfilled'
      ? parseAirQuality(airQualitySettled.value)
      : emptyAirQuality();
  const merged = mergeAirQuality(forecast, parsedAirQuality);

  const fetchedAt = Date.now();
  const bundle: WeatherBundle = {
    city,
    timezone: forecast.timezone,
    fetchedAt,
    fromStaleCache: false,
    airQualityAvailable: merged.available,
    current: { ...forecast.currentBase, airQuality: merged.current },
    hourly: merged.hourly,
    daily: forecast.daily,
  };

  // Cache write failures (quota / privacy mode) must not fail a successful fetch.
  writeWeatherCache(city.id, bundle, fetchedAt);
  return bundle;
}
