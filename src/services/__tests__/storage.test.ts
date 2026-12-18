import type { City, WeatherBundle } from '@/types';
import {
  MAX_FAVORITES,
  STORAGE_KEYS,
  WEATHER_CACHE_PRUNE_AGE_MS,
  WEATHER_CACHE_TTL_MS,
  isWeatherCacheFresh,
  loadFavorites,
  loadLastCity,
  pruneExpiredWeatherCache,
  readWeatherCache,
  saveFavorites,
  saveLastCity,
  weatherCacheKey,
  writeWeatherCache,
} from '../storage';

const beijing: City = {
  id: 'preset:beijing',
  name: '北京',
  admin1: '北京市',
  country: '中国',
  countryCode: 'CN',
  latitude: 39.9042,
  longitude: 116.4074,
  timezone: 'Asia/Shanghai',
};

const tokyo: City = {
  id: 'geo:1850147',
  name: '东京',
  country: '日本',
  latitude: 35.6762,
  longitude: 139.6503,
};

function makeCity(index: number): City {
  return {
    id: `geo:${1000 + index}`,
    name: `城市${index}`,
    country: '测试国',
    latitude: 10 + index,
    longitude: 20 + index,
  };
}

function makeBundle(overrides: Partial<WeatherBundle> = {}): WeatherBundle {
  const bundle: WeatherBundle = {
    city: beijing,
    timezone: 'Asia/Shanghai',
    fetchedAt: 1_700_000_000_000,
    fromStaleCache: false,
    airQualityAvailable: true,
    current: {
      time: '2026-12-18T14:00',
      temperatureC: 3.5,
      apparentTemperatureC: 1.2,
      relativeHumidity: 45,
      dewPointC: -7.5,
      windSpeedKmh: 12,
      windGustsKmh: 20,
      windDirectionDeg: 320,
      precipitationMm: 0,
      precipitationProbability: 10,
      uvIndex: 2,
      weatherCode: 1,
      isDay: true,
      airQuality: { usAqi: 42, europeanAqi: 28, pm25: 12, pm10: 20, ozone: 60 },
    },
    hourly: [
      {
        time: '2026-12-18T14:00',
        temperatureC: 3.5,
        apparentTemperatureC: 1.2,
        relativeHumidity: 45,
        dewPointC: -7.5,
        windSpeedKmh: 12,
        windGustsKmh: 20,
        windDirectionDeg: 320,
        precipitationMm: 0,
        precipitationProbability: 10,
        uvIndex: 2,
        weatherCode: 1,
        isDay: true,
        airQuality: { usAqi: 42, europeanAqi: 28, pm25: 12, pm10: 20, ozone: 60 },
      },
      {
        time: '2026-12-18T15:00',
        temperatureC: 4.5,
        apparentTemperatureC: 2.2,
        relativeHumidity: 44,
        dewPointC: -6.5,
        windSpeedKmh: 13,
        windGustsKmh: 21,
        windDirectionDeg: 330,
        precipitationMm: 0.2,
        precipitationProbability: 20,
        uvIndex: 3,
        weatherCode: 2,
        isDay: true,
        airQuality: null,
      },
    ],
    daily: [
      {
        date: '2026-12-18',
        weatherCode: 1,
        tempMaxC: 5,
        tempMinC: -4,
        apparentTempMaxC: 2,
        apparentTempMinC: -7,
        sunrise: '2026-12-18T07:28',
        sunset: '2026-12-18T16:49',
        uvIndexMax: 2.5,
        precipitationSumMm: 0,
        precipitationProbabilityMax: 10,
        windSpeedMaxKmh: 18,
      },
    ],
  };
  return { ...bundle, ...overrides };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('storage keys and constants (SPEC §7.1)', () => {
  it('uses the exact localStorage keys from the spec', () => {
    expect(STORAGE_KEYS.favorites).toBe('runcast:favorites:v1');
    expect(STORAGE_KEYS.lastCity).toBe('runcast:last_city:v1');
    expect(STORAGE_KEYS.weatherCachePrefix).toBe('runcast:weather_cache:v1:');
    expect(weatherCacheKey('preset:beijing')).toBe('runcast:weather_cache:v1:preset:beijing');
    expect(MAX_FAVORITES).toBe(8);
    expect(WEATHER_CACHE_TTL_MS).toBe(600_000);
  });
});

describe('favorites', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('round-trips favorite cities and caps them at 8 (first 8 win, order preserved)', () => {
    const cities = Array.from({ length: 10 }, (_, index) => makeCity(index));

    expect(saveFavorites(cities)).toBe(true);
    const loaded = loadFavorites();

    expect(loaded).toHaveLength(8);
    expect(loaded).toEqual(cities.slice(0, 8));
    // Order and full City fields (optional ones included) survive the round-trip.
    expect(loaded[0]).toEqual(cities[0]);
    expect(loaded[7]).toEqual(cities[7]);
  });

  it('persists under runcast:favorites:v1 and overwrites the previous list', () => {
    saveFavorites([beijing]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.favorites) ?? 'null')).toEqual([beijing]);

    saveFavorites([tokyo, beijing]);
    expect(loadFavorites()).toEqual([tokyo, beijing]);

    saveFavorites([]);
    expect(loadFavorites()).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEYS.favorites)).toBe('[]');
  });

  it('returns [] when nothing is stored', () => {
    expect(loadFavorites()).toEqual([]);
  });

  it('ignores a corrupted favorites JSON value', () => {
    localStorage.setItem(STORAGE_KEYS.favorites, '{not valid json');
    expect(() => loadFavorites()).not.toThrow();
    expect(loadFavorites()).toEqual([]);
  });

  it.each([
    ['an object', '{"id":"preset:beijing"}'],
    ['a string', '"hello"'],
    ['a number', '42'],
    ['null', 'null'],
  ])('returns [] when the stored favorites value is %s', (_label, raw) => {
    localStorage.setItem(STORAGE_KEYS.favorites, raw);
    expect(loadFavorites()).toEqual([]);
  });

  it('filters invalid entries, de-duplicates by id and caps over-long stored lists at 8', () => {
    const raw = [
      beijing,
      beijing,
      { id: 'broken', name: '坏数据' },
      { ...tokyo, latitude: '35.6' },
      tokyo,
      ...Array.from({ length: 10 }, (_, index) => makeCity(index)),
    ];
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(raw));

    const loaded = loadFavorites();

    expect(loaded).toHaveLength(8);
    expect(loaded[0]).toEqual(beijing);
    expect(loaded[1]).toEqual(tokyo);
    expect(loaded.some((city) => city.id === 'broken')).toBe(false);
    expect(loaded.map((city) => city.id)).toEqual([
      'preset:beijing',
      'geo:1850147',
      ...Array.from({ length: 6 }, (_, index) => `geo:${1000 + index}`),
    ]);
  });

  it('drops invalid entries and duplicates on save and never stores more than 8', () => {
    const mixed = [
      beijing,
      beijing,
      { id: 'broken', name: '坏数据', latitude: 1, longitude: 2 },
      tokyo,
      ...Array.from({ length: 9 }, (_, index) => makeCity(index)),
    ] as unknown as City[];

    expect(saveFavorites(mixed)).toBe(true);

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.favorites) ?? 'null') as City[];
    expect(stored).toHaveLength(8);
    expect(stored.map((city) => city.id)).toEqual([
      'preset:beijing',
      'geo:1850147',
      ...Array.from({ length: 6 }, (_, index) => `geo:${1000 + index}`),
    ]);
  });

  it('drops unknown extra fields instead of storing them', () => {
    const withExtra = { ...tokyo, extra: 'should not survive' } as unknown as City;
    saveFavorites([withExtra]);
    const loaded = loadFavorites();
    expect(loaded).toEqual([tokyo]);
    expect(Object.keys(loaded[0]).sort()).toEqual(['country', 'id', 'latitude', 'longitude', 'name']);
  });

  it('returns [] and does not throw when localStorage.getItem throws', () => {
    saveFavorites([beijing]);
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage access denied');
    });

    expect(() => loadFavorites()).not.toThrow();
    expect(loadFavorites()).toEqual([]);

    spy.mockRestore();
  });

  it('returns [] when localStorage is unavailable', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(loadFavorites()).toEqual([]);
  });

  it('returns false and does not throw when localStorage.setItem throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(() => saveFavorites([beijing])).not.toThrow();
    expect(saveFavorites([beijing])).toBe(false);

    spy.mockRestore();
  });
});

describe('last city', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('round-trips a city with optional fields', () => {
    expect(saveLastCity(beijing)).toBe(true);
    expect(loadLastCity()).toEqual(beijing);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.lastCity) ?? 'null')).toEqual(beijing);
  });

  it('omits optional fields that were not provided', () => {
    expect(saveLastCity(tokyo)).toBe(true);
    const loaded = loadLastCity();
    expect(loaded).toEqual(tokyo);
    expect(loaded).not.toBeNull();
    expect('admin1' in (loaded as City)).toBe(false);
    expect('countryCode' in (loaded as City)).toBe(false);
    expect('timezone' in (loaded as City)).toBe(false);
  });

  it('returns null when nothing is stored', () => {
    expect(loadLastCity()).toBeNull();
  });

  it('returns null for corrupted JSON or a structurally invalid city', () => {
    localStorage.setItem(STORAGE_KEYS.lastCity, '{broken');
    expect(loadLastCity()).toBeNull();

    localStorage.setItem(STORAGE_KEYS.lastCity, JSON.stringify({ id: 'x', name: '缺经纬度', country: '中国' }));
    expect(loadLastCity()).toBeNull();

    localStorage.setItem(
      STORAGE_KEYS.lastCity,
      JSON.stringify({ ...beijing, latitude: Number.NaN }),
    );
    expect(loadLastCity()).toBeNull();
  });

  it('refuses invalid input without writing', () => {
    expect(saveLastCity({ id: '', name: '无 id', country: '中国', latitude: 1, longitude: 2 })).toBe(false);
    expect(localStorage.getItem(STORAGE_KEYS.lastCity)).toBeNull();
  });

  it('returns null and does not throw when localStorage.getItem throws', () => {
    saveLastCity(beijing);
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage access denied');
    });

    expect(() => loadLastCity()).not.toThrow();
    expect(loadLastCity()).toBeNull();

    spy.mockRestore();
  });

  it('returns false and does not throw when localStorage.setItem throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(() => saveLastCity(beijing)).not.toThrow();
    expect(saveLastCity(beijing)).toBe(false);

    spy.mockRestore();
  });
});

describe('weather cache', () => {
  const key = weatherCacheKey('preset:beijing');

  beforeEach(() => {
    localStorage.clear();
  });

  it('writes { savedAt, bundle } under runcast:weather_cache:v1:<cityId>', () => {
    const bundle = makeBundle({ fetchedAt: 1_700_000_123_456 });

    expect(writeWeatherCache(beijing.id, bundle)).toBe(true);

    const raw = localStorage.getItem(key);
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw ?? 'null')).toEqual({ savedAt: 1_700_000_123_456, bundle });
    expect(readWeatherCache(beijing.id)).toEqual({ savedAt: 1_700_000_123_456, bundle });
  });

  it('uses an explicit savedAt when provided', () => {
    const bundle = makeBundle({ fetchedAt: 1_700_000_123_456 });

    expect(writeWeatherCache(beijing.id, bundle, 1_700_000_999_999)).toBe(true);
    expect(readWeatherCache(beijing.id)).toEqual({ savedAt: 1_700_000_999_999, bundle });
  });

  it('keeps separate cache entries per city id', () => {
    const beijingBundle = makeBundle();
    const tokyoBundle = makeBundle({ city: tokyo, fetchedAt: 111 });

    writeWeatherCache(beijing.id, beijingBundle);
    writeWeatherCache(tokyo.id, tokyoBundle);

    expect(readWeatherCache(beijing.id)?.bundle).toEqual(beijingBundle);
    expect(readWeatherCache(tokyo.id)?.bundle).toEqual(tokyoBundle);
    expect(localStorage.getItem(weatherCacheKey(tokyo.id))).not.toBeNull();
  });

  it('returns null for a missing cache entry', () => {
    expect(readWeatherCache(beijing.id)).toBeNull();
    expect(readWeatherCache('')).toBeNull();
  });

  it.each([
    ['corrupted JSON', '{broken'],
    ['a non-object value', '[]'],
    ['missing bundle', JSON.stringify({ savedAt: 1 })],
    ['non-numeric savedAt', JSON.stringify({ savedAt: 'now', bundle: makeBundle() })],
    ['missing bundle.current', JSON.stringify({ savedAt: 1, bundle: { ...makeBundle(), current: undefined } })],
    ['empty hourly', JSON.stringify({ savedAt: 1, bundle: makeBundle({ hourly: [] }) })],
    ['empty daily', JSON.stringify({ savedAt: 1, bundle: makeBundle({ daily: [] }) })],
    ['missing weather flags', JSON.stringify({ savedAt: 1, bundle: { ...makeBundle(), airQualityAvailable: undefined } })],
    ['a current row with a non-numeric field', JSON.stringify({ savedAt: 1, bundle: makeBundle({ current: { ...makeBundle().current, temperatureC: null as unknown as number } }) })],
  ])('ignores a cache entry with %s', (_label, raw) => {
    localStorage.setItem(key, raw);
    expect(() => readWeatherCache(beijing.id)).not.toThrow();
    expect(readWeatherCache(beijing.id)).toBeNull();
  });

  it('refuses to write an invalid bundle and leaves storage untouched', () => {
    expect(writeWeatherCache(beijing.id, {} as WeatherBundle)).toBe(false);
    expect(localStorage.getItem(key)).toBeNull();
    expect(writeWeatherCache(beijing.id, makeBundle(), Number.NaN)).toBe(false);
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('reports freshness using a strict 10 minute TTL boundary and guards clock rollback', () => {
    const entry = { savedAt: 1_000_000, bundle: makeBundle() };

    expect(isWeatherCacheFresh(entry, 1_000_000)).toBe(true);
    expect(isWeatherCacheFresh(entry, 1_000_000 + 599_999)).toBe(true);
    // Exactly 600,000 ms old → expired.
    expect(isWeatherCacheFresh(entry, 1_000_000 + 600_000)).toBe(false);
    expect(isWeatherCacheFresh(entry, 1_000_000 + 600_001)).toBe(false);
    // Clock rolled backwards (now < savedAt) → expired rather than permanently fresh.
    expect(isWeatherCacheFresh(entry, 999_999)).toBe(false);
  });

  it('prunes >24h stale and damaged weather caches on write while preserving recent stale entries and favorites', () => {
    const now = 1_800_000_000_000;
    const veryOldStamp = now - WEATHER_CACHE_PRUNE_AGE_MS - 1_000;
    const recentStaleStamp = now - 2 * 60 * 60 * 1000; // 2 hours old (stale, <24h)

    saveFavorites([beijing]);
    saveLastCity(beijing);
    localStorage.setItem(weatherCacheKey('old:city'), JSON.stringify({ savedAt: veryOldStamp, bundle: makeBundle({ fetchedAt: veryOldStamp }) }));
    localStorage.setItem(weatherCacheKey('broken:city'), '{not-json');
    localStorage.setItem(weatherCacheKey('recent:city'), JSON.stringify({ savedAt: recentStaleStamp, bundle: makeBundle({ fetchedAt: recentStaleStamp }) }));

    expect(writeWeatherCache(tokyo.id, makeBundle({ city: tokyo, fetchedAt: now }), now)).toBe(true);

    // >24h and damaged weather caches are removed.
    expect(localStorage.getItem(weatherCacheKey('old:city'))).toBeNull();
    expect(localStorage.getItem(weatherCacheKey('broken:city'))).toBeNull();
    // Recent stale cache (<24h), newly written cache, favorites, and last city remain intact.
    expect(readWeatherCache('recent:city')?.savedAt).toBe(recentStaleStamp);
    expect(readWeatherCache(tokyo.id)?.savedAt).toBe(now);
    expect(loadFavorites()).toEqual([beijing]);
    expect(loadLastCity()).toEqual(beijing);
    expect(pruneExpiredWeatherCache(now)).toBe(0);
  });

  it('defaults the freshness clock to Date.now()', () => {
    const entry = { savedAt: 5_000, bundle: makeBundle() };
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(5_000 + 599_999);

    expect(isWeatherCacheFresh(entry)).toBe(true);
    nowSpy.mockReturnValue(5_000 + 600_000);
    expect(isWeatherCacheFresh(entry)).toBe(false);

    nowSpy.mockRestore();
  });

  it('returns null and does not throw when localStorage.getItem throws', () => {
    writeWeatherCache(beijing.id, makeBundle());
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage access denied');
    });

    expect(() => readWeatherCache(beijing.id)).not.toThrow();
    expect(readWeatherCache(beijing.id)).toBeNull();

    spy.mockRestore();
  });

  it('returns false and does not throw when localStorage.setItem throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(() => writeWeatherCache(beijing.id, makeBundle())).not.toThrow();
    expect(writeWeatherCache(beijing.id, makeBundle())).toBe(false);

    spy.mockRestore();
  });
});
