import type { City, WeatherBundle } from '@/types';
import {
  WeatherFetchError,
  fetchWeatherBundle,
  readWeatherCache,
  weatherCacheKey,
  writeWeatherCache,
} from '../index';

const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const AIR_QUALITY_ENDPOINT = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const BASE_NOW = 1_760_000_000_000;

const city: City = {
  id: 'preset:beijing',
  name: '北京',
  admin1: '北京市',
  country: '中国',
  countryCode: 'CN',
  latitude: 39.9042,
  longitude: 116.4074,
  timezone: 'Asia/Shanghai',
};

const FORECAST_CURRENT =
  'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m';
const FORECAST_HOURLY =
  'temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day';
const FORECAST_DAILY =
  'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max';
const AIR_QUALITY_FIELDS = 'us_aqi,european_aqi,pm2_5,pm10,ozone';

type NullableNumber = number | null;

interface RawForecastCurrent {
  time?: string;
  temperature_2m?: NullableNumber;
  relative_humidity_2m?: NullableNumber;
  apparent_temperature?: NullableNumber;
  is_day?: NullableNumber;
  precipitation?: NullableNumber;
  weather_code?: NullableNumber;
  wind_speed_10m?: NullableNumber;
  wind_direction_10m?: NullableNumber;
  wind_gusts_10m?: NullableNumber;
}

interface RawForecastHourly {
  time?: string[];
  temperature_2m?: NullableNumber[];
  relative_humidity_2m?: NullableNumber[];
  dew_point_2m?: NullableNumber[];
  apparent_temperature?: NullableNumber[];
  precipitation_probability?: NullableNumber[];
  precipitation?: NullableNumber[];
  weather_code?: NullableNumber[];
  wind_speed_10m?: NullableNumber[];
  wind_direction_10m?: NullableNumber[];
  wind_gusts_10m?: NullableNumber[];
  uv_index?: NullableNumber[];
  is_day?: NullableNumber[];
}

interface RawForecastDaily {
  time?: string[];
  weather_code?: NullableNumber[];
  temperature_2m_max?: NullableNumber[];
  temperature_2m_min?: NullableNumber[];
  apparent_temperature_max?: NullableNumber[];
  apparent_temperature_min?: NullableNumber[];
  sunrise?: Array<string | null>;
  sunset?: Array<string | null>;
  uv_index_max?: NullableNumber[];
  precipitation_sum?: NullableNumber[];
  precipitation_probability_max?: NullableNumber[];
  wind_speed_10m_max?: NullableNumber[];
}

interface RawForecast {
  timezone?: string;
  current?: RawForecastCurrent;
  hourly?: RawForecastHourly;
  daily?: RawForecastDaily;
}

interface RawAqValues {
  us_aqi?: NullableNumber;
  european_aqi?: NullableNumber;
  pm2_5?: NullableNumber;
  pm10?: NullableNumber;
  ozone?: NullableNumber;
}

interface RawAirQuality {
  timezone?: string;
  current?: RawAqValues & { time?: string };
  hourly?: {
    time?: string[];
    us_aqi?: NullableNumber[];
    european_aqi?: NullableNumber[];
    pm2_5?: NullableNumber[];
    pm10?: NullableNumber[];
    ozone?: NullableNumber[];
  };
}

function makeForecast(): RawForecast {
  return {
    timezone: 'Asia/Shanghai',
    current: {
      time: '2026-12-18T14:15',
      temperature_2m: 5.5,
      relative_humidity_2m: 48,
      apparent_temperature: 3.2,
      is_day: 1,
      precipitation: 0.2,
      weather_code: 3,
      wind_speed_10m: 12.5,
      wind_direction_10m: 330,
      wind_gusts_10m: 22.5,
    },
    hourly: {
      time: ['2026-12-18T13:00', '2026-12-18T14:00', '2026-12-18T15:00', '2026-12-18T16:00'],
      temperature_2m: [4.5, 5.5, 6.5, 7.5],
      relative_humidity_2m: [50, 48, 46, 44],
      dew_point_2m: [-5, -4, -3, -2],
      apparent_temperature: [2.2, 3.2, 4.2, 5.2],
      precipitation_probability: [10, 20, 30, 40],
      precipitation: [0, 0.2, 0.4, 0.6],
      weather_code: [2, 3, 61, 1],
      wind_speed_10m: [10.5, 12.5, 14.5, 16.5],
      wind_direction_10m: [300, 330, 20, 60],
      wind_gusts_10m: [18, 22.5, 26, 30],
      uv_index: [1, 2, 3, 4],
      is_day: [1, 1, 1, 0],
    },
    daily: {
      time: ['2026-12-18', '2026-12-19'],
      weather_code: [3, 61],
      temperature_2m_max: [8, 6],
      temperature_2m_min: [-2, -3],
      apparent_temperature_max: [5, 3],
      apparent_temperature_min: [-5, -6],
      sunrise: ['2026-12-18T07:28', '2026-12-19T07:29'],
      sunset: ['2026-12-18T16:49', '2026-12-19T16:50'],
      uv_index_max: [2.5, 1.5],
      precipitation_sum: [0, 3.2],
      precipitation_probability_max: [20, 65],
      wind_speed_10m_max: [18, 24],
    },
  };
}

function makeAirQuality(): RawAirQuality {
  return {
    timezone: 'Asia/Shanghai',
    current: {
      time: '2026-12-18T13:00',
      us_aqi: 41,
      european_aqi: 28,
      pm2_5: 11.5,
      pm10: 19,
      ozone: 55,
    },
    hourly: {
      time: ['2026-12-18T13:00', '2026-12-18T14:00', '2026-12-18T15:00'],
      us_aqi: [40, 45, 50],
      european_aqi: [27, 30, 33],
      pm2_5: [11, 12.5, 13],
      pm10: [18, 20, 22],
      ozone: [54, 58, 62],
    },
  };
}

/** A minimum-valid cached bundle (one hour, one day) used for cache/fallback tests. */
function makeCachedBundle(): WeatherBundle {
  return {
    city,
    timezone: 'Asia/Shanghai',
    fetchedAt: BASE_NOW - 3_600_000,
    fromStaleCache: false,
    airQualityAvailable: false,
    current: {
      time: '2026-12-17T08:00',
      temperatureC: 1,
      apparentTemperatureC: -1,
      relativeHumidity: 60,
      dewPointC: -6,
      windSpeedKmh: 8,
      windGustsKmh: 12,
      windDirectionDeg: 90,
      precipitationMm: 0,
      precipitationProbability: 0,
      uvIndex: 0,
      weatherCode: 0,
      isDay: false,
      airQuality: null,
    },
    hourly: [
      {
        time: '2026-12-17T08:00',
        temperatureC: 1,
        apparentTemperatureC: -1,
        relativeHumidity: 60,
        dewPointC: -6,
        windSpeedKmh: 8,
        windGustsKmh: 12,
        windDirectionDeg: 90,
        precipitationMm: 0,
        precipitationProbability: 0,
        uvIndex: 0,
        weatherCode: 0,
        isDay: false,
        airQuality: null,
      },
    ],
    daily: [
      {
        date: '2026-12-17',
        weatherCode: 0,
        tempMaxC: 4,
        tempMinC: -5,
        apparentTempMaxC: 2,
        apparentTempMinC: -8,
        sunrise: '2026-12-17T07:27',
        sunset: '2026-12-17T16:48',
        uvIndexMax: 1,
        precipitationSumMm: 0,
        precipitationProbabilityMax: 0,
        windSpeedMaxKmh: 15,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// fetch mocking helpers (no test ever touches the real network)
// ---------------------------------------------------------------------------

type RouteHandler = (url: URL, init?: RequestInit) => Promise<Response> | Response;

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

function badJsonResponse(): Response {
  return {
    ok: true,
    status: 200,
    json: async () => {
      throw new SyntaxError('Unexpected token in JSON');
    },
  } as unknown as Response;
}

function abortablePending(init?: RequestInit): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) {
      reject(new Error('Expected an AbortSignal on the fetch init'));
      return;
    }
    if (signal.aborted) {
      reject(new DOMException('The operation was aborted.', 'AbortError'));
      return;
    }
    signal.addEventListener('abort', () => {
      reject(new DOMException('The operation was aborted.', 'AbortError'));
    });
  });
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function stubFetch(handlers: { forecast?: RouteHandler; airQuality?: RouteHandler }) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(rawUrl);
    const endpoint = `${url.origin}${url.pathname}`;
    const handler =
      endpoint === FORECAST_ENDPOINT
        ? handlers.forecast
        : endpoint === AIR_QUALITY_ENDPOINT
          ? handlers.airQuality
          : undefined;
    if (!handler) return Promise.reject(new Error(`Unexpected fetch: ${rawUrl}`));
    try {
      return Promise.resolve(handler(url, init));
    } catch (error) {
      return Promise.reject(error);
    }
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

type FetchMock = ReturnType<typeof stubFetch>;

function stubFetchSuccess(
  forecast: RawForecast = makeForecast(),
  airQuality: RawAirQuality = makeAirQuality(),
): FetchMock {
  return stubFetch({
    forecast: () => jsonResponse(forecast),
    airQuality: () => jsonResponse(airQuality),
  });
}

function requestUrl(fetchMock: FetchMock, index: number): URL {
  const input = fetchMock.mock.calls[index]?.[0];
  if (input === undefined) throw new Error(`No fetch call at index ${index}`);
  if (typeof input === 'string') return new URL(input);
  if (input instanceof URL) return new URL(input.toString());
  return new URL(input.url);
}

async function captureError(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error('Expected the promise to reject');
}

function setCurrentField(raw: RawForecast, field: string, value: NullableNumber): void {
  const current = raw.current as unknown as Record<string, unknown> | undefined;
  if (!current) throw new Error('Fixture current is missing');
  current[field] = value;
}

function setHourlyField(
  raw: RawForecast,
  field: string,
  index: number,
  value: NullableNumber | string | null,
): void {
  const hourly = raw.hourly as unknown as
    | Record<string, Array<NullableNumber | string | null> | undefined>
    | undefined;
  const column = hourly?.[field];
  if (!column) throw new Error(`Fixture hourly.${field} is missing`);
  column[index] = value;
}

function setDailyField(
  raw: RawForecast,
  field: string,
  index: number,
  value: NullableNumber | string | null,
): void {
  const daily = raw.daily as unknown as
    | Record<string, Array<NullableNumber | string | null> | undefined>
    | undefined;
  const column = daily?.[field];
  if (!column) throw new Error(`Fixture daily.${field} is missing`);
  column[index] = value;
}

/** Drop the Date.now spy, then install fake timers anchored at BASE_NOW. */
function useFakeClock(): void {
  vi.restoreAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(BASE_NOW);
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Date, 'now').mockReturnValue(BASE_NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const CURRENT_CORE_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'precipitation',
  'weather_code',
  'wind_speed_10m',
  'wind_direction_10m',
  'wind_gusts_10m',
  'is_day',
] as const;

const HOURLY_CORE_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'dew_point_2m',
  'wind_speed_10m',
  'wind_direction_10m',
  'weather_code',
  'is_day',
] as const;

const HOURLY_AUX_FIELDS = [
  'precipitation',
  'precipitation_probability',
  'wind_gusts_10m',
  'uv_index',
] as const;

const DAILY_CORE_FIELDS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'apparent_temperature_max',
  'apparent_temperature_min',
  'sunrise',
  'sunset',
] as const;

const DAILY_AUX_FIELDS = [
  'uv_index_max',
  'precipitation_sum',
  'precipitation_probability_max',
  'wind_speed_10m_max',
] as const;

const AQ_FIELD_KEYS = ['us_aqi', 'european_aqi', 'pm2_5', 'pm10', 'ozone'] as const;

const AQ_CURRENT_POINT = { usAqi: 41, europeanAqi: 28, pm25: 11.5, pm10: 19, ozone: 55 };
const AQ_HOUR_13 = { usAqi: 40, europeanAqi: 27, pm25: 11, pm10: 18, ozone: 54 };
const AQ_HOUR_14 = { usAqi: 45, europeanAqi: 30, pm25: 12.5, pm10: 20, ozone: 58 };
const AQ_HOUR_15 = { usAqi: 50, europeanAqi: 33, pm25: 13, pm10: 22, ozone: 62 };

// ---------------------------------------------------------------------------
// Normal fetch + mapping
// ---------------------------------------------------------------------------

describe('fetchWeatherBundle: requests, mapping and cache write', () => {
  it('sends both SPEC requests in parallel, prefers AQ current, and maps the merged bundle', async () => {
    const forecast = makeForecast();
    const forecastDeferred = deferred<Response>();
    const airQualityDeferred = deferred<Response>();
    const fetchMock = stubFetch({
      forecast: () => forecastDeferred.promise,
      airQuality: () => airQualityDeferred.promise,
    });

    const pending = fetchWeatherBundle(city);

    // Both requests are dispatched before either response resolves (Promise.allSettled).
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
    expect(fetchMock.mock.calls[1]?.[1]?.signal).toBeInstanceOf(AbortSignal);
    // Each request owns an independent AbortController.
    expect(fetchMock.mock.calls[0]?.[1]?.signal).not.toBe(fetchMock.mock.calls[1]?.[1]?.signal);

    const forecastUrl = requestUrl(fetchMock, 0);
    expect(`${forecastUrl.origin}${forecastUrl.pathname}`).toBe(FORECAST_ENDPOINT);
    expect(forecastUrl.searchParams.get('latitude')).toBe('39.9042');
    expect(forecastUrl.searchParams.get('longitude')).toBe('116.4074');
    expect(forecastUrl.searchParams.get('current')).toBe(FORECAST_CURRENT);
    expect(forecastUrl.searchParams.get('hourly')).toBe(FORECAST_HOURLY);
    expect(forecastUrl.searchParams.get('daily')).toBe(FORECAST_DAILY);
    expect(forecastUrl.searchParams.get('timezone')).toBe('auto');
    expect(forecastUrl.searchParams.get('forecast_days')).toBe('7');

    const airQualityUrl = requestUrl(fetchMock, 1);
    expect(`${airQualityUrl.origin}${airQualityUrl.pathname}`).toBe(AIR_QUALITY_ENDPOINT);
    expect(airQualityUrl.searchParams.get('latitude')).toBe('39.9042');
    expect(airQualityUrl.searchParams.get('longitude')).toBe('116.4074');
    expect(airQualityUrl.searchParams.get('current')).toBe(AIR_QUALITY_FIELDS);
    expect(airQualityUrl.searchParams.get('hourly')).toBe(AIR_QUALITY_FIELDS);
    expect(airQualityUrl.searchParams.get('timezone')).toBe('auto');
    expect(airQualityUrl.searchParams.get('forecast_days')).toBe('5');

    forecastDeferred.resolve(jsonResponse(forecast));
    airQualityDeferred.resolve(jsonResponse(makeAirQuality()));
    const bundle = await pending;

    expect(bundle.city).toEqual(city);
    expect(bundle.timezone).toBe('Asia/Shanghai');
    expect(bundle.fetchedAt).toBe(BASE_NOW);
    expect(bundle.fromStaleCache).toBe(false);
    expect(bundle.airQualityAvailable).toBe(true);

    // current.time 14:15 is truncated to 14:00 and dewPoint/uv/precipProb come from the 14:00 hour.
    expect(bundle.current).toEqual({
      time: '2026-12-18T14:00',
      temperatureC: 5.5,
      apparentTemperatureC: 3.2,
      relativeHumidity: 48,
      dewPointC: -4,
      windSpeedKmh: 12.5,
      windGustsKmh: 22.5,
      windDirectionDeg: 330,
      precipitationMm: 0.2,
      precipitationProbability: 20,
      uvIndex: 2,
      weatherCode: 3,
      isDay: true,
      // AQ current (its time is 13:00, not 14:15) wins over the 14:00 hourly map point.
      airQuality: AQ_CURRENT_POINT,
    });

    expect(bundle.hourly.map((hour) => hour.time)).toEqual([
      '2026-12-18T13:00',
      '2026-12-18T14:00',
      '2026-12-18T15:00',
      '2026-12-18T16:00',
    ]);
    expect(bundle.hourly[1]).toEqual({
      time: '2026-12-18T14:00',
      temperatureC: 5.5,
      apparentTemperatureC: 3.2,
      relativeHumidity: 48,
      dewPointC: -4,
      windSpeedKmh: 12.5,
      windGustsKmh: 22.5,
      windDirectionDeg: 330,
      precipitationMm: 0.2,
      precipitationProbability: 20,
      uvIndex: 2,
      weatherCode: 3,
      isDay: true,
      // Hourly AQ always matches by exact hourly.time, independent of AQ current.
      airQuality: AQ_HOUR_14,
    });
    expect(bundle.hourly[0].airQuality).toEqual(AQ_HOUR_13);
    expect(bundle.hourly[2].airQuality).toEqual(AQ_HOUR_15);
    // 16:00 is not present in the AQ hourly map → null; is_day 0 → false.
    expect(bundle.hourly[3].airQuality).toBeNull();
    expect(bundle.hourly[3].isDay).toBe(false);

    expect(bundle.daily).toEqual([
      {
        date: '2026-12-18',
        weatherCode: 3,
        tempMaxC: 8,
        tempMinC: -2,
        apparentTempMaxC: 5,
        apparentTempMinC: -5,
        sunrise: '2026-12-18T07:28',
        sunset: '2026-12-18T16:49',
        uvIndexMax: 2.5,
        precipitationSumMm: 0,
        precipitationProbabilityMax: 20,
        windSpeedMaxKmh: 18,
      },
      {
        date: '2026-12-19',
        weatherCode: 61,
        tempMaxC: 6,
        tempMinC: -3,
        apparentTempMaxC: 3,
        apparentTempMinC: -6,
        sunrise: '2026-12-19T07:29',
        sunset: '2026-12-19T16:50',
        uvIndexMax: 1.5,
        precipitationSumMm: 3.2,
        precipitationProbabilityMax: 65,
        windSpeedMaxKmh: 24,
      },
    ]);

    // Fresh success is cached as { savedAt: fetchedAt, bundle } under the SPEC key.
    const rawCache = localStorage.getItem('runcast:weather_cache:v1:preset:beijing');
    expect(rawCache).not.toBeNull();
    expect(JSON.parse(rawCache ?? 'null')).toEqual({ savedAt: BASE_NOW, bundle });
    expect(readWeatherCache(city.id)).toEqual({ savedAt: BASE_NOW, bundle });
  });

  it('uses the first hourly row at/after the current hour when the exact hour was dropped', async () => {
    const raw = makeForecast();
    // Drop 14:00 (core dew_point_2m null) → alignment falls forward to 15:00.
    setHourlyField(raw, 'dew_point_2m', 1, null);
    stubFetchSuccess(raw, makeAirQuality());

    const bundle = await fetchWeatherBundle(city);

    expect(bundle.current.time).toBe('2026-12-18T14:00');
    expect(bundle.current.dewPointC).toBe(-3);
    expect(bundle.current.uvIndex).toBe(3);
    expect(bundle.current.precipitationProbability).toBe(30);
    expect(bundle.hourly.map((hour) => hour.time)).toEqual([
      '2026-12-18T13:00',
      '2026-12-18T15:00',
      '2026-12-18T16:00',
    ]);
  });

  it('falls back to the first hourly row (index 0) when no hourly time is at/after the current hour', async () => {
    const raw = makeForecast();
    if (raw.current) raw.current.time = '2026-12-19T00:15';
    stubFetchSuccess(raw, makeAirQuality());

    const bundle = await fetchWeatherBundle(city);

    expect(bundle.current.time).toBe('2026-12-19T00:00');
    expect(bundle.current.dewPointC).toBe(-5);
    expect(bundle.current.uvIndex).toBe(1);
    expect(bundle.current.precipitationProbability).toBe(10);
  });

  it('maps is_day 0/1 to booleans for current and hourly', async () => {
    const raw = makeForecast();
    if (raw.current) raw.current.is_day = 0;
    if (raw.hourly?.is_day) raw.hourly.is_day = [0, 1, 0, 1];
    stubFetchSuccess(raw, makeAirQuality());

    const bundle = await fetchWeatherBundle(city);

    expect(bundle.current.isDay).toBe(false);
    expect(bundle.hourly.map((hour) => hour.isDay)).toEqual([false, true, false, true]);
  });
});

// ---------------------------------------------------------------------------
// Cache: fresh hit, TTL, force refresh, fallback without write-back
// ---------------------------------------------------------------------------

describe('fetchWeatherBundle: caching and fallback', () => {
  const key = weatherCacheKey('preset:beijing');

  it('returns a fresh cache directly without any fetch and without rewriting it', async () => {
    const cached = makeCachedBundle();
    writeWeatherCache(city.id, cached, BASE_NOW - 599_999); // 1 ms before expiry
    const rawBefore = localStorage.getItem(key);
    const fetchMock = stubFetch({});

    const result = await fetchWeatherBundle(city);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toEqual(cached);
    expect(result.fromStaleCache).toBe(false);
    expect(result.fetchedAt).toBe(cached.fetchedAt);
    expect(localStorage.getItem(key)).toBe(rawBefore);
  });

  it('treats the cache as expired at exactly 600,000 ms, refetches and overwrites it', async () => {
    const cached = makeCachedBundle();
    writeWeatherCache(city.id, cached, BASE_NOW - 600_000);
    const fetchMock = stubFetchSuccess();

    const result = await fetchWeatherBundle(city);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.fromStaleCache).toBe(false);
    expect(result.fetchedAt).toBe(BASE_NOW);
    expect(result.current.time).toBe('2026-12-18T14:00');
    expect(result.hourly).toHaveLength(4);
    expect(readWeatherCache(city.id)).toEqual({ savedAt: BASE_NOW, bundle: result });
  });

  it('forceRefresh bypasses a fresh cache and overwrites it on success', async () => {
    writeWeatherCache(city.id, makeCachedBundle(), BASE_NOW - 1_000);
    const fetchMock = stubFetchSuccess();

    const result = await fetchWeatherBundle(city, { forceRefresh: true });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.fetchedAt).toBe(BASE_NOW);
    expect(result.fromStaleCache).toBe(false);
    expect(result.hourly).toHaveLength(4);
    expect(result.current.airQuality).toEqual(AQ_CURRENT_POINT);
    expect(readWeatherCache(city.id)).toEqual({ savedAt: BASE_NOW, bundle: result });
  });

  it('forceRefresh failure returns the previous fresh cache as stale, keeping fetchedAt and not writing back', async () => {
    const cached = makeCachedBundle();
    writeWeatherCache(city.id, cached, BASE_NOW - 1_000);
    const rawBefore = localStorage.getItem(key);
    const fetchMock = stubFetch({
      forecast: () => Promise.reject(new TypeError('Failed to fetch')),
      airQuality: () => jsonResponse(makeAirQuality()),
    });

    const result = await fetchWeatherBundle(city, { forceRefresh: true });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ ...cached, fromStaleCache: true });
    expect(result.fromStaleCache).toBe(true);
    expect(result.fetchedAt).toBe(cached.fetchedAt);
    // Storage is byte-for-byte unchanged: no write-back of the stale marker.
    expect(localStorage.getItem(key)).toBe(rawBefore);
    expect(readWeatherCache(city.id)).toEqual({ savedAt: BASE_NOW - 1_000, bundle: cached });
    expect(readWeatherCache(city.id)?.bundle.fromStaleCache).toBe(false);
  });

  it('expired cache + Forecast HTTP failure returns the stale cache with its original fetchedAt and no write-back', async () => {
    const cached = makeCachedBundle();
    writeWeatherCache(city.id, cached, BASE_NOW - 700_000);
    const rawBefore = localStorage.getItem(key);
    stubFetch({
      forecast: () => jsonResponse({}, 500),
      airQuality: () => jsonResponse(makeAirQuality()),
    });

    const result = await fetchWeatherBundle(city);

    expect(result).toEqual({ ...cached, fromStaleCache: true });
    expect(result.fetchedAt).toBe(cached.fetchedAt);
    expect(localStorage.getItem(key)).toBe(rawBefore);
    expect(readWeatherCache(city.id)?.savedAt).toBe(BASE_NOW - 700_000);
    expect(readWeatherCache(city.id)?.bundle.fromStaleCache).toBe(false);
  });

  it('expired cache + invalid Forecast payload falls back too', async () => {
    const cached = makeCachedBundle();
    writeWeatherCache(city.id, cached, BASE_NOW - 700_000);
    const raw = makeForecast();
    if (raw.current) raw.current.temperature_2m = null;
    stubFetch({
      forecast: () => jsonResponse(raw),
      airQuality: () => jsonResponse(makeAirQuality()),
    });

    await expect(fetchWeatherBundle(city)).resolves.toEqual({ ...cached, fromStaleCache: true });
  });

  it('ignores a corrupted cache and overwrites it after a successful fetch', async () => {
    localStorage.setItem(key, '{broken json');
    stubFetchSuccess();

    const bundle = await fetchWeatherBundle(city);

    expect(bundle.fromStaleCache).toBe(false);
    expect(bundle.fetchedAt).toBe(BASE_NOW);
    expect(readWeatherCache(city.id)).toEqual({ savedAt: BASE_NOW, bundle });
  });

  it('treats a structurally incomplete cache as absent when Forecast fails', async () => {
    localStorage.setItem(
      key,
      JSON.stringify({ savedAt: BASE_NOW, bundle: { city, timezone: 'Asia/Shanghai' } }),
    );
    stubFetch({
      forecast: () => jsonResponse({}, 500),
      airQuality: () => jsonResponse(makeAirQuality()),
    });

    const error = await captureError(fetchWeatherBundle(city));

    expect(error).toBeInstanceOf(WeatherFetchError);
    expect(error.message).toContain('北京');
  });
});

// ---------------------------------------------------------------------------
// Forecast missing values (SPEC §4.5.2)
// ---------------------------------------------------------------------------

describe('fetchWeatherBundle: Forecast null handling', () => {
  const key = weatherCacheKey('preset:beijing');

  it.each([...CURRENT_CORE_FIELDS])(
    'treats the whole Forecast as invalid when current.%s is null',
    async (field) => {
      const raw = makeForecast();
      setCurrentField(raw, field, null);
      stubFetch({
        forecast: () => jsonResponse(raw),
        airQuality: () => jsonResponse(makeAirQuality()),
      });

      const error = await captureError(fetchWeatherBundle(city));

      expect(error).toBeInstanceOf(WeatherFetchError);
      expect(error.message).toContain('北京');
      expect(error.message).toContain('预报数据无效');
      expect(localStorage.getItem(key)).toBeNull();
    },
  );

  const invalidForecastCases: Array<[string, (raw: RawForecast) => void]> = [
    [
      'current.apparent_temperature is missing',
      (raw) => {
        delete raw.current?.apparent_temperature;
      },
    ],
    [
      'timezone is missing',
      (raw) => {
        delete raw.timezone;
      },
    ],
    [
      'current is missing',
      (raw) => {
        delete raw.current;
      },
    ],
    [
      'current.time is missing',
      (raw) => {
        delete raw.current?.time;
      },
    ],
    [
      'every hourly row is filtered out',
      (raw) => {
        raw.hourly = { time: raw.hourly?.time ?? [] };
      },
    ],
    [
      'every daily row is filtered out',
      (raw) => {
        raw.daily = { time: raw.daily?.time ?? [] };
      },
    ],
  ];

  it.each(invalidForecastCases)('treats the Forecast as invalid when %s', async (_label, mutate) => {
    const raw = makeForecast();
    mutate(raw);
    stubFetch({
      forecast: () => jsonResponse(raw),
      airQuality: () => jsonResponse(makeAirQuality()),
    });

    const error = await captureError(fetchWeatherBundle(city));

    expect(error).toBeInstanceOf(WeatherFetchError);
    expect(error.message).toContain('预报数据无效');
    expect(error.message).toContain('北京');
    expect(localStorage.getItem(key)).toBeNull();
  });

  it.each([...HOURLY_CORE_FIELDS])(
    'drops an hourly row whose core field %s is null',
    async (field) => {
      const raw = makeForecast();
      setHourlyField(raw, field, 2, null); // 15:00 row
      stubFetchSuccess(raw, makeAirQuality());

      const bundle = await fetchWeatherBundle(city);

      expect(bundle.hourly.map((hour) => hour.time)).toEqual([
        '2026-12-18T13:00',
        '2026-12-18T14:00',
        '2026-12-18T16:00',
      ]);
      // Dropping a row never shifts column alignment for the remaining hours.
      expect(bundle.hourly[2]).toMatchObject({
        time: '2026-12-18T16:00',
        temperatureC: 7.5,
        weatherCode: 1,
      });
      expect(bundle.daily).toHaveLength(2);
    },
  );

  it('maps null hourly auxiliary fields to 0 without dropping the row', async () => {
    const raw = makeForecast();
    setHourlyField(raw, 'uv_index', 1, null); // 14:00: aligned current hour, partial aux null
    for (const field of HOURLY_AUX_FIELDS) setHourlyField(raw, field, 3, null); // 16:00: all aux null
    stubFetchSuccess(raw, makeAirQuality());

    const bundle = await fetchWeatherBundle(city);

    expect(bundle.hourly).toHaveLength(4);
    expect(bundle.current.uvIndex).toBe(0);
    expect(bundle.hourly[1]).toMatchObject({
      time: '2026-12-18T14:00',
      windGustsKmh: 22.5,
      precipitationMm: 0.2,
      precipitationProbability: 20,
      uvIndex: 0,
    });
    expect(bundle.hourly[3]).toMatchObject({
      time: '2026-12-18T16:00',
      windGustsKmh: 0,
      precipitationMm: 0,
      precipitationProbability: 0,
      uvIndex: 0,
      weatherCode: 1,
      isDay: false,
    });
    expect(bundle.hourly[2]).toMatchObject({
      windGustsKmh: 26,
      precipitationMm: 0.4,
      precipitationProbability: 30,
      uvIndex: 3,
    });
  });

  it.each([...DAILY_CORE_FIELDS])(
    'drops a daily row whose core field %s is null (missing days are not fabricated)',
    async (field) => {
      const raw = makeForecast();
      setDailyField(raw, field, 1, null); // 2026-12-19 row
      stubFetchSuccess(raw, makeAirQuality());

      const bundle = await fetchWeatherBundle(city);

      expect(bundle.daily.map((day) => day.date)).toEqual(['2026-12-18']);
    },
  );

  it('maps null daily auxiliary fields to 0 without dropping the day', async () => {
    const raw = makeForecast();
    for (const field of DAILY_AUX_FIELDS) setDailyField(raw, field, 1, null);
    stubFetchSuccess(raw, makeAirQuality());

    const bundle = await fetchWeatherBundle(city);

    expect(bundle.daily).toHaveLength(2);
    expect(bundle.daily[1]).toEqual({
      date: '2026-12-19',
      weatherCode: 61,
      tempMaxC: 6,
      tempMinC: -3,
      apparentTempMaxC: 3,
      apparentTempMinC: -6,
      sunrise: '2026-12-19T07:29',
      sunset: '2026-12-19T16:50',
      uvIndexMax: 0,
      precipitationSumMm: 0,
      precipitationProbabilityMax: 0,
      windSpeedMaxKmh: 0,
    });
  });
});

// ---------------------------------------------------------------------------
// Air quality: current priority, hourly map fallback, partial/all null, failures
// ---------------------------------------------------------------------------

describe('fetchWeatherBundle: Air Quality mapping and degradation', () => {
  const fallbackCases: Array<[string, (aq: RawAirQuality) => void]> = [
    [
      'AQ current is missing',
      (aq) => {
        delete aq.current;
      },
    ],
    [
      'AQ current fields are all null',
      (aq) => {
        if (!aq.current) return;
        for (const field of AQ_FIELD_KEYS) aq.current[field] = null;
      },
    ],
  ];

  it.each(fallbackCases)(
    'falls back to the hourly AQ map for current.airQuality when %s',
    async (_label, mutate) => {
      const aq = makeAirQuality();
      mutate(aq);
      stubFetchSuccess(makeForecast(), aq);

      const bundle = await fetchWeatherBundle(city);

      expect(bundle.airQualityAvailable).toBe(true);
      expect(bundle.current.airQuality).toEqual(AQ_HOUR_14);
      // Hourly AQ still uses exact hourly.time matches.
      expect(bundle.hourly[0].airQuality).toEqual(AQ_HOUR_13);
      expect(bundle.hourly[1].airQuality).toEqual(AQ_HOUR_14);
      expect(bundle.hourly[3].airQuality).toBeNull();
    },
  );

  it('preserves non-null AQ values when only some current/hourly fields are null', async () => {
    const aq = makeAirQuality();
    if (aq.current) {
      aq.current.us_aqi = 55;
      aq.current.european_aqi = null;
      aq.current.pm2_5 = 15.5;
      aq.current.pm10 = null;
      aq.current.ozone = null;
    }
    const hourly = aq.hourly;
    if (hourly) {
      hourly.us_aqi![1] = null;
      hourly.european_aqi![1] = 31;
      hourly.pm2_5![1] = null;
      hourly.pm10![1] = 44;
      hourly.ozone![1] = null;
    }
    stubFetchSuccess(makeForecast(), aq);

    const bundle = await fetchWeatherBundle(city);

    expect(bundle.airQualityAvailable).toBe(true);
    expect(bundle.current.airQuality).toEqual({
      usAqi: 55,
      europeanAqi: null,
      pm25: 15.5,
      pm10: null,
      ozone: null,
    });
    expect(bundle.hourly[1].airQuality).toEqual({
      usAqi: null,
      europeanAqi: 31,
      pm25: null,
      pm10: 44,
      ozone: null,
    });
    expect(bundle.hourly[0].airQuality).toEqual(AQ_HOUR_13);
    expect(bundle.hourly[2].airQuality).toEqual(AQ_HOUR_15);
    const stored = readWeatherCache(city.id);
    expect(stored?.bundle.airQualityAvailable).toBe(true);
    expect(stored?.bundle.current.airQuality).toEqual(bundle.current.airQuality);
  });

  it('marks AQ unavailable and clears every airQuality when all AQ fields are null, still caching the bundle', async () => {
    const aq = makeAirQuality();
    if (aq.current) {
      for (const field of AQ_FIELD_KEYS) aq.current[field] = null;
    }
    const hourly = aq.hourly;
    if (hourly) {
      for (const field of AQ_FIELD_KEYS) hourly[field]?.fill(null);
    }
    stubFetchSuccess(makeForecast(), aq);

    const bundle = await fetchWeatherBundle(city);

    expect(bundle.airQualityAvailable).toBe(false);
    expect(bundle.fromStaleCache).toBe(false);
    expect(bundle.fetchedAt).toBe(BASE_NOW);
    expect(bundle.current.airQuality).toBeNull();
    expect(bundle.hourly).toHaveLength(4);
    expect(bundle.hourly.every((hour) => hour.airQuality === null)).toBe(true);
    expect(bundle.current.temperatureC).toBe(5.5); // weather data unaffected
    expect(readWeatherCache(city.id)).toEqual({ savedAt: BASE_NOW, bundle });
    expect(readWeatherCache(city.id)?.bundle.airQualityAvailable).toBe(false);
  });

  async function expectAqDegradation(handler: RouteHandler): Promise<void> {
    stubFetch({
      forecast: () => jsonResponse(makeForecast()),
      airQuality: handler,
    });

    const bundle = await fetchWeatherBundle(city);

    expect(bundle.airQualityAvailable).toBe(false);
    expect(bundle.fromStaleCache).toBe(false);
    expect(bundle.fetchedAt).toBe(BASE_NOW);
    expect(bundle.current.temperatureC).toBe(5.5);
    expect(bundle.current.airQuality).toBeNull();
    expect(bundle.hourly).toHaveLength(4);
    expect(bundle.hourly.every((hour) => hour.airQuality === null)).toBe(true);
    expect(readWeatherCache(city.id)).toEqual({ savedAt: BASE_NOW, bundle });
    expect(readWeatherCache(city.id)?.bundle.airQualityAvailable).toBe(false);
  }

  it('degrades gracefully when the AQ request fails at the network level', async () => {
    await expectAqDegradation(() => Promise.reject(new TypeError('Failed to fetch')));
  });

  it('degrades gracefully when the AQ request returns a non-2xx HTTP status', async () => {
    await expectAqDegradation(() => jsonResponse({}, 503));
  });

  it('degrades gracefully when the AQ response JSON is malformed', async () => {
    await expectAqDegradation(() => badJsonResponse());
  });

  it('degrades gracefully when the AQ payload carries no usable data', async () => {
    await expectAqDegradation(() => jsonResponse({}));
  });

  it('degrades gracefully when the AQ request times out after 10 seconds', async () => {
    useFakeClock();
    let aqSignal: AbortSignal | undefined;
    const fetchMock = stubFetch({
      forecast: () => jsonResponse(makeForecast()),
      airQuality: (_url, init) => {
        aqSignal = init?.signal ?? undefined;
        return abortablePending(init);
      },
    });

    const pending = fetchWeatherBundle(city);
    await vi.advanceTimersByTimeAsync(10_000);
    const bundle = await pending;

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(aqSignal).toBeInstanceOf(AbortSignal);
    expect(aqSignal?.aborted).toBe(true);
    expect(bundle.airQualityAvailable).toBe(false);
    expect(bundle.fromStaleCache).toBe(false);
    expect(bundle.fetchedAt).toBe(BASE_NOW + 10_000);
    expect(bundle.current.temperatureC).toBe(5.5);
    expect(bundle.current.airQuality).toBeNull();
    expect(bundle.hourly.every((hour) => hour.airQuality === null)).toBe(true);
    expect(readWeatherCache(city.id)).toEqual({ savedAt: BASE_NOW + 10_000, bundle });
  });
});

// ---------------------------------------------------------------------------
// Forecast failures: error messages and timeout
// ---------------------------------------------------------------------------

describe('fetchWeatherBundle: Forecast failures with no cache', () => {
  const key = weatherCacheKey('preset:beijing');

  it('throws WeatherFetchError with the city name and HTTP reason on a non-2xx response', async () => {
    const fetchMock = stubFetch({
      forecast: () => jsonResponse({}, 503),
      airQuality: () => jsonResponse(makeAirQuality()),
    });

    const error = await captureError(fetchWeatherBundle(city));

    expect(error).toBeInstanceOf(WeatherFetchError);
    expect(error.name).toBe('WeatherFetchError');
    expect(error.message).toContain('北京');
    expect(error.message).toContain('HTTP 503');
    expect(error.message).toContain('无可用本地缓存');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('throws WeatherFetchError with a Chinese reason on a network failure', async () => {
    stubFetch({
      forecast: () => Promise.reject(new TypeError('Failed to fetch')),
      airQuality: () => jsonResponse(makeAirQuality()),
    });

    const error = await captureError(fetchWeatherBundle(city));

    expect(error).toBeInstanceOf(WeatherFetchError);
    expect(error.message).toContain('北京');
    expect(error.message).toContain('网络请求失败');
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('throws WeatherFetchError when the Forecast JSON cannot be parsed', async () => {
    stubFetch({
      forecast: () => badJsonResponse(),
      airQuality: () => jsonResponse(makeAirQuality()),
    });

    const error = await captureError(fetchWeatherBundle(city));

    expect(error).toBeInstanceOf(WeatherFetchError);
    expect(error.message).toContain('北京');
    expect(error.message).toContain('响应数据解析失败');
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('throws WeatherFetchError when the Forecast payload is not an object', async () => {
    stubFetch({
      forecast: () => jsonResponse('not-a-forecast'),
      airQuality: () => jsonResponse(makeAirQuality()),
    });

    const error = await captureError(fetchWeatherBundle(city));

    expect(error).toBeInstanceOf(WeatherFetchError);
    expect(error.message).toContain('预报数据无效');
  });

  it('throws WeatherFetchError when the Forecast request times out after 10 seconds', async () => {
    useFakeClock();
    let forecastSignal: AbortSignal | undefined;
    const fetchMock = stubFetch({
      forecast: (_url, init) => {
        forecastSignal = init?.signal ?? undefined;
        return abortablePending(init);
      },
      airQuality: () => jsonResponse(makeAirQuality()),
    });

    const pending = fetchWeatherBundle(city);
    const errorPromise = captureError(pending);
    await vi.advanceTimersByTimeAsync(10_000);
    const error = await errorPromise;

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(forecastSignal).toBeInstanceOf(AbortSignal);
    expect(forecastSignal?.aborted).toBe(true);
    expect(error).toBeInstanceOf(WeatherFetchError);
    expect(error.message).toContain('北京');
    expect(error.message).toContain('请求超时');
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('uses an independent 10 second timeout per request (AQ timeout does not cancel a slow Forecast)', async () => {
    useFakeClock();
    const forecastDeferred = deferred<Response>();
    let forecastSignal: AbortSignal | undefined;
    let aqSignal: AbortSignal | undefined;
    const fetchMock = stubFetch({
      forecast: (_url, init) => {
        forecastSignal = init?.signal ?? undefined;
        return forecastDeferred.promise;
      },
      airQuality: (_url, init) => {
        aqSignal = init?.signal ?? undefined;
        return abortablePending(init);
      },
    });

    const pending = fetchWeatherBundle(city);

    // At 9s the Forecast resolves successfully, before its own 10s deadline.
    await vi.advanceTimersByTimeAsync(9_000);
    expect(forecastSignal?.aborted).toBe(false);
    forecastDeferred.resolve(jsonResponse(makeForecast()));
    await vi.advanceTimersByTimeAsync(0);
    expect(forecastSignal?.aborted).toBe(false);

    // At 10s only the still-pending AQ request is aborted; the settled Forecast is unaffected.
    await vi.advanceTimersByTimeAsync(1_000);
    expect(aqSignal?.aborted).toBe(true);
    expect(forecastSignal?.aborted).toBe(false);

    const bundle = await pending;

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(bundle.airQualityAvailable).toBe(false);
    expect(bundle.fromStaleCache).toBe(false);
    expect(bundle.fetchedAt).toBe(BASE_NOW + 10_000);
    expect(bundle.current.temperatureC).toBe(5.5);
    expect(bundle.hourly.every((hour) => hour.airQuality === null)).toBe(true);
  });
});
