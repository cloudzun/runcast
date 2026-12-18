import type { City } from '@/types';
import { getCurrentPositionCity, searchCities } from '../geocoding';

type SuccessCallback = (position: GeolocationPosition) => void;
type ErrorCallback = (error: GeolocationPositionError) => void;

const originalGeolocation = Object.getOwnPropertyDescriptor(navigator, 'geolocation');

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

function stubGeolocation(
  impl?: (success: SuccessCallback, error: ErrorCallback, options?: PositionOptions) => void,
) {
  const getCurrentPosition = vi.fn(
    (
      success: SuccessCallback,
      error: ErrorCallback,
      options?: PositionOptions,
    ): void => {
      impl?.(success, error, options);
    },
  );
  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition } as unknown as Geolocation,
    configurable: true,
    writable: true,
  });
  return getCurrentPosition;
}

const position = {
  coords: { latitude: 39.9042, longitude: 116.4074 },
  timestamp: 1_700_000_000_000,
} as unknown as GeolocationPosition;

function geolocationError(code: number): GeolocationPositionError {
  return { code, message: 'test error' } as unknown as GeolocationPositionError;
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  if (originalGeolocation) {
    Object.defineProperty(navigator, 'geolocation', originalGeolocation);
  } else {
    delete (navigator as unknown as Record<string, unknown>).geolocation;
  }
});

describe('searchCities (SPEC §4.3 / §4.5.4)', () => {
  it.each(['', '   ', 'a', ' a ', '北', ' 北 '])(
    'resolves [] without fetching for query %j (trimmed length < 2)',
    async (query) => {
      const fetchMock = vi.mocked(globalThis.fetch);

      await expect(searchCities(query)).resolves.toEqual([]);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('trims the query, sends the SPEC params and maps results to City', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        results: [
          {
            id: 1816670,
            name: '北京',
            latitude: 39.9042,
            longitude: 116.4074,
            country: '中国',
            country_code: 'CN',
            admin1: '北京市',
            timezone: 'Asia/Shanghai',
          },
          {
            id: 1850147,
            name: '东京',
            latitude: 35.6762,
            longitude: 139.6503,
            country: '日本',
            timezone: 'Asia/Tokyo',
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const cities = await searchCities('  北京  ');

    expect(cities).toEqual<City[]>([
      {
        id: 'geo:1816670',
        name: '北京',
        admin1: '北京市',
        country: '中国',
        countryCode: 'CN',
        latitude: 39.9042,
        longitude: 116.4074,
        timezone: 'Asia/Shanghai',
      },
      {
        id: 'geo:1850147',
        name: '东京',
        country: '日本',
        latitude: 35.6762,
        longitude: 139.6503,
        timezone: 'Asia/Tokyo',
      },
    ]);

    // Optional fields that the API did not provide must be omitted, not set to undefined / empty.
    expect('admin1' in cities[1]).toBe(false);
    expect('countryCode' in cities[1]).toBe(false);
    expect('admin1' in cities[0]).toBe(true);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = new URL(url);
    expect(`${parsed.origin}${parsed.pathname}`).toBe('https://geocoding-api.open-meteo.com/v1/search');
    expect(parsed.searchParams.get('name')).toBe('北京');
    expect(parsed.searchParams.get('count')).toBe('8');
    expect(parsed.searchParams.get('language')).toBe('zh');
    expect(parsed.searchParams.get('format')).toBe('json');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('omits optional fields (admin1 / countryCode / timezone) when the API lacks them', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          results: [
            { id: 1, name: '某城', latitude: 1.5, longitude: 2.5, country: '某国' },
          ],
        }),
      ),
    );

    const cities = await searchCities('某城');

    expect(cities).toHaveLength(1);
    expect(cities[0]).toEqual({
      id: 'geo:1',
      name: '某城',
      country: '某国',
      latitude: 1.5,
      longitude: 2.5,
    });
    expect(Object.keys(cities[0]).sort()).toEqual(['country', 'id', 'latitude', 'longitude', 'name']);
  });

  it('returns [] when the results field is missing (API omits it on no matches)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ generationtime_ms: 0.2 })));

    await expect(searchCities('no-such-city')).resolves.toEqual([]);
  });

  it('returns [] when results is an empty array', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ results: [] })));

    await expect(searchCities('zz')).resolves.toEqual([]);
  });

  it('skips unusable result items without failing the whole search', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          results: [
            { id: 1, name: '完整城市', latitude: 1, longitude: 2, country: '某国' },
            { id: 2, name: '缺坐标', country: '某国' },
            null,
            { id: 3, name: '另一个完整城市', latitude: 3, longitude: 4, country: '某国' },
          ],
        }),
      ),
    );

    const cities = await searchCities('城市');
    expect(cities.map((city) => city.id)).toEqual(['geo:1', 'geo:3']);
  });

  it('rejects with the fixed Chinese message on HTTP non-2xx', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ error: true }, 500));
    vi.stubGlobal('fetch', fetchMock);

    await expect(searchCities('beijing')).rejects.toThrow('城市搜索失败，请检查网络后重试');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects with the fixed Chinese message on network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(searchCities('beijing')).rejects.toThrow('城市搜索失败，请检查网络后重试');
  });

  it('rejects with the fixed Chinese message when the response JSON cannot be parsed', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new SyntaxError('Unexpected token');
        },
      } as unknown as Response),
    );

    await expect(searchCities('beijing')).rejects.toThrow('城市搜索失败，请检查网络后重试');
  });

  it('uses its own AbortController with a 10 second timeout', async () => {
    vi.useFakeTimers();
    let capturedSignal: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        capturedSignal = init?.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'));
          });
        });
      }),
    );

    const promise = searchCities('beijing');
    const rejection = expect(promise).rejects.toThrow('城市搜索失败，请检查网络后重试');

    await vi.advanceTimersByTimeAsync(9_999);
    expect(capturedSignal).toBeInstanceOf(AbortSignal);
    expect(capturedSignal?.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await rejection;
    expect(capturedSignal?.aborted).toBe(true);
  });

  it('clears its timeout after a successful request', async () => {
    vi.useFakeTimers();
    let capturedSignal: AbortSignal | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        capturedSignal = init?.signal ?? undefined;
        return Promise.resolve(jsonResponse({ results: [] }));
      }),
    );

    await expect(searchCities('beijing')).resolves.toEqual([]);
    expect(capturedSignal).toBeInstanceOf(AbortSignal);
    expect(capturedSignal?.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(capturedSignal?.aborted).toBe(false);
  });
});

describe('getCurrentPositionCity (SPEC §4.5.4)', () => {
  it('resolves a fixed-format coordinate City and passes the fixed options', async () => {
    const getCurrentPosition = stubGeolocation((success) => success(position));

    const city = await getCurrentPositionCity();

    expect(city).toEqual({
      id: 'coord:39.90_116.41',
      name: '当前位置',
      country: '当前定位',
      latitude: 39.9042,
      longitude: 116.4074,
    });
    // admin1 / countryCode / timezone are intentionally omitted.
    expect(Object.keys(city).sort()).toEqual(['country', 'id', 'latitude', 'longitude', 'name']);
    expect('admin1' in city).toBe(false);
    expect('countryCode' in city).toBe(false);
    expect('timezone' in city).toBe(false);

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(getCurrentPosition.mock.calls[0]?.[2]).toEqual({
      enableHighAccuracy: false,
      timeout: 10_000,
      maximumAge: 300_000,
    });
    expect(typeof getCurrentPosition.mock.calls[0]?.[0]).toBe('function');
    expect(typeof getCurrentPosition.mock.calls[0]?.[1]).toBe('function');
  });

  it('formats negative coordinates and keeps the raw latitude/longitude values', async () => {
    const southern = {
      coords: { latitude: -33.8688, longitude: 151.2093 },
      timestamp: 0,
    } as unknown as GeolocationPosition;
    stubGeolocation((success) => success(southern));

    const city = await getCurrentPositionCity();

    expect(city).toEqual({
      id: 'coord:-33.87_151.21',
      name: '当前位置',
      country: '当前定位',
      latitude: -33.8688,
      longitude: 151.2093,
    });
  });

  it.each([
    [1, '定位权限被拒绝，请在浏览器设置中允许定位后重试'],
    [2, '定位不可用，请检查设备定位服务后重试'],
    [3, '定位超时，请重试或手动搜索城市'],
  ])('maps geolocation error code %i to the fixed Chinese message', async (code, message) => {
    stubGeolocation((_success, error) => error(geolocationError(code)));

    await expect(getCurrentPositionCity()).rejects.toThrow(message);
  });

  it('falls back to the unavailable message for an unknown PositionError code', async () => {
    stubGeolocation((_success, error) => error(geolocationError(99)));

    await expect(getCurrentPositionCity()).rejects.toThrow('定位不可用，请检查设备定位服务后重试');
  });

  it('rejects with the unsupported message when navigator.geolocation is undefined', async () => {
    delete (navigator as unknown as Record<string, unknown>).geolocation;

    await expect(getCurrentPositionCity()).rejects.toThrow('当前浏览器不支持定位，请手动搜索城市');
  });

  it('rejects with the unsupported message when geolocation lacks getCurrentPosition', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      value: {},
      configurable: true,
      writable: true,
    });

    await expect(getCurrentPositionCity()).rejects.toThrow('当前浏览器不支持定位，请手动搜索城市');
  });

  it('rejects with the unavailable message if getCurrentPosition throws synchronously', async () => {
    const getCurrentPosition = vi.fn(() => {
      throw new Error('security error');
    });
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition } as unknown as Geolocation,
      configurable: true,
      writable: true,
    });

    await expect(getCurrentPositionCity()).rejects.toThrow('定位不可用，请检查设备定位服务后重试');
  });
});
